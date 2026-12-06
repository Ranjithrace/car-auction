# Ranjith — Auction Management completion checklist

## Historical observations before integration
- Both new migrations applied; Django check passed; 25 backend tests passed.
- My auctions loads database records for the signed-in seller.
- Edited draft shows EUR 5,000 starting price and EUR 100 increment.
- Published draft changed to Active and appears in public catalogue.

## Repeatable browser checks

Use local test data. Keep Django, Vite and advance_auctions --watch running.

1. CREATE + DELETE: My auctions > Create draft auction. Select the Demo Draft demo vehicle, enter starting price 2500, increment 50, start tomorrow and end the following day. Save. Refresh and verify persistence. Creating a draft is allowed even if that vehicle has an active auction; publishing another is blocked. Open this NEW draft > Delete draft > Keep draft; verify it remains. Repeat and Confirm deletion; refresh and verify only that draft disappeared, not the vehicle or published auction.
2. AUTOMATIC CANCELLATION: Open the EUR 5,000 active auction (not the synthetic pending-review demo). Request cancellation with a reason such as 'Vehicle no longer available'. Submit. With no real bids it must become Cancelled with an Approved cancellation record. Refresh and check that publication/edit/deletion controls are absent.
3. ADMIN REVIEW: Create an administrator in an activated backend CMD with python manage.py createsuperuser. Enter an email address as Username and use the same address for Email. Choose a password. Log out of the website, sign in with that username/email and password, open administrator cancellation requests. Select the synthetic pending request, enter a decision reason and approve. Check the request becomes Approved and the auction Cancelled. Log back in as the seller and verify the outcome is visible.
4. REJECTION: This requires another pending request. Place a real bid before requesting cancellation, then reject the request as administrator. Automated service tests cover bid-dependent cancellation. Do not treat the synthetic request as proof that live bids work.
5. SCHEDULE + EXPIRY: After cancelling the EUR 5,000 auction, create a new draft for its vehicle. Choose a start 3 minutes ahead and end 6 minutes ahead. Publish: Scheduled. Leave the lifecycle worker running; verify Active after start and Ended after end. With no bids, result is No winning bid and no payment option. Keep time margins if preparing takes longer.
6. VALIDATION: Try a zero/negative starting price, end before start, and an empty cancellation reason. The form/API must reject invalid input without saving an invalid operation.
7. ACCESS: Sign in as a second regular account. My auctions must not expose the first seller's drafts; public catalogue should show published records. Automated API tests cover forbidden direct access, but verify the user-facing view too.
8. RESPONSIVE: Check the updated catalogue, details, draft form and admin review at desktop and narrow/mobile widths. Check Tab navigation and visible focus. Full browser validation is still required; build success alone does not establish visual correctness.

## Integrated handoff

The bidding reader, vehicle verification, public catalogue and payment eligibility are integrated. Use the [complete demonstration](README.md#demonstrate-the-complete-project) and [integration QA handoff](INTEGRATION_QA_REPORT.md) for the latest evidence and diagram changes.

## Implementation explanation for defence
React forms call the auction API with the signed-in session and CSRF token. Django views enforce access and call service functions. Services validate ownership and state, perform related writes atomically, and persist the Auction and AuctionCancellationRequest models. A separate lifecycle command starts scheduled auctions and closes expired ones even when nobody opens a page. Bid integration supplies accepted bids; the highest amount wins with earliest timestamp and then ID as tie-breakers. Confirm that tie policy with the team.
