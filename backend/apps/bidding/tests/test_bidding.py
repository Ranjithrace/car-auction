from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import Client, TestCase
from django.utils import timezone
from rest_framework.exceptions import NotFound

from apps.auctions import services as auction_services
from apps.auctions.integrations import accepted_bids
from apps.auctions.models import Auction
from apps.bidding.models import Bid, WatchlistEntry
from apps.vehicles.models import Vehicle

User = get_user_model()


class BiddingTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.seller = User.objects.create_user(username="seller")
        cls.buyer = User.objects.create_user(username="buyer")
        cls.other = User.objects.create_user(username="other")
        cls.admin = User.objects.create_user(username="admin", is_staff=True)
        cls.vehicle = Vehicle.objects.create(
            owner=cls.seller, make="Mazda", model="MX-5", year=2020, verification_status="verified",
        )
        now = timezone.now()
        cls.auction = Auction.objects.create(
            vehicle=cls.vehicle, status="active", published_at=now,
            start_at=now - timedelta(hours=2), end_at=now + timedelta(hours=4),
            starting_price="100.00", minimum_bid_increment="5.00",
        )

    def setUp(self):
        self.client.force_login(self.buyer)
        self.watch_url = f"/api/bids/watchlist/{self.auction.pk}/"
        self.bid_url = f"/api/bids/auctions/{self.auction.pk}/"

    def place(self, amount):
        return self.client.post(self.bid_url, {"amount": amount}, content_type="application/json")

    def test_watchlist_starts_empty_and_persists(self):
        self.assertEqual(self.client.get("/api/bids/watchlist/").json(), {"entries": []})
        saved = self.client.post(self.watch_url)
        self.assertEqual(saved.status_code, 201)
        self.client.logout()
        self.client.force_login(self.buyer)
        [entry] = self.client.get("/api/bids/watchlist/").json()["entries"]
        self.assertEqual(entry["auction"]["id"], self.auction.pk)
        self.assertIn("Mazda", entry["auction"]["title"])
        self.assertTrue(self.client.get(self.watch_url).json()["saved"])

    def test_duplicate_watch_is_prevented_by_service_and_database(self):
        self.assertEqual(self.client.post(self.watch_url).status_code, 201)
        self.assertEqual(self.client.post(self.watch_url).status_code, 409)
        with self.assertRaises(IntegrityError), transaction.atomic():
            WatchlistEntry.objects.create(user=self.buyer, auction=self.auction)
        self.assertEqual(WatchlistEntry.objects.count(), 1)

    def test_watchlist_ownership_and_removal_keep_auction(self):
        self.client.post(self.watch_url)
        self.client.force_login(self.other)
        self.assertEqual(self.client.get("/api/bids/watchlist/").json(), {"entries": []})
        self.assertFalse(self.client.get(self.watch_url).json()["saved"])
        self.assertEqual(self.client.delete(self.watch_url).status_code, 404)
        self.client.post(self.watch_url)
        self.client.force_login(self.buyer)
        self.assertEqual(self.client.delete(self.watch_url).status_code, 200)
        self.assertEqual(self.client.delete(self.watch_url).status_code, 404)
        self.assertEqual(list(WatchlistEntry.objects.values_list("user_id", flat=True)), [self.other.pk])
        self.assertTrue(Auction.objects.filter(pk=self.auction.pk, vehicle=self.vehicle).exists())

    def test_watchlist_eligibility_and_retention(self):
        self.assertEqual(self.client.post("/api/bids/watchlist/999999/").status_code, 404)
        for status, expected in [("draft", 404), ("cancelled", 400), ("completed", 400), ("scheduled", 201)]:
            with self.subTest(status=status):
                Auction.objects.filter(pk=self.auction.pk).update(status=status)
                self.assertEqual(self.client.post(self.watch_url).status_code, expected)
        for status in ("completed", "cancelled"):
            Auction.objects.filter(pk=self.auction.pk).update(status=status)
            [entry] = self.client.get("/api/bids/watchlist/").json()["entries"]
            self.assertEqual(entry["auction"]["status"], status)
            self.assertEqual(entry["auction"]["id"], self.auction.pk)
        self.assertEqual(self.client.delete(self.watch_url).status_code, 200)

    def test_unpublished_and_expired_watch_additions_are_rejected(self):
        Auction.objects.filter(pk=self.auction.pk).update(published_at=None)
        self.assertEqual(self.client.post(self.watch_url).status_code, 400)
        Auction.objects.filter(pk=self.auction.pk).update(
            published_at=timezone.now(), end_at=timezone.now() - timedelta(minutes=5),
        )
        self.assertEqual(self.client.post(self.watch_url).status_code, 400)
        self.assertFalse(WatchlistEntry.objects.exists())

    def test_first_and_subsequent_bids_and_latest_minimum(self):
        self.assertEqual(self.place("99.99").status_code, 400)
        response = self.place("100.00")
        self.assertEqual(response.status_code, 201)
        first = Bid.objects.get(pk=response.json()["id"])
        self.assertTrue(timezone.is_aware(first.placed_at))
        self.client.force_login(self.other)
        self.assertEqual(self.place("105.00").status_code, 201)
        self.client.force_login(self.buyer)
        stale_amount = self.place("109.99")
        self.assertEqual(stale_amount.status_code, 400)
        self.assertIn("110.00", stale_amount.json()["detail"])
        self.assertEqual(self.place("110.00").status_code, 201)
        bids = accepted_bids(self.auction)
        self.assertEqual([bid["amount"] for bid in bids], [Decimal("110.00"), Decimal("105.00"), Decimal("100.00")])
        self.assertEqual(set(bids[0]), {"bidder_id", "amount", "placed_at", "id"})

    def test_invalid_amounts_and_client_controlled_fields(self):
        for amount in ("abc", "", "NaN", "Infinity", "-1", "0", "100.001", "100.000", "10000000000",
                       "1e1000000000", True, None, [], {}, "9" * 1001):
            with self.subTest(amount=str(amount)[:30]):
                self.assertEqual(self.place(amount).status_code, 400)
        raw_number = self.client.post(self.bid_url, '{"amount":100.00000000000000001}', content_type="application/json")
        self.assertEqual(raw_number.status_code, 400)
        injected = self.client.post(self.bid_url, {"amount": "100", "bidder_id": self.other.pk}, content_type="application/json")
        self.assertEqual(injected.status_code, 400)
        self.assertFalse(Bid.objects.exists())
        self.assertEqual(self.place(100.25).status_code, 201)
        self.assertEqual(Bid.objects.get().amount, Decimal("100.25"))

    def test_own_vehicle_and_unavailable_auctions(self):
        self.client.force_login(self.seller)
        self.assertEqual(self.place("100").status_code, 400)
        self.client.force_login(self.buyer)
        future = timezone.now() + timedelta(minutes=5)
        for status, expected in [("draft", 404), ("scheduled", 400), ("completed", 400), ("cancelled", 400)]:
            Auction.objects.filter(pk=self.auction.pk).update(status=status, start_at=future)
            self.assertEqual(self.place("100").status_code, expected)
        now = timezone.now()
        Auction.objects.filter(pk=self.auction.pk).update(status="active", start_at=now + timedelta(minutes=5))
        self.assertEqual(self.place("100").status_code, 400)
        Auction.objects.filter(pk=self.auction.pk).update(
            start_at=now - timedelta(hours=2), end_at=now - timedelta(minutes=5),
        )
        self.assertEqual(self.place("100").status_code, 400)
        self.assertFalse(Bid.objects.exists())

    def test_history_is_private_and_retains_cancelled_bids(self):
        self.assertEqual(self.client.get("/api/bids/history/").json(), {"bids": []})
        self.place("100")
        self.client.force_login(self.other)
        self.assertEqual(self.client.get("/api/bids/history/").json(), {"bids": []})
        self.place("125")
        self.client.force_login(self.buyer)
        [bid] = self.client.get("/api/bids/history/").json()["bids"]
        self.assertEqual((bid["amount"], bid["auction"]["id"], bid["auction"]["status"]), ("100.00", self.auction.pk, "active"))
        Auction.objects.filter(pk=self.auction.pk).update(status="cancelled")
        [bid] = self.client.get("/api/bids/history/").json()["bids"]
        self.assertEqual((bid["outcome"], bid["auction"]["status"]), ("cancelled", "cancelled"))

    def test_real_bids_determine_winner_and_payment_eligibility(self):
        self.place("100")
        self.client.force_login(self.other)
        self.place("110")
        Auction.objects.filter(pk=self.auction.pk).update(end_at=timezone.now() - timedelta(minutes=1))
        auction_services.sync_due()
        self.auction.refresh_from_db()
        self.assertEqual((self.auction.status, self.auction.winner_id, self.auction.final_price),
                         ("completed", self.other.pk, Decimal("110.00")))
        self.assertEqual(self.client.get("/api/payments/auctions/").json(),
                         [{"id": self.auction.pk, "title": self.auction.title, "amount": "110.00"}])
        [won_bid] = self.client.get("/api/bids/history/").json()["bids"]
        self.assertEqual(won_bid["outcome"], "won")
        self.client.force_login(self.buyer)
        self.assertEqual(self.client.get("/api/payments/auctions/").json(), [])
        with self.assertRaises(NotFound):
            auction_services.get_payable_auction(self.buyer, self.auction.pk)

    def test_real_bid_cancellation_requires_review_and_is_not_payable(self):
        self.place("100")
        request = auction_services.request_cancellation(self.seller, self.auction.pk, {"reason": "Vehicle withdrawn"})
        self.auction.refresh_from_db()
        self.assertEqual((request.status, self.auction.status), ("pending", "active"))
        auction_services.review_cancellation(
            self.admin, request.pk, {"decision": "approved", "decision_reason": "Seller cannot complete sale"},
        )
        self.auction.refresh_from_db()
        self.assertEqual(self.auction.status, "cancelled")
        self.assertIsNone(self.auction.winner_id)
        self.assertEqual(self.client.get("/api/payments/auctions/").json(), [])
        self.assertEqual(self.place("125").status_code, 400)
        self.assertEqual(Bid.objects.count(), 1)

    def test_no_bid_cancellation_is_automatic(self):
        request = auction_services.request_cancellation(self.seller, self.auction.pk, {"reason": "Vehicle withdrawn"})
        self.auction.refresh_from_db()
        self.assertEqual((request.status, self.auction.status), ("approved", "cancelled"))

    def test_regular_account_and_csrf_required(self):
        self.client.logout()
        self.assertEqual(self.place("100").status_code, 401)
        self.assertEqual(self.client.get("/api/bids/watchlist/").status_code, 401)
        self.client.force_login(self.admin)
        self.assertEqual(self.place("100").status_code, 403)
        self.assertEqual(self.client.get("/api/bids/history/").status_code, 403)
        self.assertEqual(self.client.post(self.watch_url).status_code, 403)
        csrf_client = Client(enforce_csrf_checks=True)
        csrf_client.force_login(self.buyer)
        self.assertEqual(csrf_client.post(self.watch_url).status_code, 403)
        self.assertEqual(csrf_client.post(self.bid_url, {"amount": "100"}, content_type="application/json").status_code, 403)


    def test_bidding_starts_and_payment_eligibility_refreshes_without_worker(self):
        Auction.objects.filter(pk=self.auction.pk).update(status="scheduled", start_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.place("100").status_code, 201)
        self.auction.refresh_from_db()
        self.assertEqual(self.auction.status, "active")
        Auction.objects.filter(pk=self.auction.pk).update(end_at=timezone.now() - timedelta(seconds=1))
        [payable] = self.client.get("/api/payments/auctions/").json()
        self.assertEqual(payable["amount"], "100.00")
        self.auction.refresh_from_db()
        self.assertEqual(self.auction.status, "completed")
        self.assertEqual(self.place("105").status_code, 400)

    def test_legacy_low_starting_price_cannot_produce_a_new_subminimum_bid(self):
        Auction.objects.filter(pk=self.auction.pk).update(starting_price="0.01", minimum_bid_increment="0.01")
        result = self.place("0.49")
        self.assertEqual(result.status_code, 400)
        self.assertIn("0.50", result.json()["detail"])
        self.assertEqual(self.place("0.50").status_code, 201)
