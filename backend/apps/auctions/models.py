from django.conf import settings
from django.db import models
from django.db.models import Q
from apps.vehicles.models import Vehicle

class Auction(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.PROTECT)
    winner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True)
    final_price = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, choices=[('completed','Completed'),('active','Active'),('draft','Draft')], default='draft')
    paid = models.BooleanField(default=False)

    class Meta:
        constraints = [models.CheckConstraint(condition=Q(final_price__gt=0), name='auction_positive_price')]

    @property
    def title(self):
        return str(self.vehicle)

    @property
    def amount(self):
        return self.final_price
