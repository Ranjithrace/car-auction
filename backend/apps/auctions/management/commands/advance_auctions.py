import time
from django.core.management.base import BaseCommand
from apps.auctions.services import sync_due

class Command(BaseCommand):
    help = 'Advance scheduled auctions, close expired auctions and resolve pending requests. Run --watch locally; schedule this command in deployment.'
    def add_arguments(self, parser):
        parser.add_argument('--watch', action='store_true')
    def handle(self, *args, **options):
        while True:
            try:
                sync_due()
            except Exception as exc:
                if not options['watch']:
                    raise
                self.stderr.write(str(exc))
            if not options['watch']:
                break
            time.sleep(5)
