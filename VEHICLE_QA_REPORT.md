# Vehicle Management final QA

Latest review: 2026-12-04. Final verdict: **PASS for the requested fixes and local Vehicle Management browser acceptance scope.** The dialog name, mobile navigation accessibility and readable validation errors are corrected and verified in actual headed Chromium. All six vehicle use cases passed regression smoke testing, including live VIN approval. Django checks, all 54 backend tests, migration consistency, frontend typecheck and production build passed. See the final fix-verification section below. Earlier blocked/withheld verdicts and unresolved-finding descriptions are historical and superseded by these results.

## Scope and evidence

Read README.md, AUCTION_MANAGEMENT.md, AUCTION_FINISH_CHECKLIST.md and VEHICLE_MANAGEMENT.md. Inspected vehicle models, migration, serializers, transactional services, authorization, views/routes, cleanup signals/command/admin, VIN adapter, frontend form/workspace/gallery/API, shared navigation/session client, auction integration and existing backend tests.

Branch is feature/vehicle-management. HEAD and local origin/main both resolve to 11d58ad674a515e183e0212583cd30d70778128c. The implementation is uncommitted tracked edits plus untracked files. Reviewed the working tree against that local reference, including untracked implementation files. A follow-up `git fetch origin main` was attempted on 2026-12-04 and failed with `cannot open .git/FETCH_HEAD: Permission denied`. This environment prohibits writes to .git and does not permit escalation. Remote freshness and integration conflicts against current remote main remain unchecked; the equal local references do not establish remote compatibility. No merge or overwrite was attempted.

Tests used Django's isolated test database and temporary media directories. No existing database records were deleted or seeded by this review. Read-only showmigrations reports all three vehicle migrations applied locally. Fresh test database creation exercised migrations. No commit, push, merge, MagicDraw edit or migration of the existing database was performed.

## Required checks actually run

| Check | Result |
| --- | --- |
| backend/.venv/Scripts/python.exe manage.py check | Passed; no issues, before and after fixes |
| manage.py test, baseline | 42 tests passed in 14.799 seconds |
| manage.py test apps.vehicles, after fixes | 23 tests passed in 0.291 seconds |
| manage.py test, final | **48 tests passed in 14.626 seconds**, including 23 vehicle tests and the existing 25 account/auction/payment tests |
| manage.py makemigrations --check --dry-run | Passed before and after fixes; no changes detected |
| frontend npm.cmd run typecheck | Passed, tsc --noEmit |
| frontend npm.cmd run build | Passed; Vite 8.3.8, 55 modules, 325 ms |
| git diff --check | Passed |

Frontend was not changed during this QA, so its successful checks apply to the delivered frontend. Existing tests were not removed or weakened.

## Six use cases and lecturer feedback

| Use case | Actual evidence and result | Remaining browser evidence |
| --- | --- | --- |
| Add vehicle | API creates persistent owner-assigned pending records; normalization, required identity fields, year/VIN validation and forbidden field injection covered. Fixed optional description handling. | Empty form, native validation, save notification, refresh through browser |
| Delete draft vehicle | Services reject missing confirmation and any auction reference. Tests execute commit callbacks and verify vehicle/photo records and physical files disappear. Failed storage deletion retains retry task; retry tested. | Keep vehicle, Escape, close, confirmation and list refresh interactions |
| Edit vehicle | Ownership checks, persisted edits, revision increment and reset to pending tested. Draft-linked edit allowed; published-history edit blocked. Same VehicleForm component used for create/edit; source initializes empty or from supplied record. | Prefilled fields, cancel, actual input/save/refresh |
| Upload photos | Real multipart API round trip, image decoding, size/count validation, captions/order/primary/removal, authorization and file cleanup tested. Source validates JPEG/PNG/WebP, dimensions and re-encodes to JPEG. | File picker, multiple selection, visual gallery, upload errors and refresh |
| View vehicle | Private detail/image denied, owner/admin access, public visibility after publication and actual public image response tested. Auction UI reuses VehicleDetails and stored-image URLs. | Rendering, gallery layout, navigation and responsive display |
| Import and verify | Staff-only import/decision, mocked successful provider response, failures, make/model mismatch, stale revision, edit during lookup and approval/publication tested. Explicit manufacturing-year review enforced in source. | Live lookup passed (developer-supplied); complete administrator comparison/approval interaction untested |

Navigation source maps Vehicles, My vehicles and pending verification to the real workspace. Old static vehicle and verification screens are replaced; Add/Edit are internal workspace screens. No vehicle UI mock-data import remains. Navigation/rendering was inspected, not browser-certified.

## Security results

- Ownership: services enforce regular signed-in seller role and ownership; cross-owner edits/deletion/photo mutation rejected in tests. API cross-owner photo PATCH returns 404. Staff cannot create seller vehicles.
- Administrator verification: ordinary seller import/decision denied; pending list and decision API return 403 for ordinary users. Approval uses stored evidence, not client-supplied results.
- Anonymous access: creation API returns 401; private detail and image return 404. Public exposure requires verified status plus a non-draft auction. Verified but unpublished records remain private by source policy.
- CSRF: enforced-client tests reject missing token for JSON creation and multipart upload, accept valid session tokens for both, and reject a foreign Origin on PUT. All vehicle unsafe routes are csrf_protect-decorated. Not every unsafe method has a separate enforced-CSRF regression test.
- VIN/input: 17-character allowed alphabet, case normalization, year limits, required make/model, description length and ownership/status injection tested. This is format validation at submission; provider acceptance is a separate verification step. No universal VIN checksum validator is claimed.
- Uploads: fake content, oversized file and excessive count rejected; actual Pillow-encoded uploads accepted. Re-encoding, UUID paths, dimension/pixel limits and constrained formats inspected. Not every format/dimension boundary was separately executed.
- Private files: authorized image endpoint only; no unrestricted media route added. Public deployment must preserve private storage. Successful image response cache policy tested. Missing stored image now returns 404.
- Auction references: tests cover draft-linked deletion denial and completed-history mutation denial. Source conservatively freezes vehicle content/photos for every non-draft reference.
- No newly introduced credentials or production secrets found in reviewed changes/untracked implementation. Existing DEBUG=True and development SECRET_KEY in shared settings are pre-existing deployment limitations, outside this subsystem fix scope. This review is not an exhaustive secret-scanner or penetration-test certification.

