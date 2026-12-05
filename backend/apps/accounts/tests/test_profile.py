from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import OperationalError
from django.test import Client, TestCase

from apps.accounts.models import AccountProfile

PROFILE = "/api/accounts/profile/"
ACCOUNTS = "/api/accounts/"
User = get_user_model()


class ProfileTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            "buyer@example.com", email="buyer@example.com", first_name="Buyer",
            password="account-password",
        )
        cls.staff = User.objects.create_user(
            "staff@example.com", email="staff@example.com", first_name="Staff", is_staff=True,
        )

    def save(self, data, client=None, **headers):
        return (client or self.client).put(PROFILE, data, content_type="application/json", **headers)

    def test_guest_and_method_restrictions(self):
        self.assertEqual(self.client.get(PROFILE).status_code, 401)
        self.assertEqual(self.save({}).status_code, 401)
        self.client.force_login(self.user)
        self.assertEqual(self.client.post(PROFILE).status_code, 405)

    def test_view_legacy_profile_and_staff_profile_without_writes(self):
        for account, role in [(self.user, "user"), (self.staff, "admin")]:
            with self.subTest(role=role):
                self.client.force_login(account)
                response = self.client.get(PROFILE, {"id": self.user.pk})
                self.assertEqual(response.status_code, 200)
                data = response.json()
                self.assertEqual(data["user"], {
                    "id": account.pk, "name": account.first_name, "email": account.email, "role": role,
                })
                self.assertEqual(data["profile"]["phone"], "")
                self.assertEqual(data["profile"]["status"], "active")
                self.assertIsNone(data["profile"]["updated_at"])
                self.assertTrue(data["profile"]["created_at"])
                self.assertEqual(set(data["profile"]), {"phone", "status", "created_at", "updated_at"})
                self.assertIn("no-store", response.headers["Cache-Control"])
        self.assertFalse(AccountProfile.objects.exists())

    def test_update_persists_identity_and_supports_sign_in_with_new_email(self):
        self.client.force_login(self.user)
        response = self.save({
            "name": " Updated Buyer ", "email": " Updated@Example.com ", "phone": " +370 (600) 12345 ",
        })
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["user"], {
            "id": self.user.pk, "name": "Updated Buyer", "email": "updated@example.com", "role": "user",
        })
        self.assertEqual(data["profile"]["phone"], "+370 (600) 12345")
        self.assertTrue(data["profile"]["updated_at"])
        self.assertEqual(self.client.get(PROFILE).json(), data)
        self.assertEqual(self.client.get(ACCOUNTS + "session/").json(), {"user": data["user"]})
        updated = User.objects.get(pk=self.user.pk)
        self.assertEqual(updated.username, updated.email)
        self.assertEqual(updated.password, self.user.password)
        self.staff.refresh_from_db()
        self.assertEqual(self.staff.email, "staff@example.com")
        self.client.post(ACCOUNTS + "logout/")
        for email, expected in [(self.user.email, 401), (updated.email, 200)]:
            response = self.client.post(ACCOUNTS + "login/", {
                "email": email, "password": "account-password",
            }, content_type="application/json")
            self.assertEqual(response.status_code, expected)

    def test_staff_can_edit_own_profile_and_clear_phone(self):
        AccountProfile.objects.create(user=self.staff, phone="123456")
        self.client.force_login(self.staff)
        response = self.save({"name": "Updated Staff", "email": self.staff.email, "phone": ""})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["role"], "admin")
        self.assertEqual(AccountProfile.objects.get(user=self.staff).phone, "")
        self.staff.refresh_from_db()
        self.assertTrue(self.staff.is_staff)

    def test_validation_and_unexpected_fields_prevent_partial_saves(self):
        self.client.force_login(self.user)
        valid = {"name": "New name", "email": "new@example.com", "phone": ""}
        bad_inputs = [
            {"email": "not-email"}, {"email": "STAFF@example.com"},
            {"name": " "}, {"name": "\ud800"}, {"name": "a" * 151}, {"phone": "text"}, {"phone": 123},
            {"status": "active"}, {"role": "admin"}, {"is_staff": True},
            {"owner": self.staff.pk}, {"password": "injected"},
        ]
        for changes in bad_inputs:
            with self.subTest(changes=changes):
                self.assertEqual(self.save({**valid, **changes}).status_code, 400)
        for malformed in ("{", "[]"):
            self.assertEqual(self.save(malformed).status_code, 400)
        current = User.objects.get(pk=self.user.pk)
        self.assertEqual(current.username, self.user.username)
        self.assertEqual(current.email, self.user.email)
        self.assertEqual(current.first_name, self.user.first_name)
        self.assertFalse(AccountProfile.objects.exists())

    def test_profile_save_requires_csrf(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        payload = {"name": "Updated", "email": self.user.email, "phone": ""}
        self.assertEqual(self.save(payload, client).status_code, 403)
        client.get(ACCOUNTS + "session/")
        response = self.save(payload, client, HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
        self.assertEqual(response.status_code, 200)


    def test_profile_storage_error_rolls_back_user_update(self):
        self.client.force_login(self.user)
        with patch("apps.accounts.services.AccountProfile.objects.update_or_create",
                   side_effect=OperationalError("fixture storage failure")):
            response = self.save({"name": "Changed", "email": "changed@example.com", "phone": ""})
        self.assertEqual(response.status_code, 503)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, "Buyer")
        self.assertEqual(self.user.username, "buyer@example.com")
        self.assertEqual(self.user.email, "buyer@example.com")
        self.assertFalse(AccountProfile.objects.exists())
