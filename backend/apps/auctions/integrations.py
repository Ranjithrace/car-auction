"""Read-only integration contract. Never infer real bids from frontend mock data.

AUCTION_BID_READER: dotted callable accepting auction, returning accepted bids as
[{bidder_id: int, amount: Decimal, placed_at: datetime, id: int}].
The bidding writer MUST acquire the same Auction write lock (see services.locked)
before validation/insertion. It must reject bids after cancellation or end_at.
"""
from django.apps import apps
from django.conf import settings
from django.utils.module_loading import import_string
from rest_framework.exceptions import APIException


class IntegrationUnavailable(APIException):
    status_code = 503
    default_detail = 'Bidding integration is not configured. Please try again after integration.'


def accepted_bids(auction):
    reader = getattr(settings, 'AUCTION_BID_READER', '')
    if reader:
        bids = list(import_string(reader)(auction))
        return sorted(bids, key=lambda b: (-b['amount'], b['placed_at'], b['id']))
    # This starter has no Bid model and cannot store bids. Fail closed as soon as
    # any Bid model is introduced, until the team explicitly configures its reader.
    if any(model.__name__ == 'Bid' for model in apps.get_models()):
        raise IntegrationUnavailable()
    return []


def validate_vehicle(vehicle):
    """Vehicle subsystem supplies its verification/eligibility policy here."""
    validator = getattr(settings, 'AUCTION_VEHICLE_VALIDATOR', '')
    if validator:
        import_string(validator)(vehicle)
    elif vehicle.verification_status != 'verified':
        from rest_framework.exceptions import ValidationError
        raise ValidationError('The vehicle must be verified before publication.')
