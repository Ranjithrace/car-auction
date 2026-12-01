from .models import Auction
from rest_framework.exceptions import NotFound

def get_unpaid_won_auctions(user):
    return Auction.objects.select_related('vehicle').filter(winner=user, status='completed', paid=False)

def get_payable_auction(user, auction_id):
    auction = get_unpaid_won_auctions(user).filter(pk=auction_id).first()
    if not auction:
        raise NotFound('Payment not allowed for this auction.')
    return auction

def mark_auction_paid(auction_id, user_id):
    if not Auction.objects.filter(pk=auction_id, winner_id=user_id, status='completed').update(paid=True):
        raise RuntimeError('Auction no longer matches payment.')
