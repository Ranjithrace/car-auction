# Buyer Participation QA

Local branch `feature/buyer-participation` · 5 December 2026

## Independent review and manual browser acceptance

Independent source-code review was completed. On 5 December 2026, core manual browser testing passed for all seven Buyer Participation use cases.

| Use case | Manual result |
| --- | --- |
| View watchlist | Saved entries were retrieved, and selecting one opened the correct auction. |
| Add auction to watchlist | Adding an auction created a saved entry that appeared in the watchlist. |
| Remove auction from watchlist | Removing the entry cleared it from the watchlist. |
| View own bidding history | The buyer's history correctly displayed accepted bids. |
| Place bid | The first bid of EUR 99 was rejected against the EUR 100 starting price. EUR 104 was accepted, an insufficient subsequent bid was rejected, and EUR 109 was accepted. The seller's own auction details showed neither bid nor viewing submission controls. |
| Request vehicle viewing | A buyer submitted a request successfully, and a duplicate request was blocked. Different buyers submitted overlapping requests, both of which remained Pending before the seller responded. |
| Respond to vehicle viewing request | All three seller responses passed. The seller accepted the 14:00 appointment, and the system rejected acceptance of the overlapping 14:30 appointment. Suggesting an alternative preserved the original rejected request and requested time. The buyer submitted a new request for 16:21, which the seller accepted. Ordinary rejection and private visibility of responses to the buyer were also verified. |

A real auction expired and correctly selected Buyer 2 as the winner for EUR 110. Checkout displayed EUR 110. The non-winning buyer's auction details did not show a payment button. A cancellation request on an auction with an accepted bid went to Administrator review, and cancellation without bids was approved automatically.

## Automated verification

| Check | Result |
| --- | --- |
| Django system check | Passed with no issues. |
| Django migration consistency | Passed. No changes detected. |
| Full Django suite | 100 passed. The reported baseline was 71, and this work adds 29 tests. The full suite uses Django's disposable test database and applies migrations there. |
| Independent local Django rerun, 5 December 2026 | 100 tests passed in 19.419 seconds. |
| Local migration application, 5 December 2026 | Both new database migrations applied successfully. |
| Disposable upgrade probe | Passed. Applied the previous migrations to in-memory SQLite, created a seller, buyer, vehicle and completed auction, applied the new migrations, and verified the owner, winner, final price and status. All three new tables were empty after upgrade. |
| Existing frontend Node tests | 19 passed across submission locking and the support/chat adapters. |
| TypeScript and Vite production build | Passed with `npm.cmd run typecheck` and `npm.cmd run build`. |
| Git review | `git diff --check` passed. Reviewed the working tree, including new migration, source, test and documentation files. |

The initial automated checks used `backend\.venv\Scripts\python.exe` with permission to access its base interpreter and used disposable databases for testing. The independent local migration application was a separate check.

## What the backend tests exercise

| Area | Verified behavior |
| --- | --- |
| Watchlist | Empty and populated views, persistence after a new session, regular-user access, CSRF, Scheduled/Active eligibility, private draft and missing IDs, duplicate prevention at the API and database, retention of Ended/Cancelled auctions, and scoped removal that preserves auction and vehicle. |
| Bid and history | First bid at the starting price, exact minimum increment, a stale amount that fails and a higher amount that succeeds, numeric JSON parsed without float rounding, invalid decimal values, forbidden owner bids, draft and other inactive states, stale expiry, private history and retention after cancellation. |
| Lifecycle and payments | Actual accepted bids read in order, actual winning account and final price after expiry, existing payment eligibility at that price for the winner, bid-dependent administrator cancellation review, automatic cancellation with zero bids, and no payment eligibility after cancellation. The existing payment fixture tests also passed. |
| Request viewing | Valid Scheduled request before bidding starts, verified vehicle, ownership, publication and expiry, timezone and deadline validation, cross-auction duplicate rules, different buyers sharing a Pending slot, overlap and adjacent Accepted slots, and protected buyer/seller visibility. |
| Respond to viewing | Authorized acceptance, rechecks for buyer/vehicle/auction/time and overlap, stale and foreign response rejection, plain rejection after auction cancellation, reason and alternative storage, validation failures preserving the original row, suggestions permitting a fresh request, and outcomes persisted across a new session. |

