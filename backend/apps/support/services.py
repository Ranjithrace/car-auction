from django.utils import timezone
from rest_framework.exceptions import APIException, NotFound

from .models import SupportRequest


class CancellationConflict(APIException):
    status_code = 409
    default_detail = "Cancellation was not performed. Only Open requests can be cancelled."


def owned_requests(user):
    return SupportRequest.objects.filter(owner=user)


def get_request(user, pk):
    ticket = owned_requests(user).filter(pk=pk).first()
    if ticket is None:
        raise NotFound("Support request is unavailable.")
    return ticket


def cancel_request(user, pk):
    now = timezone.now()
    # One conditional write prevents stale or repeated attempts from changing the record.
    changed = owned_requests(user).filter(pk=pk, status=SupportRequest.Status.OPEN).update(
        status=SupportRequest.Status.CANCELLED, cancelled_at=now, updated_at=now
    )
    ticket = get_request(user, pk)
    if not changed:
        raise CancellationConflict()
    return ticket