## Auction, bidding and payment integration

Added API test confirms the created vehicle appears in seller auction selection; publication returns 400 while pending, then 200 after evidence-backed approval; anonymous auction details include real vehicle photo URLs whose image response is 200. Existing tests cover payment-facing services and auction lifecycle/cancellation with mocked bid adapters. Shared changes are limited to refreshing locked vehicle state before publication, additive authorized vehicle JSON, frontend vehicle type/gallery, routes/settings/Pillow and session client's multipart handling.

No payment model/service, completed status, bid adapter contract or monetary rule was replaced. All existing 25 tests still pass. This does not establish real bid placement, live winning-bid/payment handoff, Stripe checkout/webhooks or real bidding concurrency; these were already separate integration limitations.

## VIN API

The adapter calls a fixed HTTPS NHTSA vPIC DecodeVinValues endpoint, not a local fixture. Endpoint corresponds to the provider's [official API documentation](https://vpic.nhtsa.dot.gov/api/). It disables redirects, specifies an eight-second socket timeout and bounds response bytes to 256 KiB. Socket timeout is not a guaranteed total wall-clock deadline for a slowly streaming response.

Tests cover successful decoding, invalid JSON, oversized response, missing/invalid result data, nonzero error code, malformed model year, timeout, network failure and truncated HTTP response. API failures return 502, create no evidence and leave status pending. Evidence must match the vehicle VIN and current revision; edited and concurrently edited submissions cannot reuse old evidence. No fabricated production success path was found. Evidence has no age-based expiry; current revision, rather than elapsed age, defines freshness.

An actual adapter call for the isolated standard test VIN 1HGCM82633A004352 was attempted. It failed with WinError 10061 / URLError (connection refused), converted to VinUnavailable. That earlier restricted-environment failure remains historical evidence; the developer subsequently supplied the successful external live test below. No actual browser approval is claimed. Provider documentation retrieval through the web tool does not prove backend network connectivity.

### Developer-supplied successful live API test (2026-12-04)

**Passed ? executed outside this restricted environment by the developer, not by this agent.** Developer-reported actual result:

| Field | Actual result |
| --- | --- |
| Provider | NHTSA vPIC |
| VIN | 1HGCM82633A004352 |
| Make | HONDA |
| Model | Accord |
| Model year | 2003 |
| Manufacturing year | None |

This satisfies live provider success evidence. It does not establish a browser VIN import, stored application evidence, administrator approval, or manufacturing-year verification. No supplied response was inserted into application records or substituted for a live browser lookup.

## Browser testing

Attempted browser inventory: browser host unavailable, no connected browsers. Attempted native existing Chrome window: tool returned 'Computer Use was not approved to use Google Chrome'. No browser forms, uploads or navigation were executed. API integration fallback ran in isolated database/media, including persistence, multipart, CSRF, permissions, auction selection/publication and image serving.

Follow-up on 2026-12-04: browser inventory again returned no connected browsers and `The browser access host is unavailable`. Selecting the observed existing Chrome window returned `Computer Use was not approved to use Google Chrome`. Chrome access was requested from the user; no permission bypass was attempted. No browser acceptance steps or isolated browser records were created in this follow-up.

Outstanding: all browser-column checks above, keyboard/focus/modal behavior, desktop/mobile layout, real frontend error presentation, session transitions and live administrator lookup through the application. Tool denial was not bypassed. Existing browser sessions and teammates' records were not modified.

## Confirmed bugs fixed in this review

1. Description documented as optional but serializer required it: added required=False/default empty string; API omission regression passes.
2. Missing physical image raised FileNotFoundError/500: now returns an explicit 404; regression deletes only temporary test media and checks response.
3. Truncated HTTP responses could escape VIN provider error translation: catch HTTPException (including IncompleteRead), plus numeric overflow; network/truncation regression confirms controlled 502 and no evidence/status mutation.

Six new tests added: optional description, missing image, provider transport failures, provider invalid payload matrix, CSRF JSON/multipart/origin, auction API selection/publication/photos. Other evidence comes from the existing 17 vehicle tests and 25 shared subsystem tests.

## Concurrency and operational limits

Mutation services use atomic transactions and auction-before-vehicle locking; current verification is reloaded before publish. Evidence is rechecked after the external lookup. SQLite sequential tests do not establish cross-process race safety. PostgreSQL multi-auction lock contention/deadlocks, upload/delete/publish races and deployed storage outages were not stress-tested. Conflicts map to 409, but some database operational faults are broadly reported as conflicts.

