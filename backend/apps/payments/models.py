import uuid
from django.conf import settings
from django.db import models
from django.db.models import Q

class BillingInformation(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    full_name = models.CharField(max_length=150)
    address_line = models.CharField(max_length=250)
    city = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20)
    country = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

class Payment(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    auction = models.ForeignKey("auctions.Auction", on_delete=models.PROTECT)
    attempt_key = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    auction_title = models.CharField(max_length=200)
    billing = models.ForeignKey(BillingInformation, on_delete=models.PROTECT)
    billing_snapshot = models.JSONField()
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, choices=[(x,x) for x in ('pending','successful','failed','cancelled')], default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    provider_reference = models.CharField(max_length=255, blank=True)
    session_id = models.CharField(max_length=255, null=True, blank=True, unique=True)
    failure_reason = models.CharField(max_length=255, blank=True)
    class Meta:
        constraints = [models.UniqueConstraint(fields=['auction'], condition=Q(status__in=['pending','successful']), name='one_active_payment_per_auction')]

class Receipt(models.Model):
    payment = models.OneToOneField(Payment, on_delete=models.PROTECT, related_name='receipt')
    receipt_number = models.CharField(max_length=80, unique=True)
    issued_at = models.DateTimeField(auto_now_add=True)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    billed_name_snapshot = models.CharField(max_length=150)
    billing_address_snapshot = models.JSONField()
    @property
    def document_url(self):
        return f'/api/payments/history/{self.payment_id}/receipt/'
