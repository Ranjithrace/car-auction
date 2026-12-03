from django.db.models.signals import post_delete
from django.dispatch import receiver
from .models import VehiclePhoto

@receiver(post_delete, sender=VehiclePhoto)
def cleanup_photo(sender, instance, **kwargs):
    from .services import queue_cleanup
    if instance.image.name:
        queue_cleanup(instance.image.name)