Photo cleanup is durable after committed deletion. Abrupt termination or an enclosing transaction rollback after a successful filesystem upload can orphan files; filesystem and database are not one transaction. Retry queue recovery is tested, crash reconciliation is not. List endpoints are unpaginated and serialize related records repeatedly; large-data performance is unmeasured. These are documented operational risks, not proven test failures.

## Files changed

This QA changed only:

- backend/apps/vehicles/serializers.py
- backend/apps/vehicles/views.py
- backend/integrations/vin_api.py
- backend/apps/vehicles/tests/test_management.py
- VEHICLE_QA_REPORT.md

Pre-existing feature changes reviewed: backend/apps/vehicles/{admin.py,apps.py,models.py,serializers.py,services.py,urls.py,views.py,signals.py}, migration 0003, management package/cleanup command, vehicle tests; backend/integrations/vin_api.py; backend/apps/auctions/{services.py,views.py}; backend/config/{settings.py,urls.py}; backend/requirements.txt; frontend/src/app/App.tsx; frontend/src/services/apiClient.ts; vehicle workspace/API/form/photo/details/MyVehicles files; administrator PendingVerificationsPage/VerificationDetailsPage; auction module/API types; VEHICLE_MANAGEMENT.md. Untracked feature files must be included in the eventual PR. Generated frontend dist is not part of the tracked diff.

No unnecessary rewrite of bidding, payments, support or viewing implementations was found. Shared integration edits warrant teammate review before merging. Existing prototype data elsewhere remains outside Vehicle Management.

## Follow-up review (2026-12-04)

Reviewed tracked diffs and all ten untracked paths, including both documentation files, migration 0003, cleanup package/command, signals, tests and new frontend components. Targeted credential-pattern review found no introduced credentials; CSRF test tokens are obtained at runtime. No .env, database, media, virtual environment, node_modules or build output is included in the changed/untracked inventory. This is a manual review, not exhaustive secret-scanner certification.

Migration 0003 covers the added models, fields and primary-photo constraint; the rerun migration consistency check reports no changes detected. Shared auction/session/navigation modifications remain within vehicle integration scope. No additional confirmed functional bug was established in this follow-up; no working functionality was rewritten. Only this report was edited during the follow-up. MagicDraw was not opened or modified. No commit, push or merge was performed.

Follow-up automated results: Django system check passed; migration consistency passed; frontend typecheck and production build passed (55 modules, 191 ms). Full backend suite rerun: **48 tests passed in 29.172 seconds**, using the isolated test database and temporary media. These remain automated evidence, not browser acceptance.

## Final verdict

**NOT READY for a pull request under the requested acceptance criteria.** Developer-supplied live provider testing passed. Browser end-to-end acceptance, administrator import/approval through the UI and current remote integration review remain blocked/unverified. All required automated checks currently pass, with 48 backend tests and successful frontend typecheck/build. Once browser access and Git fetch permissions are available, complete the outstanding browser checks and review current origin/main before reassessing PR readiness; do not describe them as passed based on automated mocks or source inspection.

Developer follow-up: Git fetch succeeded. HEAD contains all fetched origin/main commits. Git diff --check passed. Browser acceptance testing remains outstanding.

## PR #3 teammate review correction (2026-12-04)

The preceding QA entries and findings are historical and remain preserved. This follow-up implements the missing rejection-reason requirement on feature/vehicle-management without replacing the subsystem. Added Vehicle.verification_rejection_reason (2000 characters, default empty string) and additive migration 0004_vehicle_verification_rejection_reason after 0003. No existing migration was edited, no legacy reason was invented, and the existing database was not migrated, reset, deleted or seeded.

Administrator rejection now validates a trimmed, nonblank string and atomically saves the reason/status. Failed validation preserves state; rejection still requires no VIN import. Approval clears the previous reason. Actual permitted seller edits reset pending and clear the reason; no-op edits preserve it. Seller reason injection remains rejected. Owner/staff responses include the saved reason; public and other-user vehicle/auction payloads omit it. The existing administrator workspace adds a labeled textarea, disabled blank/busy rejection, request payload and state cleanup, and retains text on failed submission. Rejected details display the authorized saved reason.

### New automated evidence

Updated the existing successful rejection test to supply a reason; no tests were removed. Added six regression test methods covering missing/empty/whitespace/non-string/overlength reasons through HTTP 400, unchanged rejected and pending state on failure, trimming/persistence, owner/staff retrieval, other-user denial, public list/detail/auction privacy, seller rejection and create/edit injection denial, approval clearing, edit clearing/no-op preservation and rejected publication denial. Exact 2000-character input is accepted in the publication regression. These use isolated Django test records/database and existing temporary media setup; VIN approval tests use mocked provider evidence.

| Current correction check | Actual result |
| --- | --- |
| manage.py makemigrations vehicles | Generated additive 0004; follow-up run: no changes detected |
| manage.py check | Passed, no issues |
| manage.py makemigrations --check --dry-run | Passed, no changes detected |
| manage.py test | **54 passed in 14.697 seconds: 29 vehicle tests and 25 existing account/auction/payment tests** |
| npm.cmd run typecheck | Passed, tsc --noEmit |
| npm.cmd run build | Passed, 55 modules |
| git diff --check | Passed |

### Live API and browser evidence

No new live external API test was performed during this correction. The earlier developer-supplied successful NHTSA vPIC test remains the live provider evidence; automated HTTP tests above use Django's test client and do not establish live browser behavior.

Browser inventory was checked once during this correction: no connected browsers, with error `The browser access host is unavailable`. No unavailable browser tool was repeatedly retried, no browser sessions were changed, and no browser acceptance check passed or failed. The earlier native Chrome approval denial remains historical; it was not bypassed.

