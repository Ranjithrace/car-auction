from functools import wraps
from django.db import IntegrityError, OperationalError
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_protect
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError
from apps.accounts.views import read_json
from apps.vehicles.models import Vehicle
from .models import Auction, AuctionCancellationRequest
from . import services
from .integrations import accepted_bids
from common.payment_amounts import MIN_PAYABLE_EUR


def endpoint(methods, auth=False, admin=False):
    def decorate(fn):
        @require_http_methods(methods)
        @csrf_protect
        @wraps(fn)
        def wrapped(request, *args, **kwargs):
            if auth and not request.user.is_authenticated:
                return JsonResponse({'detail':'Sign in to continue.'}, status=401)
            if admin and not request.user.is_staff:
                return JsonResponse({'detail':'Administrator access required.'}, status=403)
            try:
                # Time transitions commit separately, including on rejected writes.
                services.sync_due()
                return fn(request, *args, **kwargs)
            except APIException as exc:
                detail = exc.detail
                if isinstance(detail, list):
                    detail = ' '.join(map(str, detail))
                return JsonResponse({'detail':str(detail)}, status=exc.status_code)
            except IntegrityError:
                return JsonResponse({'detail':'This operation conflicts with the current data. Refresh and try again.'}, status=409)
            except OperationalError as exc:
                if 'locked' not in str(exc).lower():
                    raise
                return JsonResponse({'detail':'Another update is in progress. Please retry.'}, status=409)
        return wrapped
    return decorate


def visible(user):
    qs = Auction.objects.select_related('vehicle', 'winner')
    if user.is_authenticated and user.is_staff:
        return qs
    from django.db.models import Q
    rule = ~Q(status='draft')
    if user.is_authenticated:
        rule |= Q(vehicle__owner=user)
    return qs.filter(rule)


def request_data(r):
    return dict(id=r.pk, auction_id=r.auction_id, title=r.auction.title,
                requester=r.requester.get_full_name() or r.requester.username,
                status=r.status, reason=r.reason, decision_reason=r.decision_reason,
                requested_at=r.requested_at, resolved_at=r.resolved_at,
                reviewer_id=r.reviewer_id)


def auction_data(a, user):
    bids = accepted_bids(a) if a.status != 'draft' else []
    mine = user.is_authenticated and a.vehicle.owner_id == user.pk
    won_unpaid = user.is_authenticated and a.winner_id == user.pk and a.status == 'completed' and not a.paid
    amount_payable = a.final_price is not None and a.final_price >= MIN_PAYABLE_EUR
    data = dict(id=a.pk, title=a.title, vehicle_id=a.vehicle_id, owner_id=a.vehicle.owner_id,
                status=a.status, starting_price=a.starting_price, minimum_bid_increment=a.minimum_bid_increment,
                start_at=a.start_at, end_at=a.end_at, published_at=a.published_at, final_price=a.final_price,
                current_bid=bids[0]['amount'] if bids else None, accepted_bid_count=len(bids),
                winner_id=a.winner_id, paid=a.paid, mine=mine,
                payable=won_unpaid and amount_payable,
                below_payment_minimum=won_unpaid and not amount_payable,
                vehicle_verification=a.vehicle.verification_status)
    from apps.vehicles.views import vehicle_data
    from apps.vehicles.services import visible as visible_vehicles
    data['vehicle'] = vehicle_data(a.vehicle, user) if visible_vehicles(user).filter(pk=a.vehicle_id).exists() else None
    # Reason and decision are private; status still tells affected bidders outcome.
    data['cancellation_requests'] = [request_data(r) for r in a.cancellation_requests.select_related('auction__vehicle','requester')] if mine or (user.is_authenticated and user.is_staff) else []
    return data


@endpoint(['GET','POST'], auth=True)
def mine(request):
    if request.method == 'POST':
        a = services.save_draft(request.user, read_json(request))
        return JsonResponse(auction_data(a, request.user), status=201)
    services.seller_only(request.user)
    return JsonResponse({'auctions':[auction_data(a, request.user) for a in Auction.objects.select_related('vehicle').filter(vehicle__owner=request.user).order_by('-pk')]})


@endpoint(['GET'])
def listing(request):
    qs = visible(request.user).exclude(status='draft')
    query = request.GET.get('q', '').strip()
    if query:
        from django.db.models import Q
        qs = qs.filter(Q(vehicle__make__icontains=query) | Q(vehicle__model__icontains=query))
    state = request.GET.get('status')
    if state:
        if state not in ['scheduled','active','completed','cancelled']:
            raise ValidationError('Invalid auction status.')
        qs = qs.filter(status=state)
    return JsonResponse({'auctions':[auction_data(a, request.user) for a in qs.order_by('-pk')]})


@endpoint(['GET','PUT','DELETE'])
def detail(request, pk):
    if request.method == 'GET':
        a = visible(request.user).filter(pk=pk).first()
        if a is None:
            raise NotFound('Auction not found.')
        return JsonResponse(auction_data(a, request.user))
    if not request.user.is_authenticated:
        return JsonResponse({'detail':'Sign in to continue.'}, status=401)
    if request.method == 'DELETE':
        services.delete_draft(request.user, pk)
        return JsonResponse({'detail':'Draft deleted.'})
    a = services.save_draft(request.user, read_json(request), pk)
    return JsonResponse(auction_data(a, request.user))


@endpoint(['GET'], auth=True)
def vehicles(request):
    services.seller_only(request.user)
    return JsonResponse({'vehicles':[dict(id=v.pk,title=str(v),verification_status=v.verification_status) for v in Vehicle.objects.filter(owner=request.user)]})


@endpoint(['POST'], auth=True)
def publish(request, pk):
    a = services.publish(request.user, pk)
    return JsonResponse(auction_data(a, request.user))


@endpoint(['POST'], auth=True)
def cancel(request, pk):
    r = services.request_cancellation(request.user, pk, read_json(request))
    return JsonResponse(request_data(r), status=201)


@endpoint(['GET'], auth=True, admin=True)
def requests(request):
    qs = AuctionCancellationRequest.objects.select_related('auction__vehicle','requester')
    return JsonResponse({'requests':[request_data(r) for r in qs]})


@endpoint(['POST'], auth=True, admin=True)
def review(request, pk):
    r = services.review_cancellation(request.user, pk, read_json(request))
    return JsonResponse(request_data(r))
