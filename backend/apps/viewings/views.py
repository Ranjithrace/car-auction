from django.http import JsonResponse

from apps.accounts.views import read_json
from common.participation import participation_endpoint, require_fields
from .models import VehicleViewingRequest
from .serializers import viewing_data
from .services import request_viewing, respond, seller_requests


@participation_endpoint("GET")
def mine(request):
    viewings = VehicleViewingRequest.objects.filter(buyer=request.user).select_related("auction__vehicle")
    return JsonResponse({"requests": [viewing_data(viewing) for viewing in viewings]})


@participation_endpoint("GET")
def incoming(request):
    viewings = seller_requests(request.user).select_related("auction__vehicle", "buyer")
    return JsonResponse({"requests": [viewing_data(viewing, incoming=True) for viewing in viewings]})


@participation_endpoint("POST")
def create(request, pk):
    data = read_json(request)
    require_fields(data, required=("requested_viewing_at",))
    viewing = request_viewing(request.user, pk, data["requested_viewing_at"])
    return JsonResponse(viewing_data(viewing), status=201)


@participation_endpoint("POST")
def response(request, pk):
    viewing = respond(request.user, pk, read_json(request))
    return JsonResponse(viewing_data(viewing, incoming=True))
