from django.core.management.base import BaseCommand
from apps.vehicles.models import PhotoCleanup
from apps.vehicles.services import retry_cleanup

class Command(BaseCommand):
    help = 'Retry committed vehicle photo file deletions.'
    def handle(self, *args, **options):
        for pk in PhotoCleanup.objects.values_list('pk', flat=True):
            retry_cleanup(pk)
        remaining = PhotoCleanup.objects.count()
        self.stdout.write(f'{remaining} file cleanup tasks remain.')
