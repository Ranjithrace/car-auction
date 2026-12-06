from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace

import stripe
from unittest.mock import patch
from django.test import override_settings
from django.contrib.auth import get_user_model
from django.test import TestCase, Client
from django.utils import timezone
from apps.payments.models import BillingInformation, Payment, Receipt
from apps.auctions.models import Auction
from apps.vehicles.models import Vehicle
from apps.payments.services import reconcile

@override_settings(STRIPE_SECRET_KEY='sk_test_fake')
class PaymentsTests(TestCase):
    def setUp(self):
        U=get_user_model()
        self.user=U.objects.create_user(username='buyer')
        self.other=U.objects.create_user(username='other')
        self.client.force_login(self.user)
        self.data=dict(full_name='Test Buyer',address_line='Test street 1',city='Kaunas',postal_code='12345',country='Lithuania')
        self.billing=BillingInformation.objects.create(user=self.user,**self.data)
        vehicle=Vehicle.objects.create(owner=self.other,make='Test',model='car',year=2020)
        self.auction=Auction.objects.create(winner=self.user,vehicle=vehicle,final_price=Decimal('125.00'),status='completed')
    def test_billing_crud_and_ownership(self):
        url='/api/payments/billing/'
        r=self.client.post(url,self.data,content_type='application/json'); self.assertEqual(r.status_code,201)
        pk=r.json()['id']; self.assertEqual(self.client.patch(f'{url}{pk}/',{'city':'Vilnius'},content_type='application/json').status_code,200)
        self.assertEqual(self.client.post(url,{},content_type='application/json').status_code,400)
        self.client.force_login(self.other); self.assertEqual(self.client.get(f'{url}{pk}/').status_code,404)
        self.client.force_login(self.user); self.assertEqual(self.client.delete(f'{url}{pk}/').status_code,204)
        self.assertEqual(self.client.get(f'{url}{pk}/').status_code,404)
    def test_checkout_and_receipt(self):
        with patch('apps.payments.services.stripe.checkout.Session.create') as create:
            create.return_value.id='cs_test_1'; create.return_value.url='https://checkout.stripe.com/test'
            r=self.client.post('/api/payments/checkout/',{'auction_id':self.auction.pk,'billing_id':self.billing.pk},content_type='application/json')
            self.assertEqual(r.status_code,200)
            self.assertEqual(create.call_args.kwargs['line_items'][0]['price_data']['unit_amount'],12500)
        p=Payment.objects.get(); session=dict(id='cs_test_1',metadata={'payment_id':str(p.pk),'attempt_key':str(p.attempt_key)},currency='eur',amount_total=12500,payment_status='paid',payment_intent='pi_test',status='complete')
        from types import SimpleNamespace
        reconcile(SimpleNamespace(to_dict=lambda:session)); reconcile(session)
        p.refresh_from_db(); self.auction.refresh_from_db()
        self.assertEqual(p.status,'successful'); self.assertTrue(self.auction.paid); self.assertEqual(Receipt.objects.count(),1)
        self.assertEqual(self.client.get(f'/api/payments/history/{p.pk}/receipt/').status_code,200)
        self.client.force_login(self.other); self.assertEqual(self.client.get(f'/api/payments/history/{p.pk}/receipt/').status_code,404)
    def test_other_buyer_cannot_pay(self):
        self.client.force_login(self.other)
        self.assertEqual(self.client.post('/api/payments/checkout/',{'auction_id':self.auction.pk,'billing_id':self.billing.pk},content_type='application/json').status_code,404)
    def test_anonymous(self):
        self.client.logout()
        self.assertEqual(self.client.get('/api/payments/billing/').status_code,403)
    def test_invalid_webhook(self):
        with override_settings(STRIPE_WEBHOOK_SECRET='whsec_test'):
            self.assertEqual(self.client.post('/api/payments/webhook/',{},content_type='application/json').status_code,400)

    def test_csrf_required_for_browser_writes(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        response = client.post('/api/payments/billing/', self.data, content_type='application/json')
        self.assertEqual(response.status_code, 403)

    def test_invalid_json_and_field_lengths(self):
        url = '/api/payments/billing/'
        self.assertEqual(self.client.post(url, '{', content_type='application/json').status_code, 400)
        self.assertEqual(self.client.post(url, {**self.data, 'full_name': 'x' * 151}, content_type='application/json').status_code, 400)
        self.assertEqual(self.client.post(url, {**self.data, 'city': 123}, content_type='application/json').status_code, 400)

    def test_cancelled_and_pending_payment(self):
        payment = Payment.objects.create(user=self.user, auction=self.auction,
            auction_title=self.auction.title, billing=self.billing,
            billing_snapshot=self.data, amount=self.auction.amount, session_id='cs_test_cancel')
        session = dict(id=payment.session_id, currency='eur', amount_total=12500,
                       metadata={'payment_id': str(payment.pk), 'attempt_key': str(payment.attempt_key)},
                       payment_status='unpaid', status='open')
        reconcile(session)
        payment.refresh_from_db()
        self.assertEqual(payment.status, 'pending')
        session['status'] = 'expired'
        reconcile(session)
        payment.refresh_from_db()
        self.auction.refresh_from_db()
        self.assertEqual(payment.status, 'cancelled')
        self.assertFalse(self.auction.paid)
        self.assertFalse(Receipt.objects.exists())

    def test_failed_payment_notification(self):
        payment = Payment.objects.create(user=self.user, auction=self.auction,
            auction_title=self.auction.title, billing=self.billing,
            billing_snapshot=self.data, amount=self.auction.amount, session_id='cs_test_failed')
        reconcile(dict(id=payment.session_id, currency='eur', amount_total=12500,
                       metadata={'payment_id': str(payment.pk), 'attempt_key': str(payment.attempt_key)},
                       payment_status='unpaid', status='complete'), 'checkout.session.async_payment_failed')
        payment.refresh_from_db()
        self.assertEqual(payment.status, 'failed')
        self.assertFalse(Receipt.objects.exists())

    def start_checkout(self, billing=None):
        return self.client.post('/api/payments/checkout/', {
            'auction_id': self.auction.pk, 'billing_id': (billing or self.billing).pk,
        }, content_type='application/json')

    def test_cancel_unknown_checkout_recovers_same_attempt_before_allowing_new_billing(self):
        alternate = BillingInformation.objects.create(user=self.user, **{**self.data, 'city': 'Vilnius'})
        with patch.object(stripe.checkout.Session, 'create', side_effect=stripe.APIConnectionError('Connection interrupted')) as create:
            self.assertEqual(self.start_checkout().status_code, 400)
            original = create.call_args.kwargs
        pending = Payment.objects.get()
        self.assertIsNone(pending.session_id)
        self.assertEqual(self.start_checkout(alternate).status_code, 400)
        self.billing.city = 'Kaunas'
        self.billing.save(update_fields=['city'])
        self.assertEqual(self.start_checkout().status_code, 400)

        recovered = SimpleNamespace(id='cs_recovered', status='open', url='https://checkout.stripe.com/test-recovered')
        expired = dict(id=recovered.id, currency='eur', amount_total=12500, status='expired',
                       metadata=original['metadata'], payment_status='unpaid')
        refresh = f'/api/payments/history/{pending.pk}/refresh/'
        with patch.object(stripe.checkout.Session, 'create', return_value=recovered) as create, \
                patch.object(stripe.checkout.Session, 'expire', return_value=expired) as expire:
            self.assertEqual(self.client.post(refresh, {'cancel': True}, content_type='application/json').json()['status'], 'cancelled')
            self.assertEqual(create.call_args.kwargs, original)
            expire.assert_called_once_with(recovered.id)
        second = SimpleNamespace(id='cs_new', status='open', url='https://checkout.stripe.com/test-new')
        with patch.object(stripe.checkout.Session, 'create', return_value=second) as create:
            self.assertEqual(self.start_checkout().status_code, 200)
            self.assertNotEqual(create.call_args.kwargs['idempotency_key'], original['idempotency_key'])
        self.assertEqual(Payment.objects.get(status='pending').billing_snapshot['city'], 'Kaunas')

    def test_direct_checkout_finalizes_expired_auction_without_worker(self):
        from apps.bidding.models import Bid

        now = timezone.now()
        Auction.objects.filter(pk=self.auction.pk).update(
            status='active', winner=None, final_price=None,
            start_at=now - timedelta(hours=2), end_at=now - timedelta(hours=1),
        )
        Bid.objects.create(auction=self.auction, bidder=self.user, amount=Decimal('125.00'))
        session = SimpleNamespace(id='cs_worker_stopped', status='open', url='https://checkout.stripe.com/test-worker')
        with patch.object(stripe.checkout.Session, 'create', return_value=session) as create:
            self.assertEqual(self.start_checkout().status_code, 200)
            self.assertEqual(create.call_args.kwargs['line_items'][0]['price_data']['unit_amount'], 12500)
        self.auction.refresh_from_db()
        self.assertEqual((self.auction.status, self.auction.winner_id), ('completed', self.user.pk))

    def test_unknown_checkout_stays_pending_if_provider_unavailable_or_key_too_old(self):
        with patch.object(stripe.checkout.Session, 'create', side_effect=stripe.APIConnectionError('Connection interrupted')) as create:
            self.assertEqual(self.start_checkout().status_code, 400)
            pending = Payment.objects.get()
            refresh = f'/api/payments/history/{pending.pk}/refresh/'
            self.assertEqual(self.client.post(refresh, {'cancel': True}, content_type='application/json').status_code, 400)
            self.assertEqual(create.call_count, 2)
            self.assertEqual(create.call_args_list[0].kwargs, create.call_args_list[1].kwargs)
            Payment.objects.filter(pk=pending.pk).update(created_at=timezone.now() - timedelta(hours=25))
            self.assertEqual(self.client.post(refresh, {'cancel': True}, content_type='application/json').status_code, 400)
            self.assertEqual(create.call_count, 2)
        pending.refresh_from_db()
        self.assertEqual(pending.status, 'pending')

    def test_recovered_paid_checkout_cannot_be_cancelled_or_replaced(self):
        with patch.object(stripe.checkout.Session, 'create', side_effect=stripe.APIConnectionError('Connection interrupted')) as create:
            self.assertEqual(self.start_checkout().status_code, 400)
            metadata = create.call_args.kwargs['metadata']
        pending = Payment.objects.get()
        paid = dict(id='cs_paid', currency='eur', amount_total=12500, status='complete', metadata=metadata,
                    payment_status='paid')
        provider_session = stripe.checkout.Session.construct_from(paid, None)
        with patch.object(stripe.checkout.Session, 'create', return_value=provider_session), \
                patch.object(stripe.checkout.Session, 'expire') as expire:
            response = self.client.post(f'/api/payments/history/{pending.pk}/refresh/', {'cancel': True},
                                        content_type='application/json')
            self.assertEqual(response.json()['status'], 'successful')
            expire.assert_not_called()
        self.assertEqual(self.start_checkout().status_code, 404)
        self.assertTrue(Receipt.objects.filter(payment=pending).exists())

    def test_staff_is_denied_on_all_buyer_payment_routes(self):
        self.user.is_staff = True
        self.user.save(update_fields=['is_staff'])
        for path in ('billing/', f'billing/{self.billing.pk}/', 'history/', 'history/1/',
                     'history/1/receipt/', 'auctions/'):
            self.assertEqual(self.client.get('/api/payments/' + path).status_code, 403)
        self.assertEqual(self.start_checkout().status_code, 403)
        self.assertEqual(self.client.post('/api/payments/history/1/refresh/', {}, content_type='application/json').status_code, 403)

    def test_legacy_subminimum_result_is_not_payable(self):
        Auction.objects.filter(pk=self.auction.pk).update(final_price=Decimal('0.49'))
        self.assertEqual(self.client.get('/api/payments/auctions/').json(), [])
        self.assertTrue(self.client.get(f'/api/auctions/{self.auction.pk}/').json()['below_payment_minimum'])
        with patch.object(stripe.checkout.Session, 'create') as create:
            self.assertEqual(self.start_checkout().status_code, 404)
            create.assert_not_called()
