import json
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_protect
from django.views.decorators.http import require_GET, require_POST

User = get_user_model()

def account_data(user):
    if not user.is_authenticated:
        return {'user': None}
    return {'user': {'id': user.pk, 'email': user.email, 'name': user.get_full_name() or user.get_username(), 'role': 'admin' if user.is_staff else 'user'}}

def read_json(request):
    try:
        data = json.loads(request.body)
        return data if isinstance(data, dict) else {}
    except (ValueError, UnicodeError):
        return {}

@require_GET
@ensure_csrf_cookie
def session(request):
    return JsonResponse(account_data(request.user))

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

@require_POST
@csrf_protect
def signin(request):
    data = read_json(request)
    user = authenticate(request, username=str(data.get('email','')).strip().lower(), password=data.get('password'))
    if user is None:
        return JsonResponse({'detail': 'Invalid email or password.'}, status=401)
    login(request, user)
    return JsonResponse(account_data(user))

@require_POST
@csrf_protect
def signout(request):
    logout(request)
    return JsonResponse({'user': None})
