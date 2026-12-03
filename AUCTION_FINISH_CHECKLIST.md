# Ranjith — Auction Management completion checklist

## Evidence already observed on your Windows computer
- Both new migrations applied; Django check passed; 25 backend tests passed.
- My auctions loads database records for the signed-in seller.
- Edited draft shows EUR 5,000 starting price and EUR 100 increment.
- Published draft changed to Active and appears in public catalogue.

## Remaining browser acceptance checks

Use local test data. Keep Django, Vite and advance_auctions --watch running.

1. CREATE + DELETE: My auctions > Create draft auction. Select the Demo Draft demo vehicle, enter starting price 2500, increment 50, start tomorrow and end the following day. Save. Refresh and verify persistence. Creating a draft is allowed even if that vehicle has an active auction; publishing another is blocked. Open this NEW draft > Delete draft > Keep draft; verify it remains. Repeat and Confirm deletion; refresh and verify only that draft disappeared, not the vehicle or published auction.
2. AUTOMATIC CANCELLATION: Open the EUR 5,000 active auction (not the synthetic pending-review demo). Request cancellation with a reason such as 'Vehicle no longer available'. Submit. With no real bids it must become Cancelled with an Approved cancellation record. Refresh and check that publication/edit/deletion controls are absent.
3. ADMIN REVIEW: Create an administrator in an activated backend CMD with python manage.py createsuperuser. Enter an email address as Username and use the same address for Email. Choose a password. Log out of the website, sign in with that username/email and password, open administrator cancellation requests. Select the synthetic pending request, enter a decision reason and approve. Check the request becomes Approved and the auction Cancelled. Log back in as the seller and verify the outcome is visible.
4. REJECTION: This requires another pending request. Test the rejection branch with real bids after Nikita's integration; automated service tests already cover it with a mocked bid reader. Do not treat the synthetic request as proof that live bids work.
5. SCHEDULE + EXPIRY: After cancelling the EUR 5,000 auction, create a new draft for its vehicle. Choose a start 3 minutes ahead and end 6 minutes ahead. Publish: Scheduled. Leave the lifecycle worker running; verify Active after start and Ended after end. With no bids, result is No winning bid and no payment option. Keep time margins if preparing takes longer.
6. VALIDATION: Try a zero/negative starting price, end before start, and an empty cancellation reason. The form/API must reject invalid input without saving an invalid operation.
7. ACCESS: Sign in as a second regular account. My auctions must not expose the first seller's drafts; public catalogue should show published records. Automated API tests cover forbidden direct access, but verify the user-facing view too.
8. RESPONSIVE: Check the updated catalogue, details, draft form and admin review at desktop and narrow/mobile widths. Check Tab navigation and visible focus. Full browser validation is still required; build success alone does not establish visual correctness.

## Team integration still needed
- Nikita: real accepted-bid reader and shared transaction locking; actual bid placement, winner calculation and bid-dependent cancellation tests; direct links between watchlist/bidding and real auction details.
- Salvijus: actual vehicle creation, verification and photos. The temporary verification_status field must agree with his model/migration before merge.
- Adomas: preserve existing payment functions and completed status value; confirm payable winning auctions through the real bidding workflow. Existing payment tests pass, but Stripe end-to-end testing is separate.
- Shared navigation/authentication changes need review. The homepage and other prototype screens still have mock data. Auction workspace uses EUR; currency consistency elsewhere needs team agreement.

## Before submission
- Review changed source files, explain the models/services/views/API/UI flow, and complete the manual checks above.
- Update your diagrams to match implementation and the agreed shared model. Pending request review, automatic cancellation and expiry must match the activity diagrams.
- Check the actual Lab4 handout and current report for required diagrams, screenshots, conclusions and submission format. Those deliverables cannot be certified from the implementation alone.
- Coordinate shared files/migrations before merging. Work remains on feature/auction-management.
- Inspect git status and git diff. Stage only reviewed source/docs/migrations; never .env, database, .venv, node_modules or dist. Commit with your lab account identity, push your branch and request review. Do not merge directly.

## Implementation explanation for defence
React forms call the auction API with the signed-in session and CSRF token. Django views enforce access and call service functions. Services validate ownership and state, perform related writes atomically, and persist the Auction and AuctionCancellationRequest models. A separate lifecycle command starts scheduled auctions and closes expired ones even when nobody opens a page. Bid integration supplies accepted bids; the highest amount wins with earliest timestamp and then ID as tie-breakers. Confirm that tie policy with the team.