### Concurrent versus sequential testing

Three `TransactionTestCase` tests start two request threads from a barrier, using separate connections to the same SQLite test database and the real write handlers.

- Two bids at the same minimum produce exactly one accepted Bid. The other attempt may see a validation failure or database contention. Its retry sees the new minimum.
- Two acceptance requests from the seller for overlapping slots through two auctions of the same vehicle produce exactly one Accepted row. The second row stays Pending. Its retry sees the overlap.
- Two requests from the same buyer through different auctions of the same vehicle produce exactly one Pending row. The retry sees the existing request.

The remaining cases are sequential, including a deliberately stale bid amount and acceptance after another viewing has already been accepted. The simultaneous tests assert the database result and the result of retrying, since SQLite may report contention before application validation runs.

## Browser walkthrough for future verification

Use three disposable regular accounts (one seller and two buyers), plus an unrelated account for privacy checks and an administrator for cancellation review. Apply migrations, start Django and Vite, and keep the existing lifecycle worker running. Use a verified test vehicle. The walkthrough includes additional checks beyond the observed results above.

1. As seller, create and publish a Scheduled auction with a future end time. As buyer, open it from the real catalogue, add it to Watchlist, reload the app and reopen Watchlist. Confirm the item opens the same auction. Try adding it from another tab, then remove it and confirm the underlying auction still opens.
2. On that Scheduled auction, request a viewing before bidding starts. In My auctions → Viewing requests, verify the seller sees one Pending request. As buyer, try to submit again for the same vehicle and verify the error preserves the selected time.
3. Before accepting, use another buyer to request an overlapping slot. As seller, accept the first viewing and confirm the second fails on acceptance. Reject the second with a reason and suggest a free slot that starts exactly one hour after the first. Sign back in as the second buyer, open My viewing requests and verify the original time, reason and alternative. Submit a new request for the offered time and verify it becomes Pending.
4. Sign in as an unrelated regular account and confirm that the first two buyers' requests and the seller's incoming records are absent. Return as seller, reject a separate Pending request without an alternative, then verify the buyer sees that result after a fresh sign-in.
5. On an Active test auction, place the first valid bid. From a different buyer account, try below the latest minimum, then submit a valid increment. Verify each buyer's own history shows EUR amounts, placement times and the correct auction links. Check that the seller cannot bid on their own listing.
6. Let a bidding auction end, then open its results and Won auctions as the winner. Verify the auction and final price, and verify a different bidder has no payable entry. On a separate auction with bids, request cancellation as the seller and approve it as administrator. Confirm affected bidders see Cancelled in history and no payable entry. Use a third auction with zero bids to demonstrate automatic cancellation.
7. Repeat key screens at narrow and desktop widths with keyboard navigation. Try double-clicking submit and pressing Enter during a slow request. Simulate a failed read and use Try again, and check that failed writes retain form values.

## Verification limits

Manual Administrator approval, live Stripe payment, performance testing, and responsive or accessibility testing were outside the completed acceptance checks. Checkout verification covered the displayed amount. Concurrency checks used SQLite with a small number of writers. The model uses a common vehicle lock for cross-auction rules, and support for other database engines would need verification on those engines. An Accepted viewing stays in history and blocks another request from that buyer for that vehicle under the specified rules. There is no viewing expiry, rescheduling or cancellation flow in the seven use cases.

At the time of this QA report, the feature had not been committed. The schema and boundary/control/entity mapping for later diagram updates are in [BUYER_PARTICIPATION.md](BUYER_PARTICIPATION.md).
