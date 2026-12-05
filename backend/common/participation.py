from functools import wraps

from django.db import IntegrityError, OperationalError
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_http_methods
from rest_framework.exceptions import APIException, ValidationError


class ParticipationConflict(APIException):
    status_code = 409


def participation_endpoint(*methods):
    def decorate(view):
        @never_cache
        @require_http_methods(methods)
        @csrf_protect
        @wraps(view)
        def wrapped(request, *args, **kwargs):
            if not request.user.is_authenticated:
                return JsonResponse({"detail": "Sign in to continue."}, status=401)
            if request.user.is_staff:
                return JsonResponse({"detail": "A regular buyer or seller account is required."}, status=403)
            try:
                return view(request, *args, **kwargs)
            except APIException as exc:
                detail = exc.detail
                if isinstance(detail, list):
                    detail = " ".join(map(str, detail))
                return JsonResponse({"detail": detail}, status=exc.status_code)
            except IntegrityError:
                return JsonResponse({"detail": "This update conflicts with the current data. Refresh and retry."}, status=409)
            except OperationalError as exc:
                if not any(reason in str(exc).lower() for reason in ("locked", "deadlock", "could not serialize")):
                    raise
                return JsonResponse({"detail": "Another update is in progress. Please retry."}, status=409)
        return wrapped
    return decorate


def require_fields(data, *, required):
    if data.keys() != set(required):
        raise ValidationError("Submit only the fields required for this action.")
