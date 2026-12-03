from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone
from apps.vehicles.models import Vehicle


class Auction(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.PROTECT)
    winner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True)
    final_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    status = models.CharField(max_length=20, choices=[('draft','Draft'),('scheduled','Scheduled'),('active','Active'),('completed','Ended'),('cancelled','Cancelled')], default='draft')
    paid = models.BooleanField(default=False)
    starting_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    minimum_bid_increment = models.DecimalField(max_digits=12, decimal_places=2, default=1)
    start_at = models.DateTimeField(null=True, blank=True)
    end_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    published_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    version = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(final_price__gt=0) | Q(final_price__isnull=True), name='auction_positive_price'),
            models.CheckConstraint(condition=Q(starting_price__gt=0) | Q(starting_price__isnull=True), name='auction_start_positive'),
            models.CheckConstraint(condition=Q(minimum_bid_increment__gt=0), name='auction_increment_positive'),
            models.CheckConstraint(condition=Q(end_at__gt=models.F('start_at')) | Q(start_at__isnull=True) | Q(end_at__isnull=True), name='auction_dates_ordered'),
        ]

    @property
    def title(self):
        return str(self.vehicle)

    @property
    def amount(self):
        return self.final_price


class AuctionCancellationRequest(models.Model):
    auction = models.ForeignKey(Auction, on_delete=models.PROTECT, related_name='cancellation_requests')
    requester = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='auction_cancellation_requests')
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name='auction_cancellation_reviews')
    reason = models.TextField(max_length=2000)
    decision_reason = models.TextField(max_length=2000, blank=True)
    status = models.CharField(max_length=12, choices=[('pending','Pending'),('approved','Approved'),('rejected','Rejected')], default='pending')
    requested_at = models.DateTimeField(default=timezone.now)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['auction'], condition=Q(status='pending'), name='one_pending_auction_cancellation')]
        ordering = ['-requested_at', '-pk']
