from datetime import timedelta
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
from apps.auctions.models import Auction, AuctionCancellationRequest
from apps.vehicles.models import Vehicle

class Command(BaseCommand):
    help = 'Create explicitly synthetic local auction fixtures for a registered seller. Never resets existing auctions.'
    def add_arguments(self, parser):
        parser.add_argument('email')
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('Development only.')
        user = get_user_model().objects.filter(username=options['email'].strip().lower(), is_staff=False).first()
        if not user:
            raise CommandError('Register a regular user first.')
        for model in ['Draft demo', 'Cancellation review demo']:
            v, _ = Vehicle.objects.get_or_create(owner=user, make='Demo', model=model, year=2024, defaults={'verification_status':'verified'})
            a, created = Auction.objects.get_or_create(vehicle=v, defaults=dict(starting_price='100.00',minimum_bid_increment='5.00',start_at=timezone.now(),end_at=timezone.now()+timedelta(days=2),status='draft' if model=='Draft demo' else 'active'))
            if created and model=='Cancellation review demo':
                AuctionCancellationRequest.objects.create(auction=a,requester=user,reason='Synthetic pending request for testing administrator review; not evidence of actual bids.')
        self.stdout.write(self.style.SUCCESS('Synthetic demo vehicles, draft and pending review are ready. No real bids were created.'))
