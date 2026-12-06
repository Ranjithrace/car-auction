# Auction Management

The auction workspace creates, edits and deletes drafts, publishes eligible vehicles, shows auction details and results, and handles seller cancellation requests and administrator decisions. Use the [project setup and demonstration](README.md) to start the application and lifecycle worker.

## Shared contracts

- A seller owns the vehicle used in a draft. Publication locks and reloads the vehicle and requires it to be verified. Only one live auction may be published for the same vehicle. Drafts are private.
- Scheduled auctions become Active at their start and Ended at expiry. The stored value for Ended is `completed`. The lifecycle worker advances auctions and resolves pending cancellation requests. Relevant API operations also evaluate due transitions before deciding whether a bid or payment is allowed.
- Draft create, edit and publication enforce the EUR 0.50 starting price floor for card payments. Minimum bid increments can still be EUR 0.01. Final price remains empty until there is a winner.
- `AUCTION_BID_READER` points to the integrated bid reader. It returns accepted bids by bidder, amount, time and ID. Winner order is highest amount, earliest timestamp, then lowest ID. Bidding takes the same auction write lock and rechecks timing, eligibility and amount before inserting.
- Cancellation is automatic if there are no accepted bids. Otherwise, a pending request leaves the auction running until approval or expiry. Rejection leaves the auction running if it is still within its bidding period. The seller and affected bidders see the outcome in the relevant records. No separate email delivery is included.
- Checkout reads the locked auction, verifies winner ownership and the final amount, and records the payment and receipt only after Stripe confirms payment. See [Stripe test mode](README.md#stripe-test-mode).

## Demo fixtures and validation

The DEBUG-only `seed_auctions` command accepts a registered seller's email and creates verified fixture vehicles, a draft and a synthetic pending cancellation request for checking the review screen. Use an actual accepted bid to demonstrate bid-dependent cancellation.

The original delivery passed 25 backend tests, Django migration checks, TypeScript checking and a production build. Its bid-dependent checks used a mocked reader. See the [earlier manual evidence and browser checklist](AUCTION_FINISH_CHECKLIST.md) and [latest integrated QA](INTEGRATION_QA_REPORT.md).
