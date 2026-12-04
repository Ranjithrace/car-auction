# Vehicle Management

Implemented on feature/vehicle-management. No commit, push, MagicDraw changes or payment/bidding replacement.

## Six use cases

1. Add: My vehicles uses an empty VehicleForm. The API assigns the current seller and pending status. Make/model are required, manufacturing year is 1886 through the current year, VIN is normalized uppercase (17 characters, excluding I/O/Q). Description is optional, maximum 5,000 characters. Ownership/status injection is rejected.
2. Delete: the owner confirms deletion; Keep vehicle, Escape and close send no request. The API independently requires confirmed=true. Any auction reference, including a draft, blocks deletion. Eligible deletion cascades photo/evidence records and queues physical file cleanup after commit.
3. Edit: the same VehicleForm starts with existing values and updates the existing ID. Changes reset verification to pending, clear the previous rejection reason and increment revision. A no-op edit preserves the status and reason. Draft auction references allow edits. Any non-draft auction reference freezes all vehicle content and photographs, including cancelled/completed history.
4. Photos: a separate section uploads multiple real multipart images, edits captions/order, selects a primary image and removes photographs. Lower order comes first, ties use ID. First upload becomes primary; removing primary selects the first remaining photo. A database constraint prevents multiple primaries.
5. View: public Vehicles lists verified vehicles referenced by scheduled/active/completed/cancelled auctions. Owners inspect their own vehicles; administrators inspect all. Unpublished vehicles remain private even when verified. The same details/gallery component is used in actual auction details. Missing photos use neutral text.
6. Verification: administrators load real pending records, import external data, compare make/model/model year and review manufacturing year separately. Approval requires successful current-revision evidence and matching make/model (case insensitive). Rejection requires a nonblank administrator-provided reason, but no successful VIN import. Approval clears any previous rejection reason. Failed/incomplete requests never approve. Edits during or after import invalidate evidence.

## Models and migration

Existing Vehicle keeps ID, owner PROTECT FK, make, model, year and pending/verified/rejected status. Added vin, description, created_at, updated_at and revision. Legacy VIN defaults to blank; application submissions require valid VIN. Legacy creation timestamps represent migration time, not historical submission time.

VehiclePhoto has ID, vehicle CASCADE FK, ImageField, display_order, caption, is_primary and uploaded_at. URLs derive from stored images through an authorized endpoint. VinEvidence stores vehicle, revision, imported JSON and timestamp. PhotoCleanup stores durable cleanup tasks and errors independently of deleted records.

Additive migration 0003_photocleanup_vehicle_created_at_vehicle_description_and_more depends on existing 0002. It creates these supporting models, adds fields and conditional primary-photo uniqueness. Existing committed migrations are unchanged. Migration applied successfully to the existing local database; tests also create a fresh database.

## API and authorization

All paths start with /api/vehicles/. Errors use detail, including field-error objects.

| Path | Methods | Access / effect |
| --- | --- | --- |
| empty | GET | Public eligible list |
| mine/ | GET, POST | Regular session-authenticated seller list/create |
| id/ | GET | Public eligible, owner or administrator |
| id/ | PUT | Owner validated full-form update |
| id/ | DELETE | Owner, confirmed=true, no auction dependencies |
| id/photos/ | POST | Owner multipart images |
| id/photos/photo_id/ | PATCH | Owner caption, display_order, is_primary=true |
| id/photos/photo_id/ | DELETE | Owner removal and cleanup |
| id/photos/photo_id/image/ | GET | Same visibility as vehicle |
| pending/ | GET | Administrator pending list |
| id/vin-import/ | POST | Administrator, returns evidence ID/result |
| id/verification/ | POST | Administrator decision verified/rejected; approval also requires evidence_id and year_reviewed=true; rejection requires rejection_reason |

Existing session authentication and CSRF remain enabled. The API client detects FormData and lets the browser supply its multipart boundary. JSON requests retain existing behavior. Vite's existing /api proxy carries authenticated photo requests. No unrestricted media route is installed. Images use private/no-store caching. Production media storage must remain private.

