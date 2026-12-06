# Buyer Participation

Nikita Ryzhenkov · P170B114 Fundamentals of Information Systems · Lab 4 · Yellow subsystem

## Use cases

| Use case | Implementation |
| --- | --- |
| View watchlist | Watchlist shows the signed-in user's saved auctions, dates, prices and current auction status. It opens each matching auction in the shared details and results screen. |
| Add auction to watchlist | Regular users can save a published Scheduled or Active auction before its end. Repeated additions return a conflict. Owners may save their own published auctions. |
| Remove auction from watchlist | Deletes the current user's entry for the selected auction. Ended and Cancelled records remain in the watchlist until removed. |
| View own bidding history | Shows accepted bids with the auction, EUR amount, placement time, status and cancellation or winning outcome. It links to real auction details and to the existing Won auctions page. |
| Place bid | The shared Auction details embeds the form. It submits the EUR amount and confirms acceptance after the database write commits. |
| Request vehicle viewing | The shared Auction details embeds the request form. The buyer selects a local date and time for a one-hour slot. A saved Pending request is visible to the seller immediately on their next read. |
| Respond to vehicle viewing request | My auctions → Viewing requests lists the seller's incoming requests and pending count. A seller can accept, reject with a reason, or reject with a reason and a suggested time. The buyer sees the saved outcome in My viewing requests. |

## Relational schema

All three tables have a BigAutoField primary key, `id`. Foreign keys are required and reference the existing Django User (`auth_user.id`) and Auction (`auctions_auction.id`). Django stores aware datetime values with timezone support enabled.

| Entity and table | Required fields | Optional fields | Integrity and indexes |
| --- | --- | --- | --- |
| Bid · `bidding_bid` | `bidder_id` and `auction_id` (Django PROTECT), `amount` Decimal(12,2), server-assigned `placed_at` | None | Positive amount check, auction/rank index and buyer/history index. Every row represents an accepted bid. |
| WatchlistEntry · `bidding_watchlistentry` | `user_id` and `auction_id` (CASCADE), server-assigned `added_at` | None | Unique user/auction pair and FK indexes. Removing an entry deletes that entry. |
| VehicleViewingRequest · `viewings_vehicleviewingrequest` | `buyer_id` and `auction_id` (PROTECT), status (Pending, Accepted or Rejected, defaults to Pending), `requested_viewing_at`, server-assigned `created_at` | Server-assigned `responded_at` and `suggested_viewing_at` are nullable. `rejection_reason` is a non-null text field, blank by default and required for Rejected. | Checks enforce status and response field consistency, and ensure the response time follows creation. A partial unique constraint guards Pending/Accepted by buyer and auction. The service enforces the vehicle-wide rule through `Auction.vehicle_id`. Indexes support slot lookups and buyer history. |

## API and authorization

Django session authentication and CSRF protection apply. These endpoints require a regular account. Guests receive 401 and administrators receive 403 when CSRF permits handling the request. Private responses are marked no-store. Error bodies use `detail`. Missing/inaccessible resources return 404, invalid input returns 400 and stale or conflicting writes and recoverable database contention return 409.

| Method and URL | Behavior |
| --- | --- |
| `GET /api/bids/watchlist/` | Current user's saved entries. |
| `GET /api/bids/watchlist/<auction_id>/` | Current user's `saved` flag. Missing IDs and unsaved auctions both return false. |
| `POST /api/bids/watchlist/<auction_id>/` | Save for the current user. |
| `DELETE /api/bids/watchlist/<auction_id>/` | Remove the current user's entry. Missing or foreign entries receive 404. |
| `GET /api/bids/history/` | Current user's accepted bids with real auction IDs and outcomes. |
| `POST /api/bids/auctions/<auction_id>/` | Accepts `amount`. The client sends a decimal string, and JSON numbers are parsed without floating-point rounding. |
| `GET /api/viewings/mine/` | Current buyer's requests and responses. |
| `GET /api/viewings/incoming/` | Requests for vehicles the current seller owns, including buyer display names. |
| `POST /api/viewings/auctions/<auction_id>/` | Accepts timezone-aware ISO `requested_viewing_at`. |
| `POST /api/viewings/<request_id>/respond/` | Vehicle owner only. Accepts `action` of `accept`, `reject` or `suggest`. Rejection and suggestion require `rejection_reason` (1–2,000 characters after trimming). Suggestion also requires aware ISO `suggested_viewing_at`. |

## Bids, expiry and payments

Bid placement acquires `apps.auctions.services.locked` inside `transaction.atomic`. The first database statement in the transaction is the Auction version update. The service uses the locked state to check the Active status, bidding period and ownership, and reads the highest accepted amount before inserting. A first bid must meet the starting price or the EUR 0.50 card payment floor, whichever is greater. New auctions already enforce the floor at draft validation and publication. Later bids must meet the latest highest amount plus the auction increment. A bid that still meets the new minimum is eligible even when the displayed price was older. The price validator rejects non-finite, non-positive, oversized and overprecision amounts using Decimal.

