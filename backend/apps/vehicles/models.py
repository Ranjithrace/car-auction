from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone
from uuid import uuid4

def photo_path(instance, filename):
    return f"vehicles/{uuid4().hex}"


class Vehicle(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    make = models.CharField(max_length=80)
    model = models.CharField(max_length=100)
    year = models.PositiveIntegerField()
    verification_status = models.CharField(max_length=12, choices=[('pending', 'Pending'), ('verified', 'Verified'), ('rejected', 'Rejected')], default='pending')

    verification_rejection_reason = models.TextField(max_length=2000, blank=True, default="")

    vin = models.CharField(max_length=17, blank=True, default="")
    description = models.TextField(max_length=5000, blank=True, default="")
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)
    revision = models.PositiveIntegerField(default=0)

    def __str__(self):
        return f'{self.year} {self.make} {self.model}'


class VehiclePhoto(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='photos')
    image = models.ImageField(upload_to=photo_path)
    display_order = models.PositiveIntegerField(default=0)
    caption = models.CharField(max_length=240, blank=True)
    is_primary = models.BooleanField(default=False)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['display_order', 'pk']
        constraints = [models.UniqueConstraint(fields=['vehicle'], condition=Q(is_primary=True), name='one_primary_vehicle_photo')]


class VinEvidence(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='evidence')
    revision = models.PositiveIntegerField()
    result = models.JSONField()
    imported_at = models.DateTimeField(auto_now_add=True)


class PhotoCleanup(models.Model):
    # Durable retry queue: file deletion happens only after database commit.
    name = models.CharField(max_length=500)
    last_error = models.TextField(blank=True)
