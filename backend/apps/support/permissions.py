from functools import wraps

from django.http import JsonResponse


def regular_user_required(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({"detail": "Sign in to use support."}, status=401)
        if request.user.is_staff:
            return JsonResponse({"detail": "Support is available to buyer and seller accounts."}, status=403)
        return view(request, *args, **kwargs)

    return wrapped
