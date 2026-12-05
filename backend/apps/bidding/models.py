from django.conf import settings
from django.db import models
from django.db.models import Q


class Bid(models.Model):
    bidder = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="auction_bids")
    auction = models.ForeignKey("auctions.Auction", on_delete=models.PROTECT, related_name="bids")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    placed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-placed_at", "-pk"]
        constraints = [models.CheckConstraint(condition=Q(amount__gt=0), name="bid_amount_positive")]
        indexes = [
            models.Index(fields=["auction", "-amount", "placed_at", "id"], name="bid_auction_rank_idx"),
            models.Index(fields=["bidder", "-placed_at", "-id"], name="bid_history_idx"),
        ]


class WatchlistEntry(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="watchlist_entries")
    auction = models.ForeignKey("auctions.Auction", on_delete=models.CASCADE, related_name="watchlist_entries")
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-added_at", "-pk"]
        constraints = [models.UniqueConstraint(fields=["user", "auction"], name="unique_watchlist_auction")]
