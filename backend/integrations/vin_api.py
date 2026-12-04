"""NHTSA vPIC identity decoder; not history, ownership or roadworthiness evidence."""
import json
from http.client import HTTPException
from urllib.request import Request, build_opener, HTTPRedirectHandler

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

urlopen = build_opener(NoRedirect).open
from django.conf import settings
from rest_framework.exceptions import APIException
from apps.vehicles.serializers import normalized_vin


class VinUnavailable(APIException):
    status_code = 502
    default_detail = 'VIN provider unavailable or returned incomplete information. Try again later.'


def decode(vin):
    vin = normalized_vin(vin)
    if getattr(settings, 'VIN_PROVIDER', 'nhtsa') != 'nhtsa':
        raise VinUnavailable('Unsupported VIN provider configuration.')
    try:
        request = Request(f'https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/{vin}?format=json', headers={'Accept': 'application/json'})
        with urlopen(request, timeout=8) as response:
            raw = response.read(262145)
        if len(raw) > 262144:
            raise ValueError()
        row = json.loads(raw)['Results'][0]
        if not isinstance(row, dict):
            raise ValueError()
        if row.get('ErrorCode') != '0' or not all(row.get(k) for k in ['Make', 'Model', 'ModelYear']):
            raise ValueError()
        if not isinstance(row['Make'], str) or not isinstance(row['Model'], str):
            raise ValueError()
        return dict(provider='NHTSA vPIC', vin=vin, make=row['Make'], model=row['Model'], model_year=int(row['ModelYear']), manufacturing_year=None)
    except (OSError, HTTPException, ValueError, KeyError, TypeError, IndexError, OverflowError) as exc:
        raise VinUnavailable() from exc