Default Django admin Vehicle fields are read-only to prevent evidence bypass. Staff decisions use the verification UI/API. Direct ORM and seed writes remain trusted maintenance operations.

## Photograph decisions and cleanup

Implementation choices, not lecturer requirements: 10 images per vehicle, maximum 5 MB each, JPEG/PNG/WebP, dimensions 32–8000 pixels and maximum 24 megapixels. Pillow verifies and loads content; images are re-encoded as RGB JPEG to discard supplied metadata. UUID filenames do not include user paths. Conversion can alter quality, transparency and animation.

Deletion signals create cleanup tasks inside the database transaction. on_commit removes stored files and checks storage again. Storage failures retain the task/error and responses warn that cleanup needs retry. Retry through Django admin Photo cleanup action or:

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py cleanup_vehicle_photos
```

Tests execute callbacks and inspect temporary storage. The upload loop removes files if saving raises. Abrupt process termination between filesystem write and database commit can require operational storage reconciliation: filesystem and database cannot share an atomic commit. Do not wrap uploads in another transaction that later rolls back.

## VIN provider and limitations

VIN_PROVIDER defaults to nhtsa; unsupported configuration fails closed. The adapter uses a fixed HTTPS NHTSA vPIC DecodeVinValues endpoint, validated VIN, no redirects, an eight-second timeout and maximum 256 KiB response. Successful ErrorCode and populated make/model/model year are required. No credentials are needed. Network, timeout, malformed and incomplete responses produce errors.

Official documentation: [NHTSA vPIC API](https://vpic.nhtsa.dot.gov/api/). Model year is not manufacturing year. Administrators explicitly review manufacturing year separately. Coverage, provider limits and naming differences can prevent approval. Exact make/model comparison requires correcting incompatible submissions. VIN decoding is not proof of ownership, accident history or roadworthiness. Tests mock network requests; no invented external results or automatic verification. No demo VIN is asserted to represent actual seller ownership.

## Auction and payment integration

Read AUCTION_MANAGEMENT.md before integration. Existing auction vehicle selection already queries the owner's Vehicle rows. Publication still calls validate_vehicle; pending/rejected vehicles remain blocked. Publication now reloads the vehicle after locking, ensuring current verification is checked.

Vehicle mutation first writes related Auction versions, then writes/locks Vehicle and checks dependencies inside atomic(). The first SQL operation is a write, including without auctions, obtaining SQLite writer serialization before eligibility reads. This follows the auction lock order. Conflicts return retryable 409. PostgreSQL/live multiprocess stress testing remains separate; coursework uses SQLite.

Auction JSON adds an authorized vehicle payload, or null for private/unverified legacy details. Actual auction details reuse the gallery. No payment services, completed status, bid reader, price rules or cancellation behavior changed. Existing seed commands remain compatible with blank legacy VINs and trusted fixture verification states. Fixture verification does not establish a successful external lookup.

## PowerShell startup

Keep the existing database and .env. From repository root:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 8000
```

