from datetime import date
import re
from rest_framework import serializers


def normalized_vin(value):
    value = value.strip().upper()
    if not re.fullmatch(r'[A-HJ-NPR-Z0-9]{17}', value):
        raise serializers.ValidationError('VIN must contain 17 letters/digits, excluding I, O and Q.')
    return value


class VehicleInput(serializers.Serializer):
    make = serializers.CharField(max_length=80)
    model = serializers.CharField(max_length=100)
    year = serializers.IntegerField(min_value=1886)
    vin = serializers.CharField(validators=[normalized_vin])
    description = serializers.CharField(max_length=5000, allow_blank=True, required=False, default='')

    def validate_vin(self, value):
        return normalized_vin(value)

    def validate_year(self, value):
        if value > date.today().year:
            raise serializers.ValidationError('Manufacturing year cannot be in the future.')
        return value

    def validate(self, attrs):
        if set(self.initial_data) - set(self.fields):
            raise serializers.ValidationError('Only make, model, year, vin and description may be submitted.')
        return attrs