Still unperformed: blank-reason rejection disabled in the rendered UI, valid rejection through the UI, persistence after browser refresh, seller viewing the saved reason, seller correction/resubmission and successful administrator verification through the UI. All earlier browser checks, including uploads, navigation, modal/focus behavior and responsive layout, remain outstanding. Automated persistence/permission/workflow results do not replace these checks.

### Current handoff

No automated failures remain. Browser acceptance remains blocked by unavailable browser access. Migration 0004 must be applied through the normal development/deployment process before running the updated application against the existing database. No commit, push, merge, GitHub comment/PR creation, MagicDraw edit or unrelated subsystem change was performed. Earlier review limitations remain as recorded above; the previous final verdict is historical and is not a claim that browser acceptance has since passed.

## Actual headed browser acceptance — 2026-12-04

**Verdict: core functional workflows PASS; full acceptance withheld for two accessibility defects.** Browser acceptance is no longer blocked. No application source changes were made in this run. The defects below need a separate approved fix. This is local development acceptance, not production, cross-browser or comprehensive accessibility certification.

### Environment and evidence boundary

Read README.md, VEHICLE_MANAGEMENT.md, this report and AUCTION_MANAGEMENT.md. Branch: `feature/vehicle-management`. The working tree was initially clean. Browser host inventory returned no connected browsers and `The browser access host is unavailable`; the unrelated personal Chrome window was not selected or accessed. Following approval, installed Playwright separately in `.qa-browser/tools`, downloaded Chromium 159.0.8154.6 there, and launched headed Chromium with an isolated profile/context. CDP attachment timed out both inside and outside the sandbox; direct Playwright launch worked. The interrupted interactive driver was replaced with a local-only Playwright driver. Locator timeouts caused by premature reads, incorrect expected button names, and selecting the wrong list item were corrected by observing rendered controls; they are automation errors, not application failures.

No listeners were detected on 8000/5173 at preparation. Started Django on 127.0.0.1:8000, Vite at localhost:5173 and the auction lifecycle worker. Used `.qa-browser/qa_settings.py`, `.qa-browser/qa.sqlite3` and `.qa-browser/media`; applied all migrations including 0004 only to this fresh QA database. Existing database/media were neither reset nor seeded. The existing Vite proxy already targets port 8000, so application configuration needed no edit. Three dedicated seller/admin/second accounts use `example.test` addresses and randomly generated local-only passwords. No real credentials, payments or bids were used.

All form, upload, navigation, rejection, approval and publication actions below were performed against the actual rendered application. Permission/protection probes explicitly identified as browser HTTP used `fetch` from the authenticated QA browser with its normal CSRF/session handling; they are not frontend button interactions. ORM/filesystem reads supplement browser deletion/persistence evidence. No Django unit tests, frontend builds or typechecks were rerun as substitutes for these actions. Earlier 54-test/29-vehicle results remain separate historical automated evidence.

Artifacts are untracked in `.qa-browser/`, separate from application dependencies. This directory also contains the isolated database/media and local QA account file; do not commit it. Network status evidence: `.qa-browser/browser-network.json`; captured JavaScript exceptions: `.qa-browser/browser-errors.json` (empty array). Screenshots below are local artifacts, not externally uploaded.

### Actions, expectations and observed results

