# Integrated QA and MagicDraw handoff

6 December 2026 | KTU Car Auction Lab 4 | Baseline `eb99f159350c2d1288170951e7c1f7c2eac155c3`

## Audit disposition

| Finding | Resolution |
| --- | --- |
| Cross-tab account switching | The SPA sends an opaque context for the sign-in that rendered the page. Django checks it against the current session before processing the request. A mismatch returns HTTP 409. The app reloads identity, clears account-bound forms and ignores stale responses. This covers profile, support, auction, bid, viewing, vehicle, payment and administrator requests routed through the shared client. The tawk.to adapter retains its existing sign-in notifications, verification and reset behavior. |
| Failed Stripe checkout | A retry reuses the original attempt and billing snapshot with the same Stripe idempotency key. Cancellation recovers the original session when the ID is missing, expires a confirmed open session and reconciles the provider result. A paid session is recorded and receipted. Different billing details can be used after verified cancellation. If Stripe still cannot verify the result, the attempt stays pending. |
| Stripe minimum payment | EUR 0.50 is enforced when creating or editing drafts, publishing existing drafts and accepting bids. The input shows the same floor. Valid increments can still be EUR 0.01. Legacy wins below the floor remain in historical results and are excluded from checkout. |
| Delayed lifecycle worker | Bid submission advances due state before writing and rechecks under the existing auction lock. Payment listing processes due auctions and direct checkout checks winner and eligibility under the same lock. The worker still handles background transitions and resolves pending cancellations at expiry. |
| Viewings after cancellation | Pending and Accepted viewing rows on a cancelled auction remain in history, with an indicator that the appointment is no longer scheduled. Those rows release their duplicate-request and overlap restrictions for a legitimate new listing of the same vehicle. Other existing viewing restrictions still apply. |
| Payment API permissions | Billing, won auctions, checkout, payment history, refresh and receipts are for regular buyers. Existing ownership checks, CSRF enforcement and the signed Stripe webhook remain in place. |
| Administrator dashboard | The review centre derives its counts from the pending cancellation and vehicle verification queues. It fetches fresh data on entry or **Refresh counts** and reports retrieval errors. |

The supplied viewing activities check auction eligibility and confirmed appointments. They do not specify how viewing reservations survive cancellation or define a viewings cancellation use case. Releasing the reservation once its auction is cancelled is the rule adopted for this implementation. The team should confirm that guard in MagicDraw. It preserves the original response and does not add a viewing status or an action.

## Main files changed

| Area | Files and purpose |
| --- | --- |
| Account context | `backend/apps/accounts/session_context.py`, Accounts views and `backend/config/settings.py` issue and verify the rendering context. `frontend/src/app/App.tsx`, auth API and login page, the shared API client and `chatSession.ts` refresh, revoke and remount account-bound screens. |
| Auction and bids | Auction and bid services and Auction views synchronize lifecycle and pricing. `backend/common/payment_amounts.py`, Auction and Bid components, the Auction API type and `auctionConstraints.ts` expose the payment floor and historical eligibility. |
| Payments | Payment services, views and auction adapter preserve original attempt identity, reconcile Stripe responses, restrict access and protect checkout against lifecycle races. |
| Viewings | Viewing services and serializer plus the frontend Viewing API and list derive cancelled-auction behavior from the existing auction status. |
| Administrator | `AdminDashboardPage.tsx` reads both existing review queues. |
| Documentation | `README.md` and `backend/.env.example` describe one fresh setup and complete demo. The Auction guide and checklist, Buyer Participation, Vehicle Management, and Accounts and Support notes link to that setup. Earlier QA evidence is retained. |

## Verification performed

| Check | Result |
| --- | --- |
| Full Django suite | **111 passed** using a disposable test database. |
| Django `check` | No issues. |
| `makemigrations --check --dry-run` | No changes detected. |
| Fresh database `migrate`, then `migrate --check` | All committed migrations applied to a separate SQLite file. No outstanding migrations. The fixes add no schema changes. |
| Full frontend `node --test` | **21 passed**, including the existing chat adapter and form tests. |
| `npm run typecheck` and `npm run build` | Passed. |
| Isolated Playwright with headless Chromium | Four workflow checks passed against Django and Vite. External integrations were disabled for this browser run. |
| `git diff --check` | Passed. |

Eleven backend tests were added in Accounts, Auctions, Bidding, Payments and Viewings. They cover same-browser session changes, support and sign-out rejection from an obsolete session, minimum price and bid enforcement, bid start and expiry without the worker, direct checkout of an expired win, Stripe retry and cancel after billing changes, unknown provider outcomes, recovery of an already-paid session, buyer permissions, legacy low prices and viewing history on relisting. Two shared client tests cover the context header and mismatch notification, and discarding a response for a previous sign-in.

