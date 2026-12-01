from django.core.management.base import BaseCommand, CommandError
from django.contrib.auth import get_user_model
from django.conf import settings
from apps.vehicles.models import Vehicle
from apps.auctions.models import Auction

class Command(BaseCommand):
    help = 'Create completed auction fixtures for an existing registered buyer (local development only).'
    def add_arguments(self, parser):
        parser.add_argument('email')
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('Development only.')
        User = get_user_model()
        buyer = User.objects.filter(username=options['email'].strip().lower(), is_staff=False).first()
        if not buyer:
            raise CommandError('Sign up a normal buyer first.')
        seller, created = User.objects.get_or_create(username='fixture-seller', defaults={'first_name':'Fixture seller'})
        if created:
            seller.set_unusable_password(); seller.save()
        for make, model, year, amount in [('BMW','M4',2021,'125.00'),('Audi','A4',2020,'85.00'),('Volvo','S60',2019,'50.00')]:
            vehicle, _ = Vehicle.objects.get_or_create(owner=seller, make=make, model=model, year=year)
            Auction.objects.get_or_create(vehicle=vehicle, winner=buyer, defaults={'final_price':amount,'status':'completed'})
        self.stdout.write(self.style.SUCCESS('Completed auction fixtures ready for '+buyer.username))
