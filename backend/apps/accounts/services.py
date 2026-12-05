import re

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.db.models import Q

from .models import AccountProfile

User = get_user_model()


def get_profile(user):
    return AccountProfile.objects.filter(user=user).first()


def profile_data(user, profile):
    return {
        "phone": profile.phone if profile else "",
        "status": "active" if user.is_active else "inactive",
        "created_at": user.date_joined,
        "updated_at": profile.updated_at if profile else None,
    }


def update_profile(user, data):
    if data.keys() != {"name", "email", "phone"} or not all(
        isinstance(value, str) for value in data.values()
    ):
        raise ValidationError("Submit only display name, email and phone as text.")

    name = data["name"].strip()
    email = data["email"].strip().lower()
    phone = data["phone"].strip()
    if not name or len(name) > 150 or any(ord(char) < 32 for char in name):
        raise ValidationError("Enter a display name of 1 to 150 characters.")
    if len(email) > 150:
        raise ValidationError("Email must be at most 150 characters.")
    if phone and (
        len(phone) > 32
        or not re.fullmatch(r"\+?[0-9(). -]+", phone)
        or not any(char.isdigit() for char in phone)
    ):
        raise ValidationError("Enter a phone number of up to 32 characters or leave it blank.")
    try:
        name.encode("utf-8")
        email.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise ValidationError("Enter a valid display name and email address.") from exc
    validate_email(email)

    with transaction.atomic():
        current = User.objects.select_for_update().get(pk=user.pk, is_active=True)
        if User.objects.exclude(pk=current.pk).filter(
            Q(username__iexact=email) | Q(email__iexact=email)
        ).exists():
            raise ValidationError("An account with this email already exists.")

        if name != (current.get_full_name() or current.get_username()):
            current.first_name = name
            current.last_name = ""
        elif not current.get_full_name() and current.username != email:
            current.first_name = name
        current.email = current.username = email
        current.save(update_fields=["first_name", "last_name", "email", "username"])
        profile, _ = AccountProfile.objects.update_or_create(user=current, defaults={"phone": phone})
    return current, profile