| Browser test / actions actually performed | Expected | Observed | Result / evidence |
| --- | --- | --- | --- |
| Seller signed in; My vehicles > Add vehicle | Empty shared vehicle form | Make, model, manufacturing year, VIN and description all empty | PASS |
| Submitted empty form; subsequently omitted model, year and VIN individually | Required identity fields blocked | Native `Please fill out this field` validation for each field | PASS |
| Entered year 1800, then 2027 | Reject years outside 1886–2026 | Native lower/upper range messages; no creation | PASS |
| Submitted `BADVIN`, later a 17-character VIN ending in I | Reject invalid length/alphabet | HTTP 400; visible VIN validation message, wrapped in raw JSON | PASS validation; presentation issue below; [13](.qa-browser/13-invalid-vin.png) |
| Saved Honda / Accord / 2003 / `1HGCM82633A004352` / `Lab 4 browser acceptance test` | Create pending vehicle with success feedback | Vehicle 1 created, PENDING, correct identity/description. Save feedback `Vehicle saved; pending verification.` was observed on subsequent vehicle saves | PASS; [01](.qa-browser/01-created.png). Initial save toast was not captured; initial-specific toast observation NOT TESTED |
| Reloaded browser; reopened My vehicles and its View vehicle button | Persist after refresh and appear in list | Same Honda present and pending | PASS |
| Opened Edit vehicle | Prefill existing values | Honda, Accord, 2003, VIN and original description prefilled | PASS |
| Changed description, saved; later reloaded and reopened | Persist edit | `Edited browser acceptance description` remained | PASS |
| Changed description to `UNSAVED CANCEL CHECK`; Cancel; reopened | Discard unsaved edit | Saved description remained; Cancel returned to list | PASS |
| Compared Add/Edit fields and actions | Same form | Same five labeled controls and Save vehicle/Cancel actions; supplemental source read confirms both render VehicleForm | PASS; UI plus source confirmation |
| Generated three valid 640×400 PNGs; selected all via actual file input | Multipart upload and display | Three images uploaded; all gallery/editor images loaded with natural width > 0 | PASS |
| Edited captions/order, saved; selected a different primary; removed one image; refreshed | Persist metadata, ordering, primary and removal | Remaining photo 3 order 2, photo 2 order 7 with `QA retained photograph`, photo 2 primary; removed photo 1 absent | PASS; [02](.qa-browser/02-photo-edit.png), [03](.qa-browser/03-mobile.png), [04](.qa-browser/04-desktop.png) |
| Selected fake PNG text content through browser file input | Reject invalid file | HTTP 400; `Use valid JPEG, PNG or WebP images...`; image count unchanged | PASS; raw JSON presentation issue below |
| Read isolated media directory and remaining photo rows after individual removal | Remove physical file as well as row | Exactly the surviving Honda files remained before later private QA upload; no removed-photo orphan | PASS; supplementary filesystem/ORM verification |
| Inspected details and used Back to list | Correct make/model/year/VIN/description/status/gallery/navigation | All correct across pending, rejected and verified transitions; Back returned to My vehicles | PASS |
| Rendered at 1440×1000 and 390×844; inspected screenshots | Usable desktop/mobile display | Fields/photos/actions fit; mobile document width 390 equals viewport, no horizontal overflow | PASS limited visual check; [03](.qa-browser/03-mobile.png), [04](.qa-browser/04-desktop.png) |
| Inspected labels; Tab to edit; opened mobile navigation | Accessible controls | Form labels and keyboard edit control usable; mobile menu icon has no accessible name | FAIL accessibility; [16](.qa-browser/16-mobile-navigation.png) |
| Created separate disposable Honda vehicle 2; uploaded PNG | Dedicated deletable QA record with photo | Pending disposable vehicle and photo 4 created | PASS |
| Opened Delete; Keep vehicle, Escape, Close separately | No deletion/change | Dialog closed each time; vehicle and photo remained | PASS |
| Opened Delete; traversed Tab/Shift+Tab; Escape | Trap focus and restore trigger | Close → Keep → Confirm → Close; reverse wrap worked; Escape restored Delete vehicle focus | PASS keyboard; [15](.qa-browser/15-delete-keyboard.png) uses later private QA vehicle without deleting it |
| Inspected delete dialog accessibility attributes | Named modal dialog | role=dialog and aria-modal=true, but no aria-label/aria-labelledby | FAIL accessibility |
| Confirmed disposable vehicle deletion | Remove list entry, vehicle/photo records and physical file | DELETE 200; list only retained Accord; vehicle 2 absent, zero associated photos, photo 4 file absent, cleanup queue empty | PASS; [05](.qa-browser/05-deleted.png), supplementary ORM/filesystem reads |
| Signed out; signed in as QA administrator; opened real pending queue and Honda | Administrator sees submitted record | Correct pending Honda, description and photographs | PASS |
| Clicked Import VIN information before backend permission restart | Handle unavailable provider safely | HTTP 502, visible controlled provider error, no approval/evidence | PASS error handling; [06](.qa-browser/06-vin-import.png). This was not a successful live import |
| After correcting/re-submitting Honda, clicked Import VIN information again using restarted isolated backend | Actual live NHTSA result stored/displayed | HTTP 200; evidence 1, provider NHTSA vPIC, HONDA / Accord / model year 2003 / manufacturing_year null | PASS LIVE THROUGH UI; [10](.qa-browser/10-vin-success.png) |
| Inspected manufacturing-year text and approval state | Do not equate model year with manufacturing year | Explicit limitation and separate review checkbox; approval disabled until checked | PASS |
| Inspected rejection textarea; empty then whitespace-only | Visible reason; reject disabled without meaningful text | Labeled 2000-character textarea visible; Reject disabled for both | PASS |
| Entered `Submitted vehicle information requires correction.`; Reject verification | Persist reason and rejected state | HTTP 200; `Vehicle rejected.` feedback | PASS; [07](.qa-browser/07-rejected-admin.png) |
| Seller signed in; opened rejected Honda; refreshed and reopened | Owner sees persistent rejection reason | REJECTED and exact reason visible before/after refresh | PASS; [08](.qa-browser/08-rejection-seller.png) |
| Seller changed description to `Corrected description after administrator rejection`; saved | Return to pending and clear old reason | PENDING; reason no longer displayed; final ORM confirms empty reason | PASS |
| Administrator imported live VIN after correction; checked separate year review; left reason empty; approved | Approval needs valid evidence/year review, no rejection reason | Approve enabled with blank reason after review; POST 200; verified Honda subsequently visible to seller | PASS |
| Seller selected pending Honda in real auction form, set EUR 1000 / increment 50 and future start/end; saved draft | Persist draft using real vehicle | Auction 1 created; actual Honda details/gallery shown | PASS |
| Opened Publish > Confirm publication while vehicle pending | Block unverified publication | HTTP 400, `The vehicle must be verified before publication.` | PASS; [09](.qa-browser/09-unverified-publish.png) |
| After approval inspected Create draft vehicle selector; cancelled | Verified Honda available in real selector | `2003 Honda Accord (verified)` option; separate private pending vehicle also listed appropriately | PASS |
| Reopened auction 1; Publish > Confirm publication after approval | Publish with valid dates/prices | HTTP 200; SCHEDULED; database status scheduled | PASS |
| Opened public Auctions and actual details as second user and signed-out visitor | Public real vehicle content/photos | Correct Honda/VIN/description/prices; both images loaded; scheduled auction visible | PASS; [12](.qa-browser/12-public-auction.png), [14](.qa-browser/14-anonymous-auction.png) |
| Seller opened published Honda | Prevent content mutation through UI | Edit/Delete/photo editor controls absent | PASS; [11](.qa-browser/11-protected-vehicle.png) |
| Browser HTTP: valid full PUT, confirmed DELETE, photo caption PATCH against published Honda | Server also blocks mutation/deletion | All HTTP 400 with explicit publication/history or auction-reference protection; stored data unchanged | PASS; HTTP checks from real seller browser |
| Created separate private vehicle 3/photo 5; administrator rejected with private QA reason; second user signed in | Private fixture for permission checks | Real rejected private record/photo/reason exists, confirmed by ORM | PASS fixture preparation |
| Second-user browser HTTP GET private vehicle 3 and real photo 5 | Deny private content/reason/image | Both HTTP 404; denial bodies contain no private reason | PASS; browser HTTP |
| Second user inspected navigation and requested pending queue | No ordinary-user verification interface/access | Verification navigation absent; pending API HTTP 403 | PASS; UI and browser HTTP |
| Second-user browser HTTP attempted approve and reject private vehicle | Deny ordinary-user decisions | Both HTTP 403; private vehicle remains rejected with original reason | PASS; browser HTTP and supplementary ORM read |
| Second-user browser HTTP read public vehicle list | Private record/reason not exposed | Only published Honda returned; rejection-reason property omitted; private vehicle absent | PASS; browser HTTP |
| Captured pageerror events during completed main session | No uncaught frontend exceptions | Empty error array; expected validation/protection/auth failures as above | PASS; `.qa-browser/browser-errors.json` |

