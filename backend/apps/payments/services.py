from datetime import timedelta

import stripe
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone
from apps.auctions.services import advance_if_due, locked
from . import auction_adapter
from .models import Payment, Receipt, BillingInformation


def configure():
    # Never use live Stripe keys in this university project.
    if not settings.STRIPE_SECRET_KEY.startswith('sk_test_'):
        raise ValidationError('Configure a Stripe test secret key first.')
    stripe.api_key = settings.STRIPE_SECRET_KEY


def checkout(user, auction_id, billing_id):
    configure()
    payment = prepare_payment(user, auction_id, billing_id)
    session = stripe_session(payment)
    if session.status in ('complete', 'expired'):
        reconcile(session)
    payment.refresh_from_db(fields=['status'])
    if payment.status != 'pending' or not session.url or session.status in ('complete', 'expired'):
        raise ValidationError('Checkout is closed. Refresh payment history before retrying.')
    return session.url


def prepare_payment(user, auction_id, billing_id):
    advance_if_due(auction_id)
    # The auction lock serializes eligibility and creation. No Stripe call holds it.
    with transaction.atomic():
        auction = auction_adapter.payable(user, auction_id)
        billing = BillingInformation.objects.filter(
            pk=billing_id, user=user, is_active=True
        ).first()
        if billing is None:
            raise ValidationError('Select your active billing information.')
        if Payment.objects.filter(auction_id=auction_id, status='successful').exists():
            raise ValidationError('Auction already paid.')

        snapshot = {
            'full_name': billing.full_name,
            'address_line': billing.address_line,
            'city': billing.city,
            'postal_code': billing.postal_code,
            'country': billing.country,
        }
        # Reuse an existing pending payment rather than creating a second one.
        payment, created = Payment.objects.get_or_create(
            auction_id=auction_id,
            status='pending',
            defaults={
                'user': user,
                'auction_title': auction.title,
                'billing': billing,
                'billing_snapshot': snapshot,
                'amount': auction.amount,
            },
        )
        if payment.user_id != user.pk:
            raise ValidationError('Payment not allowed.')
        if payment.billing_id != billing.pk or payment.billing_snapshot != snapshot:
            raise ValidationError('An existing checkout uses different billing details. Cancel it in payment history before starting another.')
        if payment.amount != auction.amount:
            raise ValidationError('The auction price changed. Cancel the existing checkout before starting another.')
        return payment


def stripe_session(payment):
    if payment.session_id:
        return stripe.checkout.Session.retrieve(payment.session_id)

    # Stripe can forget idempotency keys after 24 hours. An unknown older
    # payment needs reconciliation before it can safely be replaced.
    if timezone.now() >= payment.created_at + timedelta(hours=24):
        raise ValidationError(
            'This checkout needs reconciliation in Stripe before it can be retried or cancelled.'
        )
    try:
        session = create_stripe_session(payment)
    except stripe.InvalidRequestError as exc:
        # These validation errors reject session creation before a charge is possible.
        # Other errors may be ambiguous: retain the pending attempt and its key.
        if exc.code in {'amount_too_small', 'amount_too_large', 'parameter_invalid_integer'}:
            Payment.objects.filter(pk=payment.pk, status='pending', session_id__isnull=True).update(
                status='failed', completed_at=timezone.now(), failure_reason='Stripe rejected the checkout amount.',
            )
            raise ValidationError('Stripe rejected the checkout amount.') from exc
        raise
    Payment.objects.filter(pk=payment.pk, status='pending', session_id__isnull=True).update(session_id=session.id)
    return session


def create_stripe_session(payment):
    return stripe.checkout.Session.create(
        mode='payment',
        payment_method_types=['card'],
        line_items=[{
            'price_data': {
                'currency': 'eur',
                'unit_amount': int(payment.amount * 100),
                'product_data': {'name': payment.auction_title},
            },
            'quantity': 1,
        }],
        success_url=f'{settings.PAYMENTS_FRONTEND_URL}/?payment={payment.pk}',
        cancel_url=f'{settings.PAYMENTS_FRONTEND_URL}/?payment={payment.pk}&cancel=1',
        metadata={
            'payment_id': str(payment.pk),
            'attempt_key': str(payment.attempt_key),
        },
        # Retrying the same attempt should not create another Stripe session.
        idempotency_key=f'car-auction-payment-{payment.attempt_key}',
    )


def reconcile(session, event_type=''):
    # Stripe returns an SDK object. Convert it before reading dictionary fields.
    if hasattr(session, 'to_dict'):
        session = session.to_dict()
    metadata = session.get('metadata') or {}
    payment_id = metadata.get('payment_id')
    if not payment_id or not str(payment_id).isdigit():
        return
    if int(payment_id) > 2**63 - 1:
        return

    # Keep the same auction-first lock order as checkout, including on SQLite.
    auction_id = Payment.objects.filter(pk=payment_id).values_list('auction_id', flat=True).first()
    if auction_id is None:
        return
    with transaction.atomic():
        locked(auction_id)
        payment = Payment.objects.select_for_update().filter(pk=payment_id).first()
        if payment is None:
            return
        if str(payment.attempt_key) != metadata.get('attempt_key'):
            return
        if payment.session_id and payment.session_id != session['id']:
            return
        if session.get('currency') != 'eur' or session.get('amount_total') != int(payment.amount * 100):
            raise ValueError('Stripe amount or currency mismatch.')
        if payment.status == 'successful':
            return

        payment.session_id = session['id']
        if session.get('payment_status') == 'paid':
            complete_payment(payment, session)
        elif session.get('status') == 'expired':
            payment.status = 'cancelled'
            payment.failure_reason = 'Checkout expired or cancelled'
            payment.completed_at = timezone.now()
        elif event_type == 'checkout.session.async_payment_failed':
            payment.status = 'failed'
            payment.failure_reason = 'Payment failed'
            payment.completed_at = timezone.now()
        # Otherwise the payment remains pending: no receipt is created.
        payment.save()


def complete_payment(payment, session):
    payment.status = 'successful'
    payment.completed_at = timezone.now()
    payment.failure_reason = ''
    payment.provider_reference = session.get('payment_intent') or session['id']
    auction_adapter.mark_paid(payment.auction_id, payment.user_id)
    # A payment may receive the same notification more than once.
    Receipt.objects.get_or_create(
        payment=payment,
        defaults={
            'receipt_number': f'RCT-{payment.pk:08d}',
            'total_amount': payment.amount,
            'billed_name_snapshot': payment.billing_snapshot['full_name'],
            'billing_address_snapshot': payment.billing_snapshot,
        },
    )


def refresh(payment, cancel=False):
    if payment.status == 'pending' and (payment.session_id or cancel):
        configure()
        # A timeout may have created a remote session without returning its ID.
        # Replay the original attempt, and confirm expiry before freeing checkout.
        session = stripe_session(payment)
        if cancel and session.status == 'open':
            try:
                session = stripe.checkout.Session.expire(session.id)
            except stripe.InvalidRequestError:
                # The customer may have completed checkout concurrently.
                session = stripe.checkout.Session.retrieve(session.id)
                if session.status == 'open':
                    raise
        reconcile(session)
    payment.refresh_from_db()
    return payment
