from datetime import datetime, timedelta, timezone as datetime_timezone

from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.auctions.integrations import validate_vehicle
from apps.auctions.services import locked, moment, reason_text
from apps.vehicles.models import Vehicle
from common.participation import ParticipationConflict, require_fields
from .models import VehicleViewingRequest

Status = VehicleViewingRequest.Status
SLOT = timedelta(hours=1)


def seller_requests(user):
    return VehicleViewingRequest.objects.filter(auction__vehicle__owner=user)


def locked_vehicle_auction(auction_id):
    auction = locked(auction_id)
    # Match publication and vehicle mutations: lock the auction before the vehicle.
    # This common row also serializes viewing requests made through different auctions.
    Vehicle.objects.filter(pk=auction.vehicle_id).update(revision=F("revision"))
    auction.vehicle.refresh_from_db()
    return auction


def validate_appointment(auction, buyer, start, now, existing_request=None):
    if auction.status == "draft":
        raise NotFound("Auction not found.")
    if (
        auction.status not in {"scheduled", "active"}
        or auction.published_at is None
        or auction.end_at is None
        or auction.end_at <= now
    ):
        raise ValidationError("This auction is not accepting viewing requests.")
    if not buyer.is_active or buyer.is_staff or auction.vehicle.owner_id == buyer.pk:
        raise ValidationError("This buyer cannot request a viewing of this vehicle.")
    validate_vehicle(auction.vehicle)
    if not now < start < auction.end_at:
        raise ValidationError("The viewing must start in the future and before the auction ends.")
    if start > datetime.max.replace(tzinfo=datetime_timezone.utc) - SLOT:
        raise ValidationError("Choose a date that allows a full one-hour viewing.")

    requests = VehicleViewingRequest.objects.filter(auction__vehicle_id=auction.vehicle_id).exclude(auction__status='cancelled')
    if existing_request is not None:
        requests = requests.exclude(pk=existing_request.pk)

    if requests.filter(buyer=buyer, status__in=[Status.PENDING, Status.ACCEPTED]).exists():
        raise ParticipationConflict("This buyer already has a pending or accepted viewing for this vehicle.")
    # Since both slots are one hour, the two strict overlap comparisons reduce to this range.
    if requests.filter(
        status=Status.ACCEPTED,
        requested_viewing_at__gt=start - SLOT,
        requested_viewing_at__lt=start + SLOT,
    ).exists():
        raise ParticipationConflict("This time overlaps an accepted viewing for the vehicle.")


def viewing_time(value, label):
    try:
        return moment(value, label)
    except OverflowError as exc:
        raise ValidationError(f"{label} is outside the supported date range.") from exc


@transaction.atomic
def request_viewing(buyer, auction_id, raw_start):
    start = viewing_time(raw_start, "Requested viewing")
    auction = locked_vehicle_auction(auction_id)
    validate_appointment(auction, buyer, start, timezone.now())
    return VehicleViewingRequest.objects.create(buyer=buyer, auction=auction, requested_viewing_at=start)


def respond(seller, request_id, data):
    # Resolve the auction outside the write transaction so SQLite's first statement
    # inside it can acquire the writer lock. Recheck ownership after that lock.
    auction_id = seller_requests(seller).filter(pk=request_id).values_list("auction_id", flat=True).first()
    if auction_id is None:
        raise NotFound("Viewing request not found.")
    with transaction.atomic():
        auction = locked_vehicle_auction(auction_id)
        if auction.vehicle.owner_id != seller.pk:
            raise NotFound("Viewing request not found.")
        viewing = VehicleViewingRequest.objects.select_related("buyer").get(pk=request_id, auction=auction)
        if viewing.status != Status.PENDING:
            raise ParticipationConflict("This viewing request has already been answered.")

        now = timezone.now()
        action = data.get("action")
        if action == "accept":
            require_fields(data, required=("action",))
            validate_appointment(auction, viewing.buyer, viewing.requested_viewing_at, now, viewing)
            viewing.status = Status.ACCEPTED
        elif action in ("reject", "suggest"):
            required = ("action", "rejection_reason", "suggested_viewing_at") if action == "suggest" else ("action", "rejection_reason")
            require_fields(data, required=required)
            viewing.rejection_reason = reason_text(data["rejection_reason"], "Rejection reason")
            if action == "suggest":
                proposed = viewing_time(data["suggested_viewing_at"], "Suggested viewing")
                validate_appointment(auction, viewing.buyer, proposed, now, viewing)
                viewing.suggested_viewing_at = proposed
            viewing.status = Status.REJECTED
        else:
            raise ValidationError("Choose accept, reject, or suggest another time.")

        viewing.responded_at = now
        viewing.save(update_fields=["status", "responded_at", "rejection_reason", "suggested_viewing_at"])
        return viewing
