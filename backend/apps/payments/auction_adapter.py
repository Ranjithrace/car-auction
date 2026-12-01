from django.http import Http404
from rest_framework.exceptions import NotFound
from apps.auctions.services import get_unpaid_won_auctions, get_payable_auction, mark_auction_paid


def available(user):
    return get_unpaid_won_auctions(user)


def payable(user, auction_id):
    # The teammate's service uses DRF. Translate its exception here.
    try:
        return get_payable_auction(user, auction_id)
    except NotFound as exc:
        raise Http404(str(exc)) from exc


def mark_paid(auction_id, user_id):
    return mark_auction_paid(auction_id, user_id)