The isolated browser run verified:

1. Two tabs shared a browser session. With session revalidation deliberately delayed in the old tab, a stale profile save received HTTP 409. The other account's name stayed intact, and the old tab reloaded the current account after revalidation.
2. With the worker stopped, the winner saw the expired auction in **Won auctions**.
3. The starting-price field flagged EUR 0.49 and accepted EUR 0.50.
4. The administrator review total changed from 2 to 1 after rejecting a cancellation request, stayed accurate after a refresh, and dropped to 0 after rejecting the pending vehicle submission.

The Stripe tests simulated provider outcomes, the VIN tests stubbed vPIC responses, and the tawk.to adapter tests used a mock SDK. The browser check used real local application behavior and disposable data. Prior [live VIN evidence](VEHICLE_QA_REPORT.md) and [live tawk.to acceptance](ACCOUNTS_SUPPORT_QA_REPORT.md) remain available. No live provider was called during this verification.

## MagicDraw updates

Use the attached newer XMI and **Latest diagrams** exports as the comparison baseline. Reconcile these changes with the team's current model because the attachments precede Adomas's final commit.

| Subsystem | Required edits |
| --- | --- |
| Accounts and Support | In **Edit profile** and the shared authenticated use-case precondition, require the same session that opened the account-bound screen. Add the session-changed branch before saves or actions and return to the current account workspace. In the **Edit profile** robustness diagram, show that the controller verifies this context before updating the profile. In **Start a support chat**, link the same session guard before opening authenticated chat and preserve the existing widget checks. Ordinary tab switches may minimize the widget with the session intact. |
| Auction Management | Add the EUR 0.50 opening-price guard and validation branch to the **Create draft auction**, **Edit draft auction** and **Publish auction** specifications and activities. Label the relevant validation in the **Publish auction** robustness controller. In **View auctions and results**, show that due transitions can be applied before a result is read. In **Review auction cancellation request**, note that approval releases reservations linked to that auction while preserving the original viewing responses. |
| Buyer Participation | In **Place bid**, show effective start and expiry, the existing auction write lock, the latest highest-bid check and the EUR 0.50 floor. In **Request vehicle viewing** and **Respond to vehicle viewing request**, add the non-cancelled auction guard to the duplicate and overlap queries, and annotate it on the robustness controllers. In the domain model, make this a constraint on which requests reserve a slot. Keep Pending, Accepted and Rejected as the recorded responses. |
| Payments and Billing | In **Pay for a won auction** show buyer and winner eligibility and the Stripe-payable EUR amount. In **View payment history and receipts** and its robustness diagram, make pending cancellation verify the original Checkout attempt, reuse the existing key if the session ID is missing, and branch on open, expired, paid or still unknown. Use the existing Payment and Receipt entities and the existing Stripe boundary. Keep the buyer association on the payment use cases and no administrator payment association. |
| Vehicle Management and shared administration | Keep vehicle submission and VIN verification activities as modeled. Annotate the existing **Navigation Plan** review centre node to show pending counts from the cancellation and vehicle queues, refresh on entry or request, and links to the existing review screens. Label cancelled-auction viewing history on the existing viewing screens. |
| Shared architecture and database | In **System Architecture**, show the SPA session context and Django guard alongside session and CSRF handling, and both the lifecycle worker and request-time processing calling the same locked auction lifecycle service. In the domain entity model, annotate the Stripe payment floor rather than introducing an entity for it. The **DB schema** needs no change for these fixes. |

## Remaining limits

- An unknown Stripe attempt with no provider session ID stays pending after the retry window. Confirm the outcome in Stripe before treating it as safe to replace. Stripe can prune idempotency keys after 24 hours, and an ambiguous provider error can recur while the same key is retained. [Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests) | [Stripe session expiry](https://docs.stripe.com/api/checkout/sessions/expire)
- Before the defense, rehearse hosted Checkout with the current test account and listener and confirm a usable VIN and chat agent on the presentation laptop. Provider availability and card network limits are external dependencies. [Stripe charge limits](https://docs.stripe.com/currencies#minimum-and-maximum-charge-amounts)
- Website histories show the cancellation and viewing outcomes. The agreed implementation does not include a separate email or notification service.

## Readiness and Git

The integrated project passed all local automated checks and the four targeted browser workflows. Rehearse the external-provider steps on the defense laptop. These results were recorded before the integration fixes were committed. The fixes were later merged into `main` in PR #6. The reference exports, local environment, development database and earlier QA evidence were preserved.