Second terminal:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Third terminal runs the existing auction lifecycle worker:

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py advance_auctions --watch
```

Open http://localhost:5173. Create staff using manage.py createsuperuser, following existing email-as-username login. Pillow 13.0.0 was already installed. An attempted narrower dependency installation found no package; final constraint Pillow>=11.3,<14 accepts the installed version.

## Browser demonstration and remaining checks

1. Sign in as seller, Add vehicle, verify empty fields, invalid VIN/year errors and persistent creation after refresh.
2. Edit and confirm existing values. Upload two photos separately; edit captions/order and primary, refresh. Inspect keyboard navigation and narrow-screen layout.
3. On a disposable vehicle upload photos, open Delete and Keep vehicle/Escape; confirm unchanged data. Repeat and confirm deletion; inspect physical storage cleanup.
4. As another seller/visitor, request private record and image URLs: both must fail. Unpublished vehicles must stay absent from public Vehicles.
5. As administrator open pending verification, import live VIN data, compare submission and review manufacturing year. Exercise failure, rejection, correction/resubmission and approval.
6. Create an auction draft. Publication must fail before verification and succeed afterwards when other conditions pass. Verify public photos/details, blocked edits after publication and blocked vehicle deletion with any auction reference.
7. Complete the existing auction/payment checklist separately, including live Stripe testing; Vehicle Management does not implement bidding.

Full interactive browser walkthrough, real-provider coverage, deployed storage outage recovery and cross-process concurrency stress tests remain manual checks. Build success alone does not establish visual acceptance.

## Observed automated checks

Migration applied successfully. Django check: no issues. Migration consistency: no changes detected. Full Django suite: 42 tests passed (17 vehicle tests plus all 25 existing account/auction/payment tests). Vehicle tests cover creation/validation/injection, permissions, confirmation semantics, database/file cleanup and failure retry, protected history, uploads/order/primary/captions, private images, multipart API, mocked provider success/failure, stale evidence, decisions and publication. Temporary media and executed transaction callbacks are used. No existing tests were removed. TypeScript checking and Vite production build passed. Final rerun results appear in the completion message.

## Changed files and shared review

Vehicle backend: models, serializers, services, views, URLs, apps, admin, new signals/migration/cleanup command/tests. VIN integration: integrations/vin_api.py. Vehicle frontend: API, VehiclesModule, VehicleForm, photo section and details. MyVehicles and administrator verification page exports point to the real shared workspace to avoid duplicate pages.

Shared changes: config/settings.py (private storage/provider), config/urls.py (routes), requirements.txt (Pillow), auction services (refresh after lock), auction views (authorized vehicle payload), actual frontend/src/app/App.tsx (real vehicle workspace), auction API types/module (gallery), apiClient.ts (multipart). Root frontend/src/App.tsx remains an unchanged entry re-export. Existing navigation types and Vite proxy already support these flows. Unrelated prototype home, bidding/watchlist, support and viewing screens remain teammates' scope.

## Laboratory defence and later MagicDraw updates

React interface -> shared session/CSRF API client -> Django view -> transactional service -> existing Vehicle/supporting models -> SQLite/private storage or external vPIC API. Responses update the interface; refresh reloads persistent records.

After integration, update MagicDraw relationships for VehiclePhoto, VinEvidence and PhotoCleanup, Vehicle revision/timestamps, authorization boundaries, verification decisions and post-commit cleanup. No MagicDraw file was modified. Coordinate conservative published-content freezing and public eligibility policy before merging. Only Vehicle Management is in scope.

## Teammate review correction: rejection reasons (2026-12-04)

Vehicle.verification_rejection_reason is a TextField with maximum length 2000, blank=True and default empty string. New additive migration 0004_vehicle_verification_rejection_reason depends on 0003. Existing migrations remain unchanged, and legacy rejected vehicles receive an empty string without invented reasons. This correction generated the migration but did not apply it to the existing database; apply it with the normal manage.py migrate deployment step.

POST /api/vehicles/id/verification/ accepts {"decision":"rejected","rejection_reason":"Correct the submitted VIN."}. The reason must be an actual string, trimmed and nonblank, at most 2000 characters after trimming. Missing, empty, whitespace-only, non-string or overlength reasons return HTTP 400. Validation and saving run inside the existing atomic transaction; failed requests preserve the previous status and reason. Rejection remains staff-only and does not require successful VIN import. Approval still requires current evidence and year review, and clears any previous reason.

Authorized owner/staff vehicle payloads include verification_rejection_reason; other users and public vehicle/auction payloads omit this private field. Ordinary seller create/edit requests reject both rejection_reason and verification_rejection_reason as unsupported input. A permitted actual seller edit clears the reason and resets verification to pending; an unchanged submission preserves both. Existing auction locking, ownership and published-history protections continue to apply.

In the administrator workspace (VehiclesModule, reexported by VerificationDetailsPage), enter the reason in the labeled 2000-character textarea before rejecting. The rejection button is disabled for blank/whitespace input and during requests. Approval does not need a reason. Failed submissions retain the entered text; changing vehicles, leaving the screen or changing workspace mode clears it. Rejected vehicle details show the saved reason to the owner and administrators. Sellers correct the vehicle through the existing edit workflow and submit it as pending for another review.
