import json
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

from django.contrib.auth import get_user_model
from django.db import connections
from django.test import RequestFactory, TransactionTestCase
from django.utils import timezone

from apps.auctions.models import Auction
from apps.bidding import views as bidding_views
from apps.bidding.models import Bid
from apps.vehicles.models import Vehicle
from apps.viewings import views as viewing_views
from apps.viewings.models import VehicleViewingRequest

User = get_user_model()


class ParticipationRaceTests(TransactionTestCase):
    def setUp(self):
        self.seller = User.objects.create_user(username="seller")
        self.buyer = User.objects.create_user(username="buyer")
        self.other = User.objects.create_user(username="other")
        self.vehicle = Vehicle.objects.create(
            owner=self.seller, make="Honda", model="Civic", year=2019, verification_status="verified",
        )
        self.now = timezone.now()
        self.slot = self.now + timedelta(hours=1)
        self.auction = self.auction_record()

    def auction_record(self):
        return Auction.objects.create(
            vehicle=self.vehicle, status="active", published_at=self.now, starting_price="100",
            start_at=self.now - timedelta(hours=1), end_at=self.now + timedelta(hours=3),
        )

    def call(self, view, user, pk, data):
        # Authentication and CSRF are exercised separately via Django's client.
        request = RequestFactory().post("/", data, content_type="application/json")
        request.user = user
        request._dont_enforce_csrf_checks = True
        response = view(request, pk)
        return response.status_code, json.loads(response.content)

    def race(self, *calls):
        barrier = Barrier(len(calls))

        def worker(args):
            try:
                connections["default"].ensure_connection()
                barrier.wait(timeout=10)
                return self.call(*args)
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=len(calls)) as pool:
            return [future.result(timeout=15) for future in [pool.submit(worker, call) for call in calls]]

    def test_two_equal_bids_can_only_record_one(self):
        calls = [(bidding_views.bid, user, self.auction.pk, {"amount": "100.00"}) for user in [self.buyer, self.other]]
        results = self.race(*calls)
        self.assertEqual(sum(status == 201 for status, _ in results), 1)
        self.assertEqual(Bid.objects.count(), 1)
        for call, (status, _) in zip(calls, results):
            if status != 201:
                self.assertIn(status, (400, 409))
                retry, data = self.call(*call)
                self.assertEqual(retry, 400)
                self.assertIn("101.00", data["detail"])

    def test_simultaneous_acceptances_on_same_vehicle_only_confirm_one(self):
        second_auction = self.auction_record()
        pending = [
            VehicleViewingRequest.objects.create(
                buyer=buyer, auction=auction, requested_viewing_at=self.slot,
            ) for buyer, auction in [(self.buyer, self.auction), (self.other, second_auction)]
        ]
        calls = [(viewing_views.response, self.seller, viewing.pk, {"action": "accept"}) for viewing in pending]
        results = self.race(*calls)
        self.assertEqual(sorted(status for status, _ in results), [200, 409])
        self.assertEqual(VehicleViewingRequest.objects.filter(status="accepted").count(), 1)
        for call, (status, _) in zip(calls, results):
            if status == 409:
                retry, data = self.call(*call)
                self.assertEqual(retry, 409)
                self.assertIn("overlaps", data["detail"])
        self.assertEqual(VehicleViewingRequest.objects.filter(status="pending", responded_at__isnull=True).count(), 1)

    def test_simultaneous_same_buyer_requests_across_auctions_create_one(self):
        second_auction = self.auction_record()
        calls = [(viewing_views.create, self.buyer, auction.pk, {"requested_viewing_at": self.slot.isoformat()})
                 for auction in (self.auction, second_auction)]
        results = self.race(*calls)
        self.assertEqual(sorted(status for status, _ in results), [201, 409])
        self.assertEqual(VehicleViewingRequest.objects.filter(status="pending").count(), 1)
        for call, (status, _) in zip(calls, results):
            if status == 409:
                retry, data = self.call(*call)
                self.assertEqual(retry, 409)
                self.assertIn("already", data["detail"])
