from django.conf import settings
from django.db import models
from django.db.models import F, Q


class VehicleViewingRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"

    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="viewing_requests")
    auction = models.ForeignKey("auctions.Auction", on_delete=models.PROTECT, related_name="viewing_requests")
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.PENDING)
    requested_viewing_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)
    responded_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(max_length=2000, blank=True)
    suggested_viewing_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [
            models.Index(fields=["auction", "status", "requested_viewing_at"], name="viewing_slot_idx"),
            models.Index(fields=["buyer", "-created_at", "-id"], name="viewing_buyer_idx"),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["buyer", "auction"], condition=Q(status__in=["pending", "accepted"]),
                name="unique_open_viewing_per_auction",
            ),
            models.CheckConstraint(
                condition=(
                    Q(status="pending", responded_at__isnull=True, rejection_reason="", suggested_viewing_at__isnull=True)
                    | Q(status="accepted", responded_at__isnull=False, rejection_reason="", suggested_viewing_at__isnull=True)
                    | (Q(status="rejected", responded_at__isnull=False) & ~Q(rejection_reason=""))
                ),
                name="viewing_response_matches_status",
            ),
            models.CheckConstraint(
                condition=Q(responded_at__isnull=True) | Q(responded_at__gte=F("created_at")),
                name="viewing_response_after_creation",
            ),
        ]
