import hmac
import re

from django.conf import settings


def widget_config():
    property_id = settings.TAWK_PROPERTY_ID
    widget_id = settings.TAWK_WIDGET_ID
    if not settings.TAWK_API_KEY.strip() or not all(
        re.fullmatch(r"[a-zA-Z0-9]{1,64}", value) for value in (property_id, widget_id)
    ):
        return None
    return {"propertyId": property_id, "widgetId": widget_id}


def visitor_context(user):
    user_id = str(user.pk)
    signature = hmac.new(
        settings.TAWK_API_KEY.encode("utf-8"), user_id.encode("utf-8"), "sha256"
    ).hexdigest()
    visitor = {"userId": user_id, "hash": signature}
    if user.get_full_name():
        visitor["name"] = user.get_full_name()
    return visitor
