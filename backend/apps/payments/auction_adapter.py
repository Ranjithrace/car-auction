from django.http import Http404
from rest_framework.exceptions import NotFound
from apps.auctions import services as auctions


def available(user):
    auctions.sync_due()
    return auctions.get_unpaid_won_auctions(user)


def payable(user, auction_id):
    # The teammate's service uses DRF. Translate its exception here.
    try:
        auctions.advance_locked(auctions.locked(auction_id))
        return auctions.get_payable_auction(user, auction_id)
    except NotFound as exc:
        raise Http404(str(exc)) from exc


def mark_paid(auction_id, user_id):
    return auctions.mark_auction_paid(auction_id, user_id)
