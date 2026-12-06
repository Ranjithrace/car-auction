"""Bind requests from the SPA to the session that rendered the current screen."""
from django.http import JsonResponse
from django.utils.crypto import constant_time_compare, salted_hmac

HEADER = "X-Account-Context"
BOOTSTRAP = {"/api/accounts/session/", "/api/accounts/login/", "/api/accounts/signup/"}


def account_context(request):
    user = request.user
    if not user.is_authenticated:
        return "anonymous"
    value = f"{request.session.session_key}:{user.pk}:{user.is_staff}"
    return salted_hmac("car-auction.account-context", value, algorithm="sha256").hexdigest()


def check_account_context(get_response):
    def middleware(request):
        expected = request.headers.get(HEADER)
        # Existing API clients may omit the SPA precondition. Session, CSRF and
        # ownership checks still apply to all clients.
        if (expected is not None and request.path_info.startswith("/api/")
                and request.path_info not in BOOTSTRAP
                and not constant_time_compare(expected, account_context(request))):
            response = JsonResponse({
                "code": "account_changed",
                "detail": "Your sign-in changed. Reopen this page before trying again.",
            }, status=409)
            response["Cache-Control"] = "no-store"
            return response
        return get_response(request)
    return middleware
