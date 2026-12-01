from django.conf import settings
from django.db import models

class Vehicle(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    make = models.CharField(max_length=80)
    model = models.CharField(max_length=100)
    year = models.PositiveIntegerField()

    def __str__(self):
        return f'{self.year} {self.make} {self.model}'