### Findings and proposed fixes (not applied)

1. **Delete modal has no accessible name — FAIL.** Reproduce: seller opens an editable private vehicle, clicks Delete vehicle, inspects the rendered `[role="dialog"]`. It has `aria-modal="true"` but neither `aria-label` nor `aria-labelledby`; the visible `Delete vehicle?` heading is not programmatically connected. Keyboard trapping and restoration passed. Proposed fix: give the dialog heading an ID and use `aria-labelledby` on the dialog; consider `aria-describedby` for the warning. Evidence: `.qa-browser/15-delete-keyboard.png` and actual DOM attribute inspection.
2. **Mobile menu button is unnamed — FAIL.** Reproduce: viewport 390×844, inspect/click `button.mobile-toggle`. Its SVG is aria-hidden and button text, title and aria-label are empty. Menu opens visually, but the control has no accessible name. Proposed fix: add a descriptive `aria-label`, `aria-expanded` and `aria-controls` tied to the navigation region. This is shared navigation, not a vehicle persistence failure. Evidence: `.qa-browser/16-mobile-navigation.png` and actual DOM inspection.
3. **Validation responses render as raw JSON — presentation issue.** Reproduce: Add vehicle with a short VIN or a 17-character VIN containing I; Save. The page shows `{"detail":{"vin":[...]}}`. Uploading a fake PNG similarly shows a JSON `detail` wrapper. Validation itself correctly blocks the operation. Proposed fix: normalize field errors into readable field-level/summary text in the frontend API error handling; retain the entered data. Evidence: `.qa-browser/13-invalid-vin.png` and observed browser response text.

The first live import failed while the original QA backend was running under the earlier restricted environment. A fresh process under updated permissions decoded successfully; after restarting only this isolated backend, the UI import passed. This points to an environment/process restriction; the exact transport failure was not independently isolated. One sign-out attempted during that restart did not complete and was retried after service availability. No external result was mocked or inserted to obtain approval. NHTSA supplies model year here, not manufacturing year. The separate review checkbox was exercised as workflow acknowledgement; it is not documentary proof of the test VIN's manufacturing date.

### Remaining limits and retained state

The initial Honda creation toast was not captured, although identical save feedback was observed in subsequent creations/edits. Full screen-reader testing, contrast measurement, all image type/size boundaries, provider outage recovery beyond the observed failure/retry, and other browser engines were NOT TESTED. No claim is made for those checks. No functional failure was established in the requested create/edit/photo/delete/rejection/verification/auction/permission workflows. The accessibility failures prevent an unqualified acceptance verdict.

Retained isolated state: seller vehicle 1 verified with two photographs; auction 1 scheduled; vehicle 3 privately rejected with one photograph; deleted vehicle 2/photo 4 absent. The second account owns no vehicle. VIN evidence count 1. QA records are local disposable records only; no existing project data was changed. No source fixes, commits, pushes, merges, GitHub actions, payments, bids or MagicDraw changes were performed.

At completion the temporary QA browser drivers/browsers, isolated Django backend, lifecycle worker and Vite process were stopped. The database, media, tooling, logs and 17 acceptance screenshots remain in `.qa-browser/` for review. `git diff --check` passed; the only tracked modification is this report.

## Targeted fixes and actual verification — 2026-12-04

**Final acceptance verdict: PASS for this requested local browser acceptance scope.** All three findings above are resolved. No remaining failure was observed in the requested checks. This verdict does not extend to production readiness, other browser engines, full assistive-technology certification or payment-provider transactions.

### Minimal implementation

- `frontend/src/components/ui/index.tsx`: shared Modal creates a stable unique heading ID with React useId and references it through aria-labelledby. Existing close behavior and vehicle keyboard/focus code were left intact.
- `frontend/src/app/App.tsx`: mobile button names are `Open navigation menu` and `Close navigation menu`, selected from existing state. aria-expanded uses the same state and aria-controls references the navigation ID. Existing toggle and go/navigation behavior were preserved.
- `frontend/src/services/apiClient.ts`: recursive formatter turns strings, arrays and nested field errors into readable messages with field paths. Generic detail/message/error/non_field_errors wrappers do not obscure the message; sibling information is retained. Empty/unusable JSON and non-JSON failures fall back to the existing HTTP status message. Requests, credentials, CSRF, JSON/FormData handling, non-success rejection, success JSON and 204 behavior remain unchanged.

