from datetime import timezone as dt_timezone
from decimal import Decimal, InvalidOperation
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from .models import Auction, AuctionCancellationRequest
from .integrations import accepted_bids, validate_vehicle
from apps.vehicles.models import Vehicle
from common.payment_amounts import MIN_PAYABLE_EUR, MIN_PAYABLE_MESSAGE


def get_unpaid_won_auctions(user):
    return Auction.objects.select_related('vehicle').filter(
        winner=user, status='completed', paid=False, final_price__gte=MIN_PAYABLE_EUR,
    )


def get_payable_auction(user, auction_id):
    auction = get_unpaid_won_auctions(user).filter(pk=auction_id).first()
    if not auction:
        raise NotFound('Payment not allowed for this auction.')
    return auction


def mark_auction_paid(auction_id, user_id):
    if not Auction.objects.filter(pk=auction_id, winner_id=user_id, status='completed').update(paid=True):
        raise RuntimeError('Auction no longer matches payment.')


def locked(pk):
    # First statement is a write: SQLite obtains a write lock, PostgreSQL locks
    # the row. All auction/bid mutations must follow this protocol in atomic().
    if not Auction.objects.filter(pk=pk).update(version=F('version') + 1):
        raise NotFound('Auction not found.')
    return Auction.objects.select_related('vehicle').get(pk=pk)


def seller_only(user):
    if not user.is_authenticated or user.is_staff:
        raise PermissionDenied('A regular signed-in seller account is required.')


def owner(user, auction):
    seller_only(user)
    if auction.vehicle.owner_id != user.pk:
        raise NotFound('Auction not found.')


def money(value, label):
    try:
        amount = Decimal(str(value))
        if not amount.is_finite() or amount <= 0 or amount >= Decimal('10000000000') or amount != amount.quantize(Decimal('.01')):
            raise ValueError()
        return amount
    except (InvalidOperation, ValueError, TypeError):
        raise ValidationError(f'{label} must be a positive amount with at most two decimal places.')


def moment(value, label):
    try:
        result = parse_datetime(value)
        if result is None or timezone.is_naive(result):
            raise ValueError()
        return result.astimezone(dt_timezone.utc)
    except (ValueError, TypeError):
        raise ValidationError(f'{label} must be an ISO date/time with timezone.')


def draft_values(user, data):
    try:
        vehicle = Vehicle.objects.get(pk=int(data.get('vehicle_id')), owner=user)
    except (Vehicle.DoesNotExist, ValueError, TypeError):
        raise ValidationError('Select a vehicle you own.')
    start = moment(data.get('start_at'), 'Start')
    end = moment(data.get('end_at'), 'End')
    if end <= start or end <= timezone.now():
        raise ValidationError('End must be after start and in the future.')
    starting_price = money(data.get('starting_price'), 'Starting price')
    if starting_price < MIN_PAYABLE_EUR:
        raise ValidationError(MIN_PAYABLE_MESSAGE)
    return dict(vehicle=vehicle, starting_price=starting_price,
                minimum_bid_increment=money(data.get('minimum_bid_increment'), 'Minimum increment'), start_at=start, end_at=end)


@transaction.atomic
def save_draft(user, data, pk=None):
    seller_only(user)
    if pk is not None:
        auction = locked(pk)
        owner(user, auction)
        if auction.status != 'draft':
            raise ValidationError('Only draft auctions can be edited.')
    else:
        auction = Auction()
    for key, value in draft_values(user, data).items():
        setattr(auction, key, value)
    auction.save()
    return auction


@transaction.atomic
def delete_draft(user, pk):
    auction = locked(pk)
    owner(user, auction)
    if auction.status != 'draft':
        raise ValidationError('Only draft auctions can be deleted.')
    auction.delete()


