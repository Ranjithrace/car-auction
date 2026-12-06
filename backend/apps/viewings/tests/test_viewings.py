from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.utils import timezone

from apps.auctions.models import Auction
from apps.vehicles.models import Vehicle
from apps.viewings.models import VehicleViewingRequest

User = get_user_model()


class ViewingTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.seller = User.objects.create_user(username="seller")
        cls.buyer = User.objects.create_user(username="buyer")
        cls.other = User.objects.create_user(username="other")
        cls.admin = User.objects.create_user(username="admin", is_staff=True)
        cls.vehicle = Vehicle.objects.create(
            owner=cls.seller, make="Volvo", model="240", year=1990, verification_status="verified",
        )
        cls.now = timezone.now().replace(microsecond=0)
        cls.start = cls.now + timedelta(hours=5)
        cls.auction = Auction.objects.create(
            vehicle=cls.vehicle, status="scheduled", published_at=cls.now,
            start_at=cls.now + timedelta(hours=12), end_at=cls.now + timedelta(days=2),
            starting_price="100",
        )
        # Two auction records sharing one vehicle exercise vehicle identity
        # directly, independent of publication's one-live-auction guard.
        cls.second_auction = Auction.objects.create(
            vehicle=cls.vehicle, status="scheduled", published_at=cls.now,
            start_at=cls.auction.start_at, end_at=cls.auction.end_at, starting_price="110",
        )

    def setUp(self):
        self.client.force_login(self.buyer)

    def create(self, start=None, auction=None):
        auction = auction or self.auction
        return self.client.post(f"/api/viewings/auctions/{auction.pk}/", {
            "requested_viewing_at": self.start.isoformat() if start is None else start,
        }, content_type="application/json")

    def respond(self, viewing_id, action, **data):
        return self.client.post(f"/api/viewings/{viewing_id}/respond/", {
            "action": action, **data,
        }, content_type="application/json")

    def test_scheduled_request_before_start_is_saved_and_visible_to_seller(self):
        self.assertEqual(self.client.get("/api/viewings/mine/").json(), {"requests": []})
        response = self.create()
        self.assertEqual(response.status_code, 201)
        viewing = VehicleViewingRequest.objects.get(pk=response.json()["id"])
        self.assertEqual((viewing.buyer, viewing.auction, viewing.status), (self.buyer, self.auction, "pending"))
        self.assertEqual(viewing.requested_viewing_at, self.start)
        self.assertLess(viewing.requested_viewing_at, self.auction.start_at)
        self.assertTrue(timezone.is_aware(viewing.created_at))
        self.assertIsNone(viewing.responded_at)
        self.client.force_login(self.seller)
        [incoming] = self.client.get("/api/viewings/incoming/").json()["requests"]
        self.assertEqual((incoming["id"], incoming["status"], incoming["buyer_name"]), (viewing.pk, "pending", "buyer"))

    def test_unverified_vehicle_and_own_vehicle_are_ineligible(self):
        self.client.force_login(self.seller)
        self.assertEqual(self.create().status_code, 400)
        self.client.force_login(self.buyer)
        for status in ("pending", "rejected"):
            Vehicle.objects.filter(pk=self.vehicle.pk).update(verification_status=status)
            self.assertEqual(self.create().status_code, 400)
        self.assertFalse(VehicleViewingRequest.objects.exists())

    def test_auction_must_be_published_live_and_unexpired(self):
        for status, expected in [("draft", 404), ("completed", 400), ("cancelled", 400)]:
            Auction.objects.filter(pk=self.auction.pk).update(status=status)
            self.assertEqual(self.create().status_code, expected)
        Auction.objects.filter(pk=self.auction.pk).update(status="active", published_at=None)
        self.assertEqual(self.create().status_code, 400)
        Auction.objects.filter(pk=self.auction.pk).update(
            published_at=self.now, start_at=self.now - timedelta(hours=2), end_at=self.now - timedelta(hours=1),
        )
        self.assertEqual(self.create().status_code, 400)
        self.assertFalse(VehicleViewingRequest.objects.exists())

    def test_viewing_time_must_be_aware_future_and_start_before_auction_end(self):
        for value in ("", "tomorrow", self.start.replace(tzinfo=None).isoformat(),
                      self.now.isoformat(), self.auction.end_at.isoformat(),
                      "0001-01-01T00:00:00+01:00"):
            with self.subTest(value=value):
                self.assertEqual(self.create(value).status_code, 400)
        self.assertFalse(VehicleViewingRequest.objects.exists())
        self.assertEqual(self.create((self.auction.end_at - timedelta(minutes=10)).isoformat()).status_code, 201)

    def test_pending_and_accepted_duplicates_are_blocked_across_auctions(self):
        viewing_id = self.create().json()["id"]
        self.assertEqual(self.create().status_code, 409)
        self.assertEqual(self.create(auction=self.second_auction).status_code, 409)
        self.client.force_login(self.seller)
        self.assertEqual(self.respond(viewing_id, "accept").status_code, 200)
        self.client.force_login(self.buyer)
        adjacent = (self.start + timedelta(hours=1)).isoformat()
        self.assertEqual(self.create(adjacent, self.second_auction).status_code, 409)
        self.assertEqual(VehicleViewingRequest.objects.count(), 1)

    def test_pending_requests_share_slot_acceptance_rechecks_conflict_and_allows_adjacency(self):
        first = self.create().json()["id"]
        self.client.force_login(self.other)
        second = self.create(auction=self.second_auction)
        self.assertEqual(second.status_code, 201)
        self.client.force_login(self.seller)
        self.assertEqual(self.respond(first, "accept").status_code, 200)
        second_id = second.json()["id"]
        self.assertEqual(self.respond(second_id, "accept").status_code, 409)
        pending = VehicleViewingRequest.objects.get(pk=second_id)
        self.assertEqual((pending.status, pending.responded_at), ("pending", None))
        self.assertEqual(self.respond(second_id, "reject", rejection_reason="Slot is now booked").status_code, 200)
        self.client.force_login(self.other)
        self.assertEqual(self.create((self.start + timedelta(minutes=30)).isoformat(), self.second_auction).status_code, 409)
        adjacent = self.create((self.start + timedelta(hours=1)).isoformat(), self.second_auction)
        self.assertEqual(adjacent.status_code, 201)
        self.client.force_login(self.seller)
        self.assertEqual(self.respond(adjacent.json()["id"], "accept").status_code, 200)

    def test_acceptance_rechecks_current_time_auction_vehicle_and_buyer(self):
        viewing_id = self.create().json()["id"]
        self.client.force_login(self.seller)
        Auction.objects.filter(pk=self.auction.pk).update(status="cancelled")
        self.assertEqual(self.respond(viewing_id, "accept").status_code, 400)
        Auction.objects.filter(pk=self.auction.pk).update(status="scheduled")
        Vehicle.objects.filter(pk=self.vehicle.pk).update(verification_status="pending")
        self.assertEqual(self.respond(viewing_id, "accept").status_code, 400)
        Vehicle.objects.filter(pk=self.vehicle.pk).update(verification_status="verified")
        User.objects.filter(pk=self.buyer.pk).update(is_active=False)
        self.assertEqual(self.respond(viewing_id, "accept").status_code, 400)
        User.objects.filter(pk=self.buyer.pk).update(is_active=True)
        VehicleViewingRequest.objects.filter(pk=viewing_id).update(requested_viewing_at=self.now - timedelta(seconds=1))
        self.assertEqual(self.respond(viewing_id, "accept").status_code, 400)
        self.assertEqual(VehicleViewingRequest.objects.get(pk=viewing_id).status, "pending")

    def test_acceptance_rechecks_existing_buyer_appointment_on_another_auction(self):
        pending_id = self.create().json()["id"]
        VehicleViewingRequest.objects.create(
            buyer=self.buyer, auction=self.second_auction, status="accepted",
            requested_viewing_at=self.start + timedelta(hours=2), responded_at=timezone.now() + timedelta(seconds=1),
        )
        self.client.force_login(self.seller)
        self.assertEqual(self.respond(pending_id, "accept").status_code, 409)

    def test_seller_and_buyer_visibility_stale_response_and_request_privacy(self):
        viewing_id = self.create().json()["id"]
        self.assertEqual(self.respond(viewing_id, "accept").status_code, 404)
        self.client.force_login(self.other)
        self.assertEqual(self.client.get("/api/viewings/mine/").json()["requests"], [])
        self.assertEqual(self.client.get("/api/viewings/incoming/").json()["requests"], [])
        self.assertEqual(self.respond(viewing_id, "accept").status_code, 404)
        self.assertEqual(self.respond(999999, "accept").status_code, 404)
        self.client.force_login(self.seller)
        accepted = self.respond(viewing_id, "accept")
        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(self.respond(viewing_id, "reject", rejection_reason="Stale").status_code, 409)
        self.assertEqual(self.client.get("/api/viewings/mine/").json()["requests"], [])
        self.client.logout()
        self.client.force_login(self.buyer)
        mine = self.client.get("/api/viewings/mine/")
        [viewing] = mine.json()["requests"]
        self.assertEqual((viewing["id"], viewing["status"]), (viewing_id, "accepted"))
        self.assertEqual(viewing["responded_at"], accepted.json()["responded_at"])
        self.assertNotIn("buyer_name", viewing)
        self.assertIn("no-store", mine.headers["Cache-Control"])

    def test_normal_rejection_records_reason_even_if_auction_no_longer_eligible(self):
        viewing_id = self.create().json()["id"]
        self.client.force_login(self.seller)
        Auction.objects.filter(pk=self.auction.pk).update(status="cancelled")
        rejected = self.respond(viewing_id, "reject", rejection_reason="  Vehicle withdrawn  ")
        self.assertEqual(rejected.status_code, 200)
        viewing = VehicleViewingRequest.objects.get(pk=viewing_id)
        self.assertEqual((viewing.status, viewing.rejection_reason), ("rejected", "Vehicle withdrawn"))
        self.assertEqual(viewing.requested_viewing_at, self.start)
        self.assertIsNone(viewing.suggested_viewing_at)
        self.assertIsNotNone(viewing.responded_at)

    def test_invalid_responses_leave_request_unchanged(self):
        viewing_id = self.create().json()["id"]
        self.client.force_login(self.seller)
        for action, fields in [
            ("maybe", {}), ("accept", {"status": "accepted"}), ("reject", {"rejection_reason": " "}),
            ("reject", {"rejection_reason": "x" * 2001}), ("suggest", {"rejection_reason": "Busy"}),
            ("suggest", {"rejection_reason": "Busy", "suggested_viewing_at": self.auction.end_at.isoformat()}),
        ]:
            with self.subTest(action=action, fields=set(fields)):
                self.assertEqual(self.respond(viewing_id, action, **fields).status_code, 400)
        viewing = VehicleViewingRequest.objects.get(pk=viewing_id)
        self.assertEqual((viewing.status, viewing.responded_at, viewing.rejection_reason, viewing.suggested_viewing_at),
                         ("pending", None, "", None))
        self.assertEqual(viewing.requested_viewing_at, self.start)

    def test_suggestion_rechecks_conflicts_and_does_not_reserve_time(self):
        viewing_id = self.create().json()["id"]
        self.client.force_login(self.other)
        booked_id = self.create((self.start + timedelta(hours=2)).isoformat(), self.second_auction).json()["id"]
        self.client.force_login(self.seller)
        self.assertEqual(self.respond(booked_id, "accept").status_code, 200)
        blocked = self.respond(
            viewing_id, "suggest", rejection_reason="Busy",
            suggested_viewing_at=(self.start + timedelta(minutes=90)).isoformat(),
        )
        self.assertEqual(blocked.status_code, 409)
        self.assertEqual(VehicleViewingRequest.objects.get(pk=viewing_id).status, "pending")
        slot = self.start + timedelta(hours=1)
        result = self.respond(viewing_id, "suggest", rejection_reason="Busy", suggested_viewing_at=slot.isoformat())
        self.assertEqual(result.status_code, 200)
        self.client.force_login(self.buyer)
        [rejected] = self.client.get("/api/viewings/mine/").json()["requests"]
        self.assertEqual((rejected["status"], rejected["rejection_reason"]), ("rejected", "Busy"))
        viewing = VehicleViewingRequest.objects.get(pk=viewing_id)
        self.assertEqual((viewing.requested_viewing_at, viewing.suggested_viewing_at), (self.start, slot))
        self.assertEqual(self.create(slot.isoformat()).status_code, 201)
        self.assertEqual(VehicleViewingRequest.objects.filter(buyer=self.buyer).count(), 2)

    def test_role_csrf_and_client_controlled_fields(self):
        self.client.logout()
        self.assertEqual(self.create().status_code, 401)
        self.assertEqual(self.client.get("/api/viewings/incoming/").status_code, 401)
        self.client.force_login(self.admin)
        self.assertEqual(self.create().status_code, 403)
        self.assertEqual(self.client.get("/api/viewings/mine/").status_code, 403)
        self.assertEqual(self.respond(1, "accept").status_code, 403)
        self.client.force_login(self.buyer)
        injected = self.client.post(f"/api/viewings/auctions/{self.auction.pk}/", {
            "requested_viewing_at": self.start.isoformat(), "buyer_id": self.other.pk, "status": "accepted",
        }, content_type="application/json")
        self.assertEqual(injected.status_code, 400)
        csrf_client = Client(enforce_csrf_checks=True)
        csrf_client.force_login(self.buyer)
        self.assertEqual(csrf_client.post(f"/api/viewings/auctions/{self.auction.pk}/").status_code, 403)
        csrf_client.force_login(self.seller)
        self.assertEqual(csrf_client.post("/api/viewings/1/respond/").status_code, 403)


    def test_cancelled_auction_preserves_viewing_history_without_reserving_relisting(self):
        viewing_id = self.create().json()["id"]
        self.client.force_login(self.seller)
        self.assertEqual(self.respond(viewing_id, "accept").status_code, 200)
        self.assertEqual(self.client.post(f"/api/auctions/{self.auction.pk}/cancel/", {"reason": "Audit cancellation"},
                                          content_type="application/json").json()["status"], "approved")

        self.client.force_login(self.other)
        self.assertEqual(self.create(auction=self.second_auction).status_code, 201)
        self.client.force_login(self.buyer)
        [history] = self.client.get("/api/viewings/mine/").json()["requests"]
        self.assertEqual((history["status"], history["auction_cancelled"]), ("accepted", True))
        self.assertEqual(self.create(auction=self.second_auction).status_code, 201)
