import json
from functools import wraps
import stripe
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import OperationalError
from django.http import HttpResponse, JsonResponse, Http404
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST, require_http_methods
from .models import BillingInformation, Payment, Receipt
from . import services, auction_adapter

# These helpers replace serializers: they explicitly choose the JSON fields.
def billing_data(billing):
    return {
        'id': billing.id,
        'full_name': billing.full_name,
        'address_line': billing.address_line,
        'city': billing.city,
        'postal_code': billing.postal_code,
        'country': billing.country,
        'created_at': billing.created_at,
    }


def receipt_data(receipt):
    return {
        'receipt_number': receipt.receipt_number,
        'issued_at': receipt.issued_at,
        'total_amount': str(receipt.total_amount),
        'billed_name_snapshot': receipt.billed_name_snapshot,
        'billing_address_snapshot': receipt.billing_address_snapshot,
        'document_url': receipt.document_url,
    }


def payment_data(payment):
    receipt = Receipt.objects.filter(payment=payment).first()
    return {
        'id': payment.id,
        'auction_id': payment.auction_id,
        'auction_title': payment.auction_title,
        'amount': str(payment.amount),
        'status': payment.status,
        'created_at': payment.created_at,
        'completed_at': payment.completed_at,
        'provider_reference': payment.provider_reference,
        'failure_reason': payment.failure_reason,
        'billing_snapshot': payment.billing_snapshot,
        'receipt': receipt_data(receipt) if receipt else None,
    }


def error(message, status=400):
    return JsonResponse({'detail': message}, status=status)


def buyer_required(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return error('Login required.', 403)
        if request.user.is_staff:
            return error('A regular buyer account is required.', 403)
        try:
            return view(request, *args, **kwargs)
        except OperationalError as exc:
            if 'locked' not in str(exc).lower():
                raise
            return error('Another update is in progress. Please retry.', 409)
    return wrapped


def read_json(request):
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeError):
        raise ValidationError('Invalid JSON.')
    if not isinstance(data, dict):
        raise ValidationError('Expected a JSON object.')
    return data


def validate_billing(data, partial=False):
    # Validate only the fields a buyer is allowed to change.
    fields = {'full_name': 150, 'address_line': 250, 'city': 100,
              'postal_code': 20, 'country': 100}
    cleaned = {}
    for name, limit in fields.items():
        if partial and name not in data:
            continue
        value = data.get(name)
        label = name.replace('_', ' ').capitalize()
        if not isinstance(value, str) or not value.strip():
            raise ValidationError(f'{label} is required.')
        value = value.strip()
        if len(value) > limit or '\x00' in value:
            raise ValidationError(f'{label} contains invalid data or exceeds {limit} characters.')
        cleaned[name] = value
    return cleaned


# GET lists the buyer's billing information; POST adds a new record.
@require_http_methods(['GET', 'POST'])
@buyer_required
def billing(request):
    if request.method == 'GET':
        records = BillingInformation.objects.filter(user=request.user, is_active=True).order_by('id')
        return JsonResponse([billing_data(record) for record in records], safe=False)

    try:
        data = validate_billing(read_json(request))
    except ValidationError as exc:
        return error(' '.join(exc.messages))
    record = BillingInformation.objects.create(user=request.user, **data)
    return JsonResponse(billing_data(record), status=201)


# GET, PUT, PATCH and DELETE operate on one owned, active billing record.
@require_http_methods(['GET', 'PUT', 'PATCH', 'DELETE'])
@buyer_required
def billing_details(request, pk):
    record = BillingInformation.objects.filter(pk=pk, user=request.user, is_active=True).first()
    if record is None:
        return error('Billing information not found.', 404)
    if request.method == 'GET':
        return JsonResponse(billing_data(record))
    if request.method == 'DELETE':
        record.is_active = False
        record.save(update_fields=['is_active'])
        return HttpResponse(status=204)

    # PUT replaces all editable fields; PATCH changes only supplied fields.
    try:
        data = validate_billing(read_json(request), partial=request.method == 'PATCH')
    except ValidationError as exc:
        return error(' '.join(exc.messages))
    for name, value in data.items():
        setattr(record, name, value)
    if data:
        record.save(update_fields=list(data))
    return JsonResponse(billing_data(record))


@require_GET
@buyer_required
def history(request):
    records = Payment.objects.filter(user=request.user).order_by('-created_at')
    return JsonResponse([payment_data(record) for record in records], safe=False)


@require_GET
@buyer_required
def payment_details(request, pk):
    payment = Payment.objects.filter(pk=pk, user=request.user).first()
    if payment is None:
        return error('Payment not found.', 404)
    return JsonResponse(payment_data(payment))


@require_GET
@buyer_required
def auctions(request):
    records = auction_adapter.available(request.user)
    data = [{'id': a.id, 'title': a.title, 'amount': str(a.amount)} for a in records]
    return JsonResponse(data, safe=False)


@require_POST
@buyer_required
def checkout(request):
    try:
        data = read_json(request)
        auction_id = data.get('auction_id')
        billing_id = data.get('billing_id')
        if type(auction_id) is not int or not 0 < auction_id <= 2**63 - 1:
            return error('Select a valid auction.')
        if type(billing_id) is not int or not 0 < billing_id <= 2**63 - 1:
            return error('Select valid billing information.')
        url = services.checkout(request.user, auction_id, billing_id)
    except ValidationError as exc:
        return error(' '.join(exc.messages))
    except Http404:
        return error('Payment not allowed for this auction.', 404)
    except stripe.StripeError:
        return error('Checkout could not be opened. Retry with the same billing details or cancel the attempt from Payment history.')
    return JsonResponse({'url': url})


@require_POST
@buyer_required
def refresh(request, pk):
    payment = Payment.objects.filter(pk=pk, user=request.user).first()
    if payment is None:
        return error('Payment not found.', 404)
    try:
        data = read_json(request)
        payment = services.refresh(payment, cancel=data.get('cancel') is True)
    except ValidationError as exc:
        return error(' '.join(exc.messages))
    except stripe.StripeError:
        return error('Stripe could not confirm the payment status. Retry before starting another checkout.')
    return JsonResponse(payment_data(payment))


@require_GET
@buyer_required
def receipt(request, pk):
    record = Receipt.objects.filter(payment_id=pk, payment__user=request.user,
                                    payment__status='successful').first()
    if record is None:
        return error('Receipt not found.', 404)
    return JsonResponse(receipt_data(record))


# Stripe is not a logged-in browser. Only this endpoint is CSRF-exempt;
# Stripe's signature authenticates the incoming notification instead.
@csrf_exempt
@require_POST
def webhook(request):
    if not settings.STRIPE_WEBHOOK_SECRET:
        return HttpResponse(status=503)
    try:
        event = stripe.Webhook.construct_event(
            request.body,
            request.headers.get('Stripe-Signature', ''),
            settings.STRIPE_WEBHOOK_SECRET,
        )
    except (ValueError, stripe.SignatureVerificationError):
        return HttpResponse(status=400)
    if event['type'] in (
        'checkout.session.completed',
        'checkout.session.expired',
        'checkout.session.async_payment_succeeded',
        'checkout.session.async_payment_failed',
    ):
        services.reconcile(event['data']['object'], event['type'])
    return HttpResponse(status=200)