No backend code, models, migrations, dependency manifests, lockfiles, styles or unrelated components were changed. The previous report changes were retained. No staging, commit, push, merge, GitHub action or MagicDraw operation occurred.

### Required automated checks actually executed after the source changes

| Check | Actual result |
| --- | --- |
| backend `.venv/Scripts/python.exe manage.py check` | PASS, no issues |
| backend `.venv/Scripts/python.exe manage.py test` | PASS, all **54 tests in 16.027 seconds**; test database created/destroyed |
| backend `.venv/Scripts/python.exe manage.py makemigrations --check --dry-run` | PASS, no changes detected |
| frontend `npm.cmd run typecheck` | PASS, tsc --noEmit |
| frontend `npm.cmd run build` | PASS, 55 modules, Vite build completed |
| `git diff --check` | PASS |

The first backend command used the wrong relative interpreter path and did not execute; the corrected commands above all completed. No subsequent source changes invalidated these checks. Tests used Django's test database; migration consistency was a dry run. Existing development data was not reset or migrated.

### Reused headed-browser environment and actual results

Reused the existing `.qa-browser/` Playwright/Chromium installation, QA settings/database/media, generated image files and dedicated accounts. Preserved all previous artifacts. Restarted only the temporary local Django, Vite, lifecycle worker and headed browser driver. New work used dedicated vehicle 4 and disposable vehicle 5. Existing private QA vehicle 3 was used only for a non-destructive final dialog accessibility snapshot. Application interactions used real frontend forms/API endpoints unless explicitly identified as formatter fixtures or browser-module calls below.

| Actions actually performed | Expected | Observed | Result / evidence |
| --- | --- | --- | --- |
| At 390×844, opened and closed mobile menu; reopened then clicked navigation links | Accessible label and expanded state follow menu; link navigation closes it | Closed: `Open navigation menu`, aria-expanded=false; open: `Close navigation menu`, aria-expanded=true. aria-controls resolves to main-navigation. Toggle and Vehicles/My auctions links worked; state returned to closed after navigation | PASS; [closed](.qa-browser/fix-01-mobile-closed.png), [open](.qa-browser/fix-02-mobile-open.png), [authenticated menu](.qa-browser/fix-12-mobile-labelled.png) |
| Opened Delete vehicle and queried dialog by accessible name | Named dialog | `getByRole('dialog', {name:'Delete vehicle?'})` found the dialog; heading ID connected through aria-labelledby | PASS; [dialog](.qa-browser/fix-05-named-dialog.png), `.qa-browser/fix-dialog-accessibility.txt` |
| In named dialog, Tab/Shift+Tab; Escape | Preserve focus trapping/restoration | Initial Close focus; Tab Keep → Confirm → Close; reverse wrap to Confirm; Escape closed dialog and restored Delete vehicle focus | PASS; assertions in `.qa-browser/fix-seller-smoke.js` and successful seller results |
| Reopened dialog, Keep vehicle; reopened, Close | Keep content unchanged | Both dismissals worked; vehicle/photo remained and were reopened after refresh | PASS |
| Submitted invalid login, then signed in correctly | Preserve authentication errors/success | Live invalid login HTTP 401 with `Invalid email or password.`; correct credentials signed in | PASS, actual UI and backend |
| Opened Add vehicle | Empty form | All five controls empty | PASS |
| Submitted empty required Make; years 1800/2027 | Preserve native validation | Missing value, rangeUnderflow and rangeOverflow checks passed | PASS |
| Submitted BADVIN and 17-character VIN ending I | Reject invalid VIN with readable field information | Both live HTTP 400. UI displayed `Vin: VIN must contain 17 letters/digits, excluding I, O and Q.` without JSON braces; form values retained | PASS; [VIN error](.qa-browser/fix-03-readable-vin.png) |
| Added Honda Accord 2003 with standard QA VIN/description | Create actual pending vehicle | Vehicle 4 persisted as pending | PASS |
| Opened Edit; checked prefill; saved edited description | Shared form prefill and persistence | Description prefilled and updated to `Corrected UI smoke edited description` | PASS |
| Entered UNSAVED description; Cancel; reopened | Cancel without save | Edited saved description remained | PASS |
| Uploaded two real PNG files through actual browser file input | Store/render multiple photos | Photos 6/7 created; editor/gallery rendered | PASS |
| Saved caption/order, changed primary, removed one photo | Persist photo mutations | Surviving photo 6 caption `Corrected QA caption`, order 7, primary true; photo 7 removed | PASS |
| Selected fake PNG text content through real file input | Readable invalid-file error | HTTP 400; UI showed `Use valid JPEG, PNG or WebP images...` without JSON wrappers; useful backend text retained | PASS; [upload error](.qa-browser/fix-04-readable-upload.png) |
| Reloaded and reopened vehicle 4 | Persist details/photos | Saved description, caption, order and primary remained; actual image decoded with naturalWidth > 0 | PASS; [persisted details](.qa-browser/fix-06-persisted-vehicle.png) |
| Created disposable vehicle 5, uploaded photo 8, confirmed named delete dialog | Delete actual QA record/photo/file | DELETE 200, list entry gone. Supplementary ORM/filesystem comparison exactly matched pre-test vehicle IDs, photo IDs and all media filenames | PASS; [deleted list](.qa-browser/fix-07-deleted.png), `.qa-browser/fix-delete-storage-result.txt` |
| Administrator opened pending vehicle 4; empty and whitespace reason; then valid rejection | Preserve mandatory reason | Empty/spaces disabled Reject. Entered `Correct the QA description after accessibility fixes.`; actual rejection HTTP 200 | PASS; [admin reason](.qa-browser/fix-08-admin-reason.png) |
| Seller reopened rejected vehicle, reloaded and reopened again | Persistent authorized reason | Exact reason visible before/after refresh | PASS; [owner reason](.qa-browser/fix-09-owner-rejected.png) |
| Seller edited description and saved | Clear rejection and resubmit pending | New `Final corrected accessibility QA description`; old reason disappeared; subsequent admin pending queue contained vehicle 4 | PASS |
| Created real auction draft for pending vehicle 4; attempted publication | Preserve shared Auction Management error handling | Auction 2 saved; publish HTTP 400, readable `The vehicle must be verified before publication.` | PASS; [auction error](.qa-browser/fix-10-auction-readable-error.png) |
| Administrator imported VIN through real button | Live import works | HTTP 200, evidence 2: NHTSA vPIC / HONDA / Accord / model year 2003 / manufacturing_year null | PASS LIVE; [VIN review](.qa-browser/fix-11-live-vin-approval.png) |
| Checked year-review requirement; approved with blank rejection reason | Separate year review; no reason needed for approval | Approval disabled before year review; enabled after checkbox; actual approval HTTP 200 with reason empty | PASS |
| Seller confirmed auction 2 publication after approval | Shared client handles successful publication | HTTP 200, scheduled auction; draft edit control absent | PASS |
| Seller reopened published vehicle | Preserve mutation protection | Vehicle Edit/Delete controls absent | PASS |
| Signed out; opened public catalogue/details | Real public details/gallery and auth transitions work | Actual vehicle 4 description/photo rendered, image decoded, scheduled auction shown | PASS; [public regression](.qa-browser/fix-13-public-regression.png) |
| Browser imported actual shared authApi, auctionApi and paymentsApi; made live requests | Shared-client compatibility beyond vehicles | Session returned current user; public auction list loaded; payment history loaded. Empty billing input rejected with `Full name is required.`; dedicated QA billing create/edit returned expected data; delete returned undefined on 204 and item disappeared | PASS; live browser-module API calls, not payment UI clicks; `.qa-browser/fix-compat-admin-results.json` |
| Eight isolated browser-routed error fixtures through real apiRequest | Handle nested field maps, arrays, string bodies, generic wrappers, extra useful fields, null/empty payloads | All exact expected readable messages matched; nested paths and both messages in arrays retained; sibling retry_after retained | PASS synthetic formatter coverage; `.qa-browser/fix-client-check.js`, `.qa-browser/fix-client-results.json` |
| Non-JSON failure fixtures for HTTP 401/403/500; successful 204 fixture | Preserve failure fallback and empty success | Rejected with HTTP status messages; 204 returned undefined | PASS synthetic HTTP compatibility coverage; separate from live tests |
| Captured frontend pageerror events | No uncaught application JavaScript failures | Empty array | PASS; `.qa-browser/fix-browser-errors.json` |