`AUCTION_BID_READER` points to `apps.bidding.services.read_accepted_bids`. It returns `bidder_id`, Decimal `amount`, aware `placed_at` and `id` from real Bid rows. The existing lifecycle code ranks by highest amount, earliest time and then ID. It sets `completed` (Ended), winner and final price. Its existing cancellation policy requires administrator review when bids exist and auto-approves cancellation when none exist. Bid history and auction details show cancellation. Due transitions are checked at bid and payment entry points, including with the worker stopped. The payment service exposes a completed unpaid auction to its winner when the final price is payable. Watchlist and history reads use the existing lifecycle sync before listing status.

## Viewing scheduling and concurrency

1. Lock the auction and then acquire a write lock on its Vehicle row using the same order as auction publication and vehicle mutations. Reload vehicle data after the lock. Other auctions for the same vehicle share that second lock. Seller response resolves the auction ID before entering the write transaction, then checks the seller and current request status again under the locks.
2. Require a verified vehicle and a published Scheduled or Active auction whose end is still in the future. Require an active regular buyer who does not own it. Allow a Scheduled auction's viewing to take place before bidding starts.
3. Require the slot start to be in the future and strictly before the auction end. The one-hour slot may end after the auction end. Convert incoming aware datetimes to UTC and display them in the browser's local time.
4. Query by actual vehicle identity across auctions. A Pending or Accepted request on a non-cancelled auction by the same buyer blocks a new request for that vehicle. A cancelled auction releases its reservations, and the original request and decision remain in both histories. Rejected requests allow a new submission. For acceptance or suggestion, exclude the request being answered so it does not block itself.
5. Check Accepted intervals on non-cancelled auctions. They overlap when an existing start is earlier than the proposed end and the existing end is later than the proposed start. For one-hour intervals this means the existing start is strictly between the proposed start minus one hour and the proposed start plus one hour. The endpoints are allowed. Pending and suggested times leave the slot open.
6. Save the Pending request or final response inside the transaction. Acceptance runs all the current checks. A plain rejection can still close a Pending request when the auction has become ineligible. A suggestion must pass the scheduling checks, is part of a Rejected response, and leaves the original requested time intact. Invalid responses roll back.

SQLite uses a writer lock. The vehicle check also has a common row to serialize operations on databases with row locks. A declined write rolls back the auction version update along with the feature write. The app turns lock contention into a retryable error. A safe suggestion is advisory, and the buyer uses the ordinary request form to ask for it.

## Website notifications and MVC mapping

Incoming requests are derived from VehicleViewingRequest rows. The pending count excludes cancelled auctions. Their viewing rows show that the slot is no longer scheduled. The buyer's My viewing requests page shows confirmed times, rejection reasons and suggestions from the same records. Refresh the seller or buyer page to retrieve current responses. Reopening the pages after signing out and in retrieves the same rows. Bidders see cancellations in Bidding history and the shared Auction details. The confirmation messages are shown after successful API writes.

| UML controller | React boundary | Django control and entity |
| --- | --- | --- |
| Watchlist controller | Watchlist page in `BuyerPages.tsx` and watchlist controls in `AuctionParticipation.tsx` | `apps.bidding.views.watchlist/watch`, `services.add_watch/remove_watch`, WatchlistEntry and Auction. |
| Bidding controller | Bidding history in `BuyerPages.tsx`, Place bid in `AuctionParticipation.tsx`, shared Auction details and results | `apps.bidding.views.history/bid`, `services.place_bid/read_accepted_bids`, Bid, and the existing Auction lifecycle and payment eligibility services. |
| Viewing request controller | Request form in `AuctionParticipation.tsx`, buyer and seller lists in `SellerViewingRequestsPage.tsx`, response form in `ViewingResponseForm.tsx` | `apps.viewings.views.mine/incoming/create/response`, `services.request_viewing/respond`, VehicleViewingRequest, Auction and Vehicle. |

The React boundaries call the typed API clients through the existing session/CSRF client. Django views handle the request and response, and the service layer owns business rules and transactional writes. Django ORM models and migrations define the persistence entities.

## Setup and diagram reconciliation

See the [project setup](../README.md#set-up-on-windows). The bidding and viewing initial migrations create three tables without backfilling existing records or changing previous migrations. See [the integration QA handoff](INTEGRATION_QA_REPORT.md) for the cancellation guard and related model updates.

Reconcile MagicDraw later with the table and FK policies, status-dependent response fields, vehicle-wide service constraints, one-hour slot convention, advisory suggestion, and the auction/payment integration. The viewing activity diagram's successful confirmation and seller notification branches share the single committed request. Navigation uses the app's in-memory routes, so direct navigation from the lists opens the right real auction while reloading starts at the homepage. Test results, demonstration steps and verification limits are in [BUYER_PARTICIPATION_QA_REPORT.md](BUYER_PARTICIPATION_QA_REPORT.md).
