from django.core.exceptions import ValidationError

from .models import SupportRequest


def request_data(ticket, *, detail=False):
    data = {
        "id": ticket.pk,
        "subject": ticket.subject,
        "status": ticket.status,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
        "cancelled_at": ticket.cancelled_at,
    }
    if detail:
        data["description"] = ticket.description
    return data


def request_fields(data):
    if data.keys() != {"subject", "description"}:
        raise ValidationError("Submit only the subject and description.")

    fields = {}
    for field in ("subject", "description"):
        value = data[field].strip() if isinstance(data[field], str) else ""
        limit = SupportRequest._meta.get_field(field).max_length
        try:
            value.encode("utf-8")
        except UnicodeEncodeError:
            value = ""
        if not value or len(value) > limit or "\x00" in value:
            raise ValidationError(f"Enter a valid {field} of 1 to {limit} characters.")
        fields[field] = value
    return fields
