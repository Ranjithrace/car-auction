from django.core.exceptions import ValidationError
from django.db import DatabaseError
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_POST, require_http_methods
from rest_framework.exceptions import APIException

from apps.accounts.views import read_json
from integrations import support_chat

from .models import SupportRequest
from .permissions import regular_user_required
from .serializers import request_data, request_fields
from .services import cancel_request, get_request, owned_requests


@never_cache
@require_http_methods(["GET", "POST"])
@csrf_protect
@regular_user_required
def requests(request):
    if request.method == "GET":
        try:
            results = [request_data(ticket) for ticket in owned_requests(request.user)]
        except DatabaseError:
            return JsonResponse({"detail": "Support requests could not be retrieved."}, status=503)
        return JsonResponse({"requests": results})
    try:
        fields = request_fields(read_json(request))
        ticket = SupportRequest.objects.create(owner=request.user, **fields)
    except ValidationError as exc:
        return JsonResponse({"detail": exc.messages[0]}, status=400)
    except DatabaseError:
        return JsonResponse({"detail": "The support request could not be saved."}, status=503)
    return JsonResponse(request_data(ticket, detail=True), status=201)


@never_cache
@require_GET
@regular_user_required
def detail(request, pk):
    try:
        return JsonResponse(request_data(get_request(request.user, pk), detail=True))
    except APIException as exc:
        return JsonResponse({"detail": exc.detail}, status=exc.status_code)
    except DatabaseError:
        return JsonResponse({"detail": "The support request could not be retrieved."}, status=503)


@never_cache
@require_POST
@csrf_protect
@regular_user_required
def cancel(request, pk):
    data = read_json(request)
    if data.keys() != {"confirmed"} or data["confirmed"] is not True:
        return JsonResponse({"detail": "Confirm cancellation before continuing."}, status=400)
    try:
        return JsonResponse(request_data(cancel_request(request.user, pk), detail=True))
    except APIException as exc:
        return JsonResponse({"detail": exc.detail}, status=exc.status_code)
    except DatabaseError:
        return JsonResponse({"detail": "Cancellation could not be verified. Refresh the request."}, status=503)


@never_cache
@require_GET
@regular_user_required
def chat_widget(request):
    config = support_chat.widget_config()
    if config is None:
        return JsonResponse({"detail": "Support chat is unavailable."}, status=503)
    return JsonResponse({"widget": config, "accountId": request.user.pk})


@never_cache
@require_GET
@regular_user_required
def chat_context(request):
    if request.GET:
        return JsonResponse({"detail": "Chat context uses your signed-in account."}, status=400)
    if support_chat.widget_config() is None:
        return JsonResponse({"detail": "Support chat is unavailable."}, status=503)
    return JsonResponse(support_chat.visitor_context(request.user))
