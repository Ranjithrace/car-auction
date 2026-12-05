from django.http import JsonResponse

from apps.accounts.views import read_json
from apps.auctions.services import sync_due
from common.participation import participation_endpoint, require_fields
from .models import Bid, WatchlistEntry
from .serializers import bid_data, watch_data
from .services import add_watch, place_bid, remove_watch


@participation_endpoint("GET")
def watchlist(request):
    sync_due()
    entries = WatchlistEntry.objects.filter(user=request.user).select_related("auction__vehicle")
    return JsonResponse({"entries": [watch_data(entry) for entry in entries]})


@participation_endpoint("GET", "POST", "DELETE")
def watch(request, pk):
    if request.method == "GET":
        saved = WatchlistEntry.objects.filter(user=request.user, auction_id=pk).exists()
        return JsonResponse({"saved": saved})
    if request.method == "POST":
        return JsonResponse(watch_data(add_watch(request.user, pk)), status=201)
    remove_watch(request.user, pk)
    return JsonResponse({"saved": False})


@participation_endpoint("GET")
def history(request):
    sync_due()
    bids = Bid.objects.filter(bidder=request.user).select_related("auction__vehicle")
    return JsonResponse({"bids": [bid_data(bid) for bid in bids]})


@participation_endpoint("POST")
def bid(request, pk):
    data = read_json(request, parse_float=str)
    require_fields(data, required=("amount",))
    return JsonResponse(bid_data(place_bid(request.user, pk, data["amount"])), status=201)
