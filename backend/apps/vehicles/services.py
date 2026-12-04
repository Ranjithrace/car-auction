from io import BytesIO
from PIL import Image, UnidentifiedImageError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.db.models import F, Q
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from apps.auctions.models import Auction
from .models import Vehicle, VehiclePhoto, VinEvidence, PhotoCleanup
from .serializers import VehicleInput


def visible(user):
    public = Q(verification_status='verified', auction__status__in=['scheduled', 'active', 'completed', 'cancelled'])
    if user.is_authenticated:
        if user.is_staff:
            return Vehicle.objects.all()
        public |= Q(owner=user)
    return Vehicle.objects.filter(public).distinct()


def lock(pk):
    # Match auction lock order: auction rows first, then vehicle write lock.
    # First SQL statement is a write, including when there are no auctions.
    # This obtains SQLite's writer lock before any eligibility reads.
    Auction.objects.filter(vehicle_id=pk).update(version=F('version') + 1)
    if not Vehicle.objects.filter(pk=pk).update(revision=F('revision')):
        raise NotFound('Vehicle not found.')
    return Vehicle.objects.select_for_update().get(pk=pk)


def seller(user):
    if not user.is_authenticated or user.is_staff:
        raise PermissionDenied('A regular signed-in seller account is required.')


def owned(user, pk):
    seller(user)
    v = lock(pk)
    if v.owner_id != user.pk:
        raise NotFound('Vehicle not found.')
    return v


def editable(v):
    if Auction.objects.filter(vehicle=v).exclude(status='draft').exists():
        raise ValidationError('Published auction history protects this vehicle from changes.')


@transaction.atomic
def save(user, data, pk=None):
    seller(user)
    v = owned(user, pk) if pk else Vehicle(owner=user)
    form = VehicleInput(data=data)
    form.is_valid(raise_exception=True)
    changed = any(getattr(v, k) != value for k, value in form.validated_data.items())
    if pk and changed:
        editable(v)
    if changed:
        for k, value in form.validated_data.items():
            setattr(v, k, value)
        v.verification_status = 'pending'
        v.verification_rejection_reason = ''
        v.revision += 1
    v.save()
    return v


def retry_cleanup(pk):
    task = PhotoCleanup.objects.filter(pk=pk).first()
    if task:
        try:
            default_storage.delete(task.name)
            if default_storage.exists(task.name):
                raise OSError('Storage still contains the file.')
        except Exception as exc:
            task.last_error = str(exc)
            task.save(update_fields=['last_error'])
        else:
            task.delete()


def queue_cleanup(name):
    task = PhotoCleanup.objects.create(name=name)
    transaction.on_commit(lambda: retry_cleanup(task.pk))


@transaction.atomic
def delete(user, pk, confirmed):
    v = owned(user, pk)
    if confirmed is not True:
        raise ValidationError('Confirm vehicle deletion first.')
    if Auction.objects.filter(vehicle=v).exists():
        raise ValidationError('Handle the related auction first. Vehicles referenced by auctions cannot be deleted.')
    v.delete()


@transaction.atomic
def upload(user, pk, files):
    v = owned(user, pk)
    editable(v)
    if not files or len(files) + v.photos.count() > 10:
        raise ValidationError('Upload 1 or more images; maximum 10 per vehicle.')
    prepared = []
    for file in files:
        if file.size > 5 * 1024 * 1024:
            raise ValidationError('Each image must be at most 5 MB.')
        try:
            with Image.open(file) as im:
                if im.format not in ['JPEG', 'PNG', 'WEBP'] or min(im.size) < 32 or max(im.size) > 8000 or im.width * im.height > 24000000:
                    raise ValueError()
                im.verify()
            file.seek(0)
            with Image.open(file) as im:
                im.load()
                out = BytesIO()
                im.convert('RGB').save(out, format='JPEG', quality=90)
            prepared.append(out.getvalue())
        except (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError):
            raise ValidationError('Use valid JPEG, PNG or WebP images, 32?8000 pixels and at most 24 megapixels.')
    stored = []
    try:
        for content in prepared:
            photo = VehiclePhoto(vehicle=v, display_order=(v.photos.order_by('-display_order').first().display_order + 1 if v.photos.exists() else 0), is_primary=not v.photos.exists())
            photo.image.save('photo.jpg', ContentFile(content), save=False)
            stored.append(photo.image.name)
            photo.save()
    except Exception:
        for name in stored:
            default_storage.delete(name)
        raise
    return v


@transaction.atomic
def change_photo(user, pk, photo_id, data=None):
    v = owned(user, pk)
    editable(v)
    photo = v.photos.filter(pk=photo_id).first()
    if not photo:
        raise NotFound('Photo not found.')
    if data is None:
        photo.delete()
    else:
        if set(data) - {'caption', 'display_order', 'is_primary'}:
            raise ValidationError('Invalid photo fields.')
        if 'caption' in data:
            if not isinstance(data['caption'], str) or len(data['caption']) > 240:
                raise ValidationError('Caption must be at most 240 characters.')
            photo.caption = data['caption']
        if 'display_order' in data:
            if type(data['display_order']) is not int or not 0 <= data['display_order'] <= 999:
                raise ValidationError('Order must be an integer from 0 to 999.')
            photo.display_order = data['display_order']
        if 'is_primary' in data:
            if data['is_primary'] is not True:
                raise ValidationError('Choose another primary image instead.')
            v.photos.update(is_primary=False)
            photo.is_primary = True
        photo.save()
    if v.photos.exists() and not v.photos.filter(is_primary=True).exists():
        first = v.photos.first()
        first.is_primary = True
        first.save()
    return v


def administrator(user):
    if not user.is_authenticated or not user.is_staff:
        raise PermissionDenied('Administrator access required.')


def import_vin(user, pk):
    administrator(user)
    v = Vehicle.objects.get(pk=pk)
    revision = v.revision
    from integrations.vin_api import decode
    result = decode(v.vin)
    with transaction.atomic():
        current = lock(pk)
        if current.revision != revision:
            raise ValidationError('Vehicle changed during lookup. Import again.')
        return VinEvidence.objects.create(vehicle=current, revision=revision, result=result)


@transaction.atomic
def verify(user, pk, data):
    administrator(user)
    v = lock(pk)
    editable(v)
    if data.get('decision') not in ['verified', 'rejected']:
        raise ValidationError('Choose verified or rejected.')
    if data['decision'] == 'verified':
        if type(data.get('evidence_id')) is not int:
            raise ValidationError('Select current imported VIN evidence.')
        evidence = v.evidence.filter(pk=data['evidence_id'], revision=v.revision).first()
        if not evidence or evidence.result.get('vin') != v.vin:
            raise ValidationError('Import current VIN evidence before approval.')
        r = evidence.result
        if r['make'].casefold() != v.make.casefold() or r['model'].casefold() != v.model.casefold():
            raise ValidationError('Imported make/model differ. Correct the submission before approval.')
        if data.get('year_reviewed') is not True:
            raise ValidationError('Confirm the manufacturing year was reviewed separately from model year.')
    reason = ''
    if data['decision'] == 'rejected':
        reason = data.get('rejection_reason')
        if not isinstance(reason, str) or not reason.strip():
            raise ValidationError('Provide a nonblank rejection reason.')
        reason = reason.strip()
        if len(reason) > 2000:
            raise ValidationError('Rejection reason must be at most 2000 characters.')
    v.verification_rejection_reason = reason
    v.verification_status = data['decision']
    v.save()
    return v
