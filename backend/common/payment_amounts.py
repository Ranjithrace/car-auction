from decimal import Decimal

# Stripe's card minimum for EUR settlement. Bid increments are not charges.
MIN_PAYABLE_EUR = Decimal("0.50")
MIN_PAYABLE_MESSAGE = "A payable auction must be at least EUR 0.50."
