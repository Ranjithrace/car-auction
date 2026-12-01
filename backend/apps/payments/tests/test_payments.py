from decimal import Decimal
from unittest.mock import patch
from django.test import override_settings
from django.contrib.auth import get_user_model
from django.test import TestCase, Client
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
