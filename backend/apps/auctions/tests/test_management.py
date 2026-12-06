from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.test import TestCase, Client
from django.utils import timezone
from rest_framework.exceptions import ValidationError, NotFound
from .. import services
from ..models import Auction, AuctionCancellationRequest
from apps.vehicles.models import Vehicle

class AuctionTests(TestCase):
    def setUp(self):
        U=get_user_model()
        self.seller=U.objects.create_user(username='seller',password='Test-password-42')
        self.other=U.objects.create_user(username='other',password='Test-password-42')
        self.admin=U.objects.create_user(username='admin',password='Test-password-42',is_staff=True)
        self.vehicle=Vehicle.objects.create(owner=self.seller,make='Test',model='Car',year=2024,verification_status='verified')
        self.values={'vehicle_id':self.vehicle.pk,'starting_price':'100.00','minimum_bid_increment':'5.00','start_at':(timezone.now()-timedelta(minutes=1)).isoformat(),'end_at':(timezone.now()+timedelta(days=1)).isoformat()}
    def draft(self):
        return services.save_draft(self.seller,self.values)
    def active(self):
        return services.publish(self.seller,self.draft().pk)
    def bid(self):
        return [{'id':1,'bidder_id':self.other.pk,'amount':Decimal('120.00'),'placed_at':timezone.now()}]
    def test_create_edit_delete_persist(self):
        a=self.draft();self.assertIsNone(a.final_price)
        services.save_draft(self.seller,{**self.values,'starting_price':'150.00'},a.pk)
        a.refresh_from_db();self.assertEqual(a.starting_price,Decimal('150'))
        services.delete_draft(self.seller,a.pk);self.assertFalse(Auction.objects.filter(pk=a.pk).exists())
    def test_other_seller_cannot_mutate(self):
        a=self.draft()
        for action in [lambda:services.save_draft(self.other,self.values,a.pk),lambda:services.delete_draft(self.other,a.pk),lambda:services.publish(self.other,a.pk)]:
            with self.assertRaises(NotFound):action()
        self.assertTrue(Auction.objects.filter(pk=a.pk).exists())
    def test_invalid_prices_and_dates(self):
        for price in ['NaN','Infinity','0','-1','1.001','10000000000']:
            with self.assertRaises(ValidationError):services.save_draft(self.seller,{**self.values,'starting_price':price})
        with self.assertRaises(ValidationError):services.save_draft(self.seller,{**self.values,'end_at':self.values['start_at']})
        self.assertEqual(Auction.objects.count(),0)
    def test_publish_requires_verified_vehicle(self):
        a=self.draft();self.vehicle.verification_status='pending';self.vehicle.save()
        with self.assertRaises(ValidationError):services.publish(self.seller,a.pk)
        a.refresh_from_db();self.assertEqual(a.status,'draft')
    def test_publish_scheduled_and_active(self):
        a=self.active();self.assertEqual(a.status,'active')
        with self.assertRaises(ValidationError):services.save_draft(self.seller,self.values,a.pk)
        with self.assertRaises(ValidationError):services.delete_draft(self.seller,a.pk)
        a.status='cancelled';a.save()
        self.values['start_at']=(timezone.now()+timedelta(hours=1)).isoformat()
        b=services.publish(self.seller,self.draft().pk);self.assertEqual(b.status,'scheduled')
    def test_duplicate_publication(self):
        self.active();a=self.draft()
        with self.assertRaises(ValidationError):services.publish(self.seller,a.pk)
    def test_no_bids_automatic_cancel(self):
        a=self.active();r=services.request_cancellation(self.seller,a.pk,{'reason':'Cannot sell'})
        a.refresh_from_db();self.assertEqual((r.status,a.status),('approved','cancelled'));self.assertIsNone(r.reviewer)
    @patch('apps.auctions.services.accepted_bids')
    def test_pending_duplicate_and_approval(self,bids):
        bids.return_value=self.bid();a=self.active()
        r=services.request_cancellation(self.seller,a.pk,{'reason':'Cannot sell'})
        a.refresh_from_db();self.assertEqual((r.status,a.status),('pending','active'))
        with self.assertRaises(ValidationError):services.request_cancellation(self.seller,a.pk,{'reason':'Duplicate'})
        services.review_cancellation(self.admin,r.pk,{'decision':'approved','decision_reason':'Valid reason'})
        a.refresh_from_db();r.refresh_from_db();self.assertEqual(a.status,'cancelled');self.assertEqual(r.reviewer,self.admin)
        with self.assertRaises(ValidationError):services.review_cancellation(self.admin,r.pk,{'decision':'rejected','decision_reason':'Overwrite'})
    @patch('apps.auctions.services.accepted_bids')
    def test_rejection_keeps_auction_active(self,bids):
        bids.return_value=self.bid();a=self.active();r=services.request_cancellation(self.seller,a.pk,{'reason':'Reason'})
        services.review_cancellation(self.admin,r.pk,{'decision':'rejected','decision_reason':'Insufficient reason'})
        a.refresh_from_db();self.assertEqual(a.status,'active')
    @patch('apps.auctions.services.accepted_bids')
    def test_expiry_resolves_without_admin_and_selects_winner(self,bids):
        bids.return_value=self.bid();a=self.active();r=services.request_cancellation(self.seller,a.pk,{'reason':'Reason'})
        Auction.objects.filter(pk=a.pk).update(start_at=timezone.now()-timedelta(hours=2),end_at=timezone.now()-timedelta(hours=1))
        services.sync_due();a.refresh_from_db();r.refresh_from_db()
        self.assertEqual((a.status,r.status),('completed','rejected'));self.assertEqual(a.winner_id,self.other.pk);self.assertEqual(a.final_price,Decimal('120'))
        self.assertEqual(services.get_payable_auction(self.other,a.pk),a)
        services.mark_auction_paid(a.pk,self.other.pk);a.refresh_from_db();self.assertTrue(a.paid)
    def test_unsold_expiry_not_payable(self):
        a=self.active();Auction.objects.filter(pk=a.pk).update(start_at=timezone.now()-timedelta(hours=2),end_at=timezone.now()-timedelta(hours=1))
        services.sync_due();a.refresh_from_db();self.assertIsNone(a.winner);self.assertIsNone(a.final_price)
        self.assertFalse(services.get_unpaid_won_auctions(self.other).exists())
    def test_private_draft_and_admin_permissions(self):
        a=self.draft()
        self.assertEqual(self.client.get(f'/api/auctions/{a.pk}/').status_code,404)
        self.assertEqual(self.client.post('/api/auctions/mine/',self.values,content_type='application/json').status_code,401)
        self.client.force_login(self.other)
        self.assertEqual(self.client.get(f'/api/auctions/{a.pk}/').status_code,404)
        self.assertEqual(self.client.get('/api/auctions/cancellation-requests/').status_code,403)
        self.client.force_login(self.seller)
        self.assertEqual(self.client.get(f'/api/auctions/{a.pk}/').status_code,200)
    def test_csrf_required_for_mutation(self):
        c=Client(enforce_csrf_checks=True);c.force_login(self.seller)
        self.assertEqual(c.post('/api/auctions/mine/',self.values,content_type='application/json').status_code,403)
    def test_invalid_reason_does_not_create_record(self):
        a=self.active()
        for reason in ['', ' ', 'x'*2001]:
            with self.assertRaises(ValidationError):services.request_cancellation(self.seller,a.pk,{'reason':reason})
        self.assertEqual(AuctionCancellationRequest.objects.count(),0)
    def test_payment_seed_still_works(self):
        from django.core.management import call_command
        from django.test import override_settings
        with override_settings(DEBUG=True):call_command('seed_payments',self.other.username)
        self.assertEqual(services.get_unpaid_won_auctions(self.other).count(),3)


    def test_stripe_minimum_applies_to_starting_price_and_legacy_publication(self):
        with self.assertRaisesMessage(ValidationError, 'EUR 0.50'):
            services.save_draft(self.seller, {**self.values, 'starting_price': '0.49'})
        draft = services.save_draft(self.seller, {
            **self.values, 'starting_price': '0.50', 'minimum_bid_increment': '0.01',
        })
        Auction.objects.filter(pk=draft.pk).update(starting_price='0.49')
        with self.assertRaisesMessage(ValidationError, 'EUR 0.50'):
            services.publish(self.seller, draft.pk)
        Auction.objects.filter(pk=draft.pk).update(starting_price='0.50')
        self.assertEqual(services.publish(self.seller, draft.pk).status, 'active')