@transaction.atomic
def publish(user, pk):
    auction = locked(pk)
    owner(user, auction)
    if auction.status != 'draft':
        raise ValidationError('Only drafts can be published.')
    if not auction.starting_price or not auction.start_at or not auction.end_at or auction.end_at <= timezone.now() or auction.end_at <= auction.start_at:
        raise ValidationError('Complete the price and valid start/end dates before publishing.')
    if auction.starting_price < MIN_PAYABLE_EUR:
        raise ValidationError(MIN_PAYABLE_MESSAGE)
    # Serialize publication for the same vehicle, including across two drafts.
    Vehicle.objects.filter(pk=auction.vehicle_id).update(year=F('year'))
    if Auction.objects.filter(vehicle=auction.vehicle, status__in=['scheduled','active']).exclude(pk=pk).exists():
        raise ValidationError('This vehicle already has a scheduled or active auction.')
    auction.vehicle.refresh_from_db()
    validate_vehicle(auction.vehicle)
    auction.published_at = timezone.now()
    auction.status = 'scheduled' if auction.start_at > auction.published_at else 'active'
    auction.save()
    return auction


def advance_locked(auction):
    now = timezone.now()
    if auction.status in ['scheduled', 'active'] and auction.end_at and auction.end_at <= now:
        bids = accepted_bids(auction)
        auction.status = 'completed'
        auction.winner_id = bids[0]['bidder_id'] if bids else None
        auction.final_price = bids[0]['amount'] if bids else None
        auction.save()
        AuctionCancellationRequest.objects.filter(auction=auction, status='pending').update(status='rejected', decision_reason='Auction ended before the request was resolved.', resolved_at=now)
    elif auction.status == 'scheduled' and auction.start_at and auction.start_at <= now:
        auction.status = 'active'
        auction.save(update_fields=['status'])
    return auction


@transaction.atomic
def advance(pk):
    return advance_locked(locked(pk))


def due_auctions(now):
    return Auction.objects.filter(
        Q(status='scheduled', start_at__lte=now) |
        Q(status__in=['scheduled', 'active'], end_at__lte=now)
    )


def advance_if_due(pk):
    if due_auctions(timezone.now()).filter(pk=pk).exists():
        advance(pk)


def sync_due():
    ids = list(due_auctions(timezone.now()).values_list('pk', flat=True))
    for pk in ids:
        advance(pk)


def reason_text(value, label):
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > 2000:
        raise ValidationError(f'{label} must contain 1–2000 characters.')
    return value.strip()


@transaction.atomic
def request_cancellation(user, pk, data):
    auction = locked(pk)
    owner(user, auction)
    reason = reason_text(data.get('reason'), 'Cancellation reason')
    if auction.status not in ['scheduled','active'] or not auction.end_at or auction.end_at <= timezone.now():
        raise ValidationError('Only scheduled or active auctions before their end can be cancelled.')
    if auction.cancellation_requests.filter(status='pending').exists():
        raise ValidationError('This auction already has a pending cancellation request.')
    bids = accepted_bids(auction)
    request = AuctionCancellationRequest.objects.create(auction=auction, requester=user, reason=reason)
    if not bids:
        now = timezone.now()
        request.status = 'approved'
        request.decision_reason = 'Automatically approved: no accepted bids.'
        request.resolved_at = now
        request.save()
        auction.status = 'cancelled'
        auction.cancelled_at = now
        auction.save()
    return request


@transaction.atomic
def review_cancellation(user, pk, data):
    if not user.is_authenticated or not user.is_staff:
        raise PermissionDenied('Administrator access required.')
    request = AuctionCancellationRequest.objects.filter(pk=pk).first()
    if request is None:
        raise NotFound('Request not found.')
    auction = locked(request.auction_id)
    request.refresh_from_db()
    if request.status != 'pending':
        raise ValidationError('This request has already been resolved.')
    decision = data.get('decision')
    if decision not in ['approved','rejected']:
        raise ValidationError('Choose approved or rejected.')
    reason = reason_text(data.get('decision_reason'), 'Decision reason')
    if auction.status not in ['scheduled','active'] or not auction.end_at or auction.end_at <= timezone.now():
        raise ValidationError('Auction is no longer eligible for review. Refresh the request list.')
    accepted_bids(auction)  # Re-read current bids under the auction write lock.
    now = timezone.now()
    if decision == 'approved':
        auction.status = 'cancelled'
        auction.cancelled_at = now
        auction.save()
    request.status, request.decision_reason = decision, reason
    request.reviewer, request.resolved_at = user, now
    request.save()
    return request
