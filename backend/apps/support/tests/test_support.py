import hmac

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from apps.support.models import SupportRequest

REQUESTS = "/api/support/requests/"
WIDGET = "/api/support/chat-widget/"
CONTEXT = "/api/support/chat-context/"
User = get_user_model()


class SupportTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            "buyer@example.com", email="buyer@example.com", first_name="Buyer"
        )
        cls.other = User.objects.create_user("other@example.com")
        cls.staff = User.objects.create_user("staff@example.com", is_staff=True)
        cls.foreign = SupportRequest.objects.create(owner=cls.other, subject="Private", description="Other")
        cls.valid = {"subject": "Receipt", "description": "Where can I see my receipt?"}

    def post(self, url, data, client=None, **headers):
        return (client or self.client).post(url, data, content_type="application/json", **headers)

    def detail_url(self, ticket):
        return f"{REQUESTS}{ticket.pk}/"

    def test_guest_and_staff_are_denied_for_every_support_operation(self):
        detail = self.detail_url(self.foreign)
        get_urls = [REQUESTS, detail, WIDGET, CONTEXT]
        for account, status in [(None, 401), (self.staff, 403)]:
            if account:
                self.client.force_login(account)
            for url in get_urls:
                self.assertEqual(self.client.get(url).status_code, status)
            self.assertEqual(self.post(REQUESTS, self.valid).status_code, status)
            self.assertEqual(self.post(detail + "cancel/", {"confirmed": True}).status_code, status)
        self.assertEqual(SupportRequest.objects.count(), 1)

    def test_create_trims_input_and_sets_server_fields(self):
        self.client.force_login(self.user)
        response = self.post(REQUESTS, {"subject": "  Receipt ", "description": " A message.\nSecond line. "})
        self.assertEqual(response.status_code, 201)
        record = SupportRequest.objects.get(pk=response.json()["id"])
        self.assertEqual(record.owner, self.user)
        self.assertEqual(record.subject, "Receipt")
        self.assertEqual(record.description, "A message.\nSecond line.")
        self.assertEqual(record.status, SupportRequest.Status.OPEN)
        self.assertIsNone(record.cancelled_at)
        self.assertTrue(timezone.is_aware(record.created_at))
        self.assertGreaterEqual(record.updated_at, record.created_at)
        self.assertEqual(self.client.get(self.detail_url(record)).json(), response.json())

    def test_bad_request_fields_and_injection_do_not_write(self):
        self.client.force_login(self.user)
        invalid = [
            {"subject": " "}, {"description": "\ud800"}, {"description": "\t"}, {"subject": "s" * 201},
            {"description": "d" * 5001}, {"subject": 123}, {"created_at": "yesterday"},
            {"owner": self.other.pk}, {"status": "resolved"}, {"id": 99},
            {"updated_at": "yesterday"}, {"cancelled_at": "yesterday"},
        ]
        for changes in invalid:
            with self.subTest(changes=list(changes)):
                self.assertEqual(self.post(REQUESTS, {**self.valid, **changes}).status_code, 400)
        for payload in ("{", "[]", "{}"):
            self.assertEqual(self.post(REQUESTS, payload).status_code, 400)
        self.assertFalse(SupportRequest.objects.filter(owner=self.user).exists())

    def test_list_and_detail_are_read_only_scoped_and_ordered(self):
        self.client.force_login(self.user)
        self.assertEqual(self.client.get(REQUESTS).json(), {"requests": []})
        first = SupportRequest.objects.create(owner=self.user, **self.valid)
        second = SupportRequest.objects.create(owner=self.user, status=SupportRequest.Status.RESOLVED, **self.valid)
        listing = self.client.get(REQUESTS).json()["requests"]
        self.assertEqual([row["id"] for row in listing], [second.pk, first.pk])
        self.assertEqual([row["status"] for row in listing], ["resolved", "open"])
        self.assertNotIn("description", listing[0])
        self.assertEqual(self.client.get(self.detail_url(first)).json()["description"], first.description)
        inaccessible = self.client.get(self.detail_url(self.foreign))
        missing = self.client.get(f"{REQUESTS}99999/")
        self.assertEqual(inaccessible.status_code, 404)
        self.assertEqual(inaccessible.json(), missing.json())
        self.assertEqual(missing.status_code, 404)
        self.assertEqual(self.client.get(self.detail_url(second)).status_code, 200)
        second.refresh_from_db()
        self.assertEqual(second.status, SupportRequest.Status.RESOLVED)

    def test_cancel_requires_true_and_keeps_original_request_and_timestamps(self):
        self.client.force_login(self.user)
        ticket = SupportRequest.objects.create(owner=self.user, **self.valid)
        detail = self.detail_url(ticket)
        cancel = detail + "cancel/"
        self.assertEqual(self.client.get(cancel).status_code, 405)
        for payload in ({}, {"confirmed": False}, {"confirmed": 1}, {"confirmed": "true"}, {"confirmed": True, "status": "resolved"}):
            self.assertEqual(self.post(cancel, payload).status_code, 400)
        ticket.refresh_from_db()
        self.assertEqual(ticket.status, SupportRequest.Status.OPEN)
        self.assertIsNone(ticket.cancelled_at)
        created = ticket.created_at
        cancelled = self.post(cancel, {"confirmed": True})
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(self.post(cancel, {"confirmed": True}).status_code, 409)
        self.assertEqual(self.client.get(detail).json(), cancelled.json())
        self.assertEqual(self.client.get(REQUESTS).json()["requests"][0]["status"], "cancelled")
        ticket.refresh_from_db()
        self.assertEqual(ticket.created_at, created)
        self.assertEqual(ticket.subject, self.valid["subject"])
        self.assertEqual(ticket.description, self.valid["description"])
        self.assertEqual(ticket.status, SupportRequest.Status.CANCELLED)
        self.assertEqual(ticket.cancelled_at, ticket.updated_at)
        self.assertGreaterEqual(ticket.cancelled_at, created)

    def test_foreign_missing_and_resolved_cancellation(self):
        self.client.force_login(self.user)
        resolved = SupportRequest.objects.create(owner=self.user, status=SupportRequest.Status.RESOLVED, **self.valid)
        self.assertEqual(self.post(self.detail_url(resolved) + "cancel/", {"confirmed": True}).status_code, 409)
        self.assertEqual(self.post(self.detail_url(self.foreign) + "cancel/", {"confirmed": True}).status_code, 404)
        self.assertEqual(self.post(f"{REQUESTS}99999/cancel/", {"confirmed": True}).status_code, 404)
        self.foreign.refresh_from_db()
        self.assertEqual(self.foreign.status, SupportRequest.Status.OPEN)

    def test_mutations_require_csrf_and_detail_disallows_post(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        ticket = SupportRequest.objects.create(owner=self.user, **self.valid)
        detail = self.detail_url(ticket)
        self.assertEqual(self.post(REQUESTS, self.valid, client).status_code, 403)
        self.assertEqual(self.post(detail + "cancel/", {"confirmed": True}, client).status_code, 403)
        client.get("/api/accounts/session/")
        headers = {"HTTP_X_CSRFTOKEN": client.cookies["csrftoken"].value}
        self.assertEqual(self.post(detail, self.valid, client, **headers).status_code, 405)
        self.assertEqual(self.post(REQUESTS, self.valid, client, **headers).status_code, 201)
        self.assertEqual(self.post(detail + "cancel/", {"confirmed": True}, client, **headers).status_code, 200)

    @override_settings(TAWK_PROPERTY_ID="testproperty", TAWK_WIDGET_ID="testwidget", TAWK_API_KEY="test-key")
    def test_chat_context_is_signed_uncached_and_limited_to_session_user(self):
        self.client.force_login(self.user)
        config = self.client.get(WIDGET)
        self.assertEqual(config.json(), {
            "widget": {"propertyId": "testproperty", "widgetId": "testwidget"}, "accountId": self.user.pk,
        })
        response = self.client.get(CONTEXT)
        expected_hash = hmac.new(b"test-key", str(self.user.pk).encode(), "sha256").hexdigest()
        self.assertEqual(response.json(), {
            "userId": str(self.user.pk), "hash": expected_hash, "name": "Buyer",
        })
        for result in (config, response):
            self.assertEqual(result.status_code, 200)
            self.assertIn("no-store", result.headers["Cache-Control"])
            self.assertNotContains(result, "test-key")
        self.assertEqual(self.client.get(CONTEXT, {"userId": self.other.pk}).status_code, 400)
        self.assertEqual(self.client.post(CONTEXT).status_code, 405)
        self.client.force_login(self.other)
        other_context = self.client.get(CONTEXT).json()
        self.assertEqual(other_context["userId"], str(self.other.pk))
        self.assertNotEqual(other_context["hash"], expected_hash)

    def test_chat_rejects_missing_or_invalid_configuration(self):
        self.client.force_login(self.user)
        for key, widget_id in (("", "testwidget"), ("test-key", "../widget")):
            with self.settings(TAWK_PROPERTY_ID="testproperty", TAWK_WIDGET_ID=widget_id, TAWK_API_KEY=key):
                for url in (WIDGET, CONTEXT):
                    response = self.client.get(url)
                    self.assertEqual(response.status_code, 503)
                    self.assertIn("no-store", response.headers["Cache-Control"])


    @override_settings(TAWK_PROPERTY_ID="testproperty", TAWK_WIDGET_ID="testwidget", TAWK_API_KEY="test-key")
    def test_chat_rechecks_current_session_after_expiry(self):
        self.client.force_login(self.user)
        self.assertEqual(self.client.get(WIDGET).status_code, 200)
        self.assertEqual(self.client.get(CONTEXT).status_code, 200)

        session = self.client.session
        session.set_expiry(-1)
        session.save()
        for url in (WIDGET, CONTEXT):
            response = self.client.get(url)
            self.assertEqual(response.status_code, 401)
            self.assertIn("no-store", response.headers["Cache-Control"])
            self.assertNotIn("hash", response.json())
