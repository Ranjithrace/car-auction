# Vehicle Management final QA

Review date: 2026-12-04. Verdict: **NOT READY** for final acceptance. Automated checks pass after fixes, but the developer-supplied live VIN test passed, while browser acceptance remains unverified. These are validation blockers, not known failures of the six implemented workflows.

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
