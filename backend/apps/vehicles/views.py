from functools import wraps
from django.http import JsonResponse, FileResponse
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_http_methods
from django.db import IntegrityError, OperationalError
from rest_framework.exceptions import APIException, NotFound
from apps.accounts.views import read_json
from . import services
from .models import Vehicle, VehiclePhoto, PhotoCleanup


def endpoint(methods, auth=False):
    def decorate(fn):
        @require_http_methods(methods)
        @csrf_protect
        @wraps(fn)
        def wrapper(request, *args, **kwargs):
            if auth and not request.user.is_authenticated:
                return JsonResponse({'detail': 'Sign in to continue.'}, status=401)
            try:
                return fn(request, *args, **kwargs)
            except APIException as exc:
                return JsonResponse({'detail': exc.detail}, status=exc.status_code)
            except (Vehicle.DoesNotExist, VehiclePhoto.DoesNotExist):
                return JsonResponse({'detail': 'Vehicle or photograph not found.'}, status=404)
            except (IntegrityError, OperationalError):
                return JsonResponse({'detail': 'Conflicting update. Refresh and retry.'}, status=409)
        return wrapper
    return decorate


def vehicle_data(v, user):
    mine = user.is_authenticated and user.pk == v.owner_id and not user.is_staff
    protected = v.auction_set.exclude(status='draft').exists()
    data = dict(id=v.pk, owner_id=v.owner_id, make=v.make, model=v.model, year=v.year, vin=v.vin,
                description=v.description, verification_status=v.verification_status,
                created_at=v.created_at, updated_at=v.updated_at, mine=mine,
                can_edit=mine and not protected, can_delete=mine and not v.auction_set.exists(),
                photos=[dict(id=p.pk, url=f'/api/vehicles/{v.pk}/photos/{p.pk}/image/', caption=p.caption,
                             display_order=p.display_order, is_primary=p.is_primary) for p in v.photos.all()])
    if user.is_authenticated and (user.pk == v.owner_id or user.is_staff):
        data['verification_rejection_reason'] = v.verification_rejection_reason
    return data


@endpoint(['GET'])
def listing(request):
    qs = services.visible(request.user).filter(verification_status='verified', auction__status__in=['scheduled','active','completed','cancelled']).distinct()
    return JsonResponse({'vehicles': [vehicle_data(v, request.user) for v in qs.order_by('-pk')]})


@endpoint(['GET', 'POST'], auth=True)
def mine(request):
    services.seller(request.user)
    if request.method == 'POST':
        return JsonResponse(vehicle_data(services.save(request.user, read_json(request)), request.user), status=201)
    return JsonResponse({'vehicles': [vehicle_data(v, request.user) for v in Vehicle.objects.filter(owner=request.user).order_by('-pk')]})


@endpoint(['GET', 'PUT', 'DELETE'])
def detail(request, pk):
    if request.method == 'GET':
        v = services.visible(request.user).filter(pk=pk).first()
        if not v:
            raise NotFound('Vehicle not found.')
        return JsonResponse(vehicle_data(v, request.user))
    if not request.user.is_authenticated:
        return JsonResponse({'detail': 'Sign in to continue.'}, status=401)
    if request.method == 'DELETE':
        services.delete(request.user, pk, read_json(request).get('confirmed'))
        pending = PhotoCleanup.objects.exists()
        return JsonResponse({'detail': 'Vehicle deleted. File cleanup requires retry by an administrator.' if pending else 'Vehicle and photographs deleted.', 'cleanup_pending': pending})
    return JsonResponse(vehicle_data(services.save(request.user, read_json(request), pk), request.user))


@endpoint(['POST'], auth=True)
def photos(request, pk):
    return JsonResponse(vehicle_data(services.upload(request.user, pk, request.FILES.getlist('images')), request.user), status=201)


@endpoint(['PATCH', 'DELETE'], auth=True)
def photo(request, pk, photo_id):
    v = services.change_photo(request.user, pk, photo_id, read_json(request) if request.method == 'PATCH' else None)
    result = vehicle_data(v, request.user)
    result['cleanup_pending'] = PhotoCleanup.objects.exists()
    return JsonResponse(result)


@endpoint(['GET'])
def image(request, pk, photo_id):
    v = services.visible(request.user).filter(pk=pk).first()
    if not v:
        raise NotFound('Photograph not found.')
    p = v.photos.get(pk=photo_id)
    try:
        stored_image = p.image.open('rb')
    except FileNotFoundError:
        raise NotFound('Photograph file is no longer available.')
    response = FileResponse(stored_image, content_type='image/jpeg')
    response['Cache-Control'] = 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


@endpoint(['GET'], auth=True)
def pending(request):
    services.administrator(request.user)
    return JsonResponse({'vehicles': [vehicle_data(v, request.user) for v in Vehicle.objects.filter(verification_status='pending')]})


@endpoint(['POST'], auth=True)
def lookup(request, pk):
    e = services.import_vin(request.user, pk)
    return JsonResponse({'id': e.pk, 'result': e.result, 'imported_at': e.imported_at})


@endpoint(['POST'], auth=True)
def verification(request, pk):
    return JsonResponse(vehicle_data(services.verify(request.user, pk, read_json(request)), request.user))