Screenshots demonstrate rendered state; accessibility names/states are additionally recorded in `.qa-browser/fix-dialog-accessibility.txt`, `.qa-browser/fix-mobile-open-accessibility.txt` and `.qa-browser/fix-mobile-closed-accessibility.txt`. New network evidence is `.qa-browser/fix-browser-network.json`; it includes intentionally rejected requests and clearly named synthetic `qa-client-check` fixtures. All such routes were removed before live application checks. No VIN response was mocked or inserted.

Automation corrections: invalid login correctly returns 401, not the driver's initial expected 400; the login message is not a role=alert element. An attempted file selection before the newly saved page became enabled was retried after waiting for readiness. The driver initially used the wrong auction-module export/path; corrected to the actual auctionApi export. A final modal snapshot initially targeted a vehicle already linked to a draft auction (correctly not deletable); switched to the separate private QA record. These driver failures were corrected and the affected checks completed; they were not treated as application passes until observed. Full logs/results remain in the untracked QA directory.

### Final scope, retained state and limits

All six Vehicle Management use cases were smoke-tested again: add, edit, photos, view, confirmed deletion and administrator VIN verification. All three requested defects now pass. Earlier successful permission checks remain historical evidence and were not claimed as newly rerun cross-user security tests. Full screen-reader testing, other browser engines, production concurrency/storage behavior, live Stripe checkout/webhooks and actual bidding were NOT TESTED in this fix run. No money or bid was submitted. Manufacturing year was separately acknowledged in the workflow; the provider supplies model year, not documentary manufacturing-date evidence.

Retained additions are isolated vehicle 4 (verified, photo 6), evidence 2 and scheduled auction 2. Disposable vehicle 5/photo 8 are gone. The dedicated billing row was soft-deleted through the actual API. Previous QA accounts/data/artifacts remain intact. No existing application data was deleted. `.qa-browser/` remains entirely untracked and unstaged, including its credentials, database, media, logs, driver code and 13 new screenshots.

Temporary headed browser/driver, isolated Django backend, lifecycle worker and Vite were stopped after verification. Final listener inspection found none on QA ports 8000, 5173 or 9333. `git diff --check` passed and the staging area is empty. Only the three targeted frontend source files and this report are modified among tracked files.
