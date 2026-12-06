from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.fields import DecimalField

from apps.auctions.services import advance_if_due, advance_locked, locked
from common.payment_amounts import MIN_PAYABLE_EUR
from common.participation import ParticipationConflict
from .models import Bid, WatchlistEntry


def read_accepted_bids(auction):
    return Bid.objects.filter(auction=auction).order_by().values("bidder_id", "amount", "placed_at", "id")


@transaction.atomic
def add_watch(user, auction_id):
    auction = locked(auction_id)
    if auction.status == "draft":
        raise NotFound("Auction not found.")
    if (
        auction.status not in {"scheduled", "active"}
        or auction.published_at is None
        or auction.end_at is None
        or auction.end_at <= timezone.now()
    ):
        raise ValidationError("Only published scheduled or active auctions before their end can be saved.")
    entry, created = WatchlistEntry.objects.get_or_create(user=user, auction=auction)
    if not created:
        raise ParticipationConflict("This auction is already on your watchlist.")
    return entry


def remove_watch(user, auction_id):
    count, _ = WatchlistEntry.objects.filter(user=user, auction_id=auction_id).delete()
    if not count:
        raise NotFound("Watchlist entry not found.")


def place_bid(user, auction_id, raw_amount):
    if not isinstance(raw_amount, (str, int, Decimal)) or isinstance(raw_amount, bool):
        raise ValidationError("Enter a valid EUR amount.")
    amount = DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0.01"),
    ).run_validation(raw_amount)

    # Commit any already-due transition even when the following bid is rejected.
    advance_if_due(auction_id)
    return record_bid(user, auction_id, amount)


@transaction.atomic
def record_bid(user, auction_id, amount):
    auction = advance_locked(locked(auction_id))
    if auction.status == "draft":
        raise NotFound("Auction not found.")
    now = timezone.now()
    if (
        auction.status != "active"
        or auction.start_at is None
        or auction.end_at is None
        or not auction.start_at <= now < auction.end_at
        or auction.starting_price is None
    ):
        raise ValidationError("This auction is not accepting bids.")
    if auction.vehicle.owner_id == user.pk:
        raise ValidationError("You cannot bid on your own vehicle.")

    highest = Bid.objects.filter(auction=auction).order_by("-amount").values_list("amount", flat=True).first()
    minimum = auction.starting_price if highest is None else highest + auction.minimum_bid_increment
    minimum = max(minimum, MIN_PAYABLE_EUR)
    if amount < minimum:
        raise ValidationError(f"The minimum bid is EUR {minimum:.2f}.")
    return Bid.objects.create(bidder=user, auction=auction, amount=amount)
