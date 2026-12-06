import json
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import DatabaseError, IntegrityError
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_protect
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST, require_http_methods

from .session_context import account_context
from .services import get_profile, profile_data, update_profile

User = get_user_model()

def account_data(user):
    if not user.is_authenticated:
        return {'user': None}
    return {'user': {'id': user.pk, 'email': user.email, 'name': user.get_full_name() or user.get_username(), 'role': 'admin' if user.is_staff else 'user'}}

def read_json(request, *, parse_float=None):
    try:
        data = json.loads(request.body, parse_float=parse_float)
        return data if isinstance(data, dict) else {}
    except (ValueError, UnicodeError):
        return {}

@never_cache
@require_GET
@ensure_csrf_cookie
def session(request):
    return JsonResponse({**account_data(request.user), 'context': account_context(request)})

@require_POST
@csrf_protect
def signup(request):
    data = read_json(request)
    email = str(data.get('email', '')).strip().lower()
    name = str(data.get('name', '')).strip()
    password = data.get('password', '')
    if not name or len(name) > 150 or len(email) > 150 or not isinstance(password, str) or len(password) < 8:
        return JsonResponse({'detail': 'Enter a name, valid email and password of at least 8 characters.'}, status=400)
    try:
        validate_email(email)
        user = User(username=email, email=email, first_name=name)
        validate_password(password, user)
        if User.objects.filter(username=email).exists():
            return JsonResponse({'detail': 'An account with this email already exists.'}, status=400)
        user.set_password(password)
        user.save()
    except ValidationError as exc:
        return JsonResponse({'detail': ' '.join(exc.messages)}, status=400)
    except IntegrityError:
        return JsonResponse({'detail': 'An account with this email already exists.'}, status=400)
    return JsonResponse({'detail': 'Account created. Sign in now.'}, status=201)

@never_cache
@require_POST
@csrf_protect
def signin(request):
    data = read_json(request)
    user = authenticate(request, username=str(data.get('email','')).strip().lower(), password=data.get('password'))
    if user is None:
        return JsonResponse({'detail': 'Invalid email or password.'}, status=401)
    login(request, user)
    return JsonResponse({**account_data(user), 'context': account_context(request)})

@require_POST
@csrf_protect
def signout(request):
    logout(request)
    return JsonResponse({'user': None})


@never_cache
@require_http_methods(["GET", "PUT"])
@csrf_protect
def profile(request):
    if not request.user.is_authenticated:
        return JsonResponse({"detail": "Sign in to view your profile."}, status=401)
    user = request.user
    try:
        if request.method == "PUT":
            user, details = update_profile(user, read_json(request))
        else:
            details = get_profile(user)
        return JsonResponse({**account_data(user), "profile": profile_data(user, details)})
    except ValidationError as exc:
        return JsonResponse({"detail": " ".join(exc.messages)}, status=400)
    except IntegrityError:
        return JsonResponse({"detail": "An account with this email already exists."}, status=409)
    except User.DoesNotExist:
        return JsonResponse({"detail": "Your profile is unavailable."}, status=404)
    except DatabaseError:
        return JsonResponse({"detail": "Your profile could not be retrieved or saved."}, status=503)
