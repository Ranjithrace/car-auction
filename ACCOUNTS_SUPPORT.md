# Accounts and Support

KTU Car Auction · Lab 4 · `feature/accounts-support`

## Use cases and API

All endpoints use Django session authentication. Mutations use the existing CSRF cookie and header contract. Guests receive a sign-in response. Staff can view and edit their own profile. Support endpoints are for regular buyer and seller accounts.

| Use case | Endpoint | Behavior |
| --- | --- | --- |
| View profile | `GET /api/accounts/profile/` | Loads the signed-in account and its profile fields. A legacy account with no extension returns an empty phone and a null update time. Reads do not create an extension. |
| Edit profile | `PUT /api/accounts/profile/` | Accepts `name`, `email` and `phone`. Returns the saved profile and existing session-shaped user identity so the header updates. |
| Create support request | `POST /api/support/requests/` | Accepts `subject` and `description`. The server assigns the owner and Open status and returns the saved request and ID. |
| View support requests | `GET /api/support/requests/`, `GET /api/support/requests/<id>/` | Lists the current account’s requests newest first. The detail endpoint checks ownership on each read and returns 404 for inaccessible or missing IDs. |
| Cancel support request | `POST /api/support/requests/<id>/cancel/` | Requires `{"confirmed": true}`. A conditional update checks owner and Open status in the write itself. The row stays in history with Cancelled status and both timestamps updated. A stale or non-Open request returns 409. |
| Start support chat | `GET /api/support/chat-widget/`, `GET /api/support/chat-context/` | Checks the regular-user session and prepares signed visitor context while loading the SDK. Checks widget availability before provider login, then confirms the app session and widget status before opening. Chat and offline messages are managed in tawk.to. Both endpoints send `Cache-Control: no-store`. |

Profile validation uses 1–150 characters for display name and a valid email of up to 150 characters. The optional phone accepts up to 32 characters with digits, spaces, parentheses, periods or hyphens, and an optional leading plus sign. Email is trimmed and lowercased as in signup. The save updates username and email together because sign-in uses the normalized email as username. The account ID, role, active flag, password hash and session stay intact. For a legacy account whose username differs from its email, saving establishes the submitted email as the username. An edited display name is stored in `first_name` using the signup convention. Existing first/last names are preserved when the displayed name is submitted unchanged.

Support inputs are trimmed and required. Subject and description limits are 200 and 5,000 characters, respectively. All lists include cancelled requests. Resolved is a supported display state for maintained records, without a customer resolution or reply action. Owners, IDs, statuses and timestamps are server controlled. The existing app navigation uses in-memory page state. Reopening Support after a reload retrieves the saved records, and selecting a row retrieves its details again. The profile keeps the Won auctions, Billing information and Payment history links for regular users.

Profile view, profile edit, request list and request details offer a retry when retrieval fails. Profile and creation forms take a snapshot of the entered values, block overlapping submits and disable their controls during the save. Validation errors leave the inputs in place. Cancellation also guards against a second confirmation while the request is pending. Long names, email addresses, subjects and descriptions wrap in their detail layouts. At narrow widths the header keeps the profile and sign-out controls within the viewport, and long request subjects use a smaller heading. The edit form exposes its email hint as a description. The header uses at most two initials and truncates its text label, while the profile shows the complete name. On narrow screens the request table can be scrolled with the keyboard or touch.

## Schema and model mapping

| Model | Table and fields |
| --- | --- |
| UserAccount | Existing `auth_user`, integer PK `id`. `email` and unique `username` provide email sign-in. `password` stores the Django password hash. `first_name` and `last_name` provide display name with username as fallback. `is_active` maps to status, `is_staff` to role, and `date_joined` to creation time. |
| AccountProfile | `accounts_accountprofile`, BigAutoField PK `id`, required unique FK `user_id` to `auth_user` with Django CASCADE. Optional phone is a non-null `varchar(32)` defaulting to empty. `updated_at` is a required datetime set on profile saves. An account without a profile row has no recorded update timestamp. |
| SupportRequest | `support_supportrequest`, BigAutoField PK `id`, required FK `owner_id` to `auth_user` with Django PROTECT. Required fields are subject `varchar(200)`, description text, status `varchar(9)`, and creation/update datetimes. `cancelled_at` is a nullable datetime. A database check requires it for Cancelled and keeps it null for Open or Resolved. UI identifiers use `SR-<id>`. |

The additive migrations are `accounts/0001_initial` and `support/0001_initial`. Each depends on the existing user model. There is no data migration or backfill. Django handles timezone-aware timestamps, and the request pages render them in the browser’s locale.

### Boundary, controller and entity mapping

- The profile boundary is `frontend/src/features/profile` with the Profile and Edit Profile pages and the profile API client. The Account controller is the profile endpoint and service under `backend/apps/accounts`, backed by Django User and AccountProfile.
- The support boundaries are the list, creation form, details, and native cancellation dialog under `frontend/src/features/support`. The Support request controller is the Django support views, serializers and service, backed by SupportRequest.
- The Support chat panel uses the typed tawk.to adapter. The Django chat endpoints and `backend/integrations/support_chat.py` implement the chat controller and server-side provider configuration and signing. The external helpdesk owns conversations and their history.
- Shared wiring is limited to `frontend/src/app/App.tsx`, FormPage’s submission lock and form data, the retryable API read hook, and registration of support URLs, app and settings in `backend/config`. Bidding and the shared auction/payment contracts remain teammate-owned. The model extract is from the supplied post-Adomas XMI. Reconcile this table and the boundary/control/entity names with the integrated MagicDraw models during the team’s Lab 4 review.

## Local setup

In PowerShell, from the repository root, set up and run the backend.

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 8000
```

In a separate terminal, from the repository root, start the frontend.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Use the origin shown by Vite, normally `http://localhost:5173`. The repository’s Vite configuration proxies the API to Django. Profile and request features require no additional dependencies or external credentials. The terminal checks and manual walkthrough are in [ACCOUNTS_SUPPORT_QA_REPORT.md](ACCOUNTS_SUPPORT_QA_REPORT.md).

## Configure tawk.to

1. Select the lab’s property in the tawk.to dashboard. Go to **Administration → Overview → JavaScript API**, enable **Secure Mode** and copy the JavaScript API Key. [tawk.to hashed login setup](https://help.tawk.to/article/how-to-set-up-logins-with-a-hash-using-javascript-api)
2. Take the Property ID from **Administration → Overview** and the Widget ID from **Administration → Chat Widget**. Verify that both belong to the same property. The Direct Chat Link also includes both IDs. [tawk.to property and widget IDs](https://help.tawk.to/article/where-can-i-find-the-property-and-widget-id)
3. Add the three values to the local, ignored `backend/.env` and restart Django. Keep the key server-side. The bracketed placeholders below stand for values from the dashboard.

   ```dotenv
   TAWK_PROPERTY_ID=<property-id>
   TAWK_WIDGET_ID=<widget-id>
   TAWK_API_KEY=<javascript-api-key>
   ```

4. In **Administration → Chat Widget → Widget Content → Edit Content**, enable Live Chat and check that **Offline** has a Form under **Body Cards**. In the widget’s visibility settings, disable **Hide widget when offline** and enable **Widget offline when all Agent(s) offline** for the agent-availability walkthrough. Set **Click Behavior** to **Maximize** so the widget stays in the app tab, and keep the widget hidden on initial load. Review active schedules and widget visibility rules for the test origin. [Offline form](https://help.tawk.to/article/using-the-offline-form) · [Widget behavior](https://help.tawk.to/article/change-how-the-widget-behaves-on-your-site) · [Agent status](https://help.tawk.to/article/the-difference-between-online-away-and-invisible)
5. Use a disposable regular account and an available agent. From Support Chat choose **Open support chat**. Check signed visitor identity in the agent dashboard, exchange a test message, then repeat with agents unavailable and verify the Offline form and Inbox delivery. Live verification requires the configured property and an agent.

### Chat initialization and session isolation

The JavaScript API receives the stable account ID as a string and an HMAC-SHA256 of that value with the property API key. The login payload includes the display name when present. The email stays in the app profile because tawk.to rejected an app-valid email during browser acceptance. Visitors can enter a reply address in the provider’s offline form. The adapter loads one script from the official embed origin and waits for both signed context and SDK readiness. It reads agent status before passing context to tawk.to. Once login succeeds, it verifies the app session again and reads agent status again before showing the widget. Online, Away and Offline are valid provider statuses. If any setup step fails after provider login was attempted, the adapter hides the widget and attempts provider logout. The local support request form remains available when chat cannot open. [tawk.to JavaScript API](https://developer.tawk.to/jsapi/)

A Web Lock allows one app tab on the same origin to use authenticated chat at a time. Use HTTPS or localhost in a browser with Web Locks support. An ordinary tab switch minimizes and hides the widget while preserving its verified tawk.to connection and lock. When the visitor returns, the app verifies the current server session before restoring the widget. Minimizing directly in the widget also hides the launcher. **Open support chat** then verifies the session again and opens the existing provider connection. [Web Locks API](https://www.w3.org/TR/web-locks/) · [tawk.to JavaScript API](https://developer.tawk.to/jsapi/)

Sign-out, account or profile change notifications, loss of a valid server session, and leaving the Support chat page still hide the widget and reset the provider identity. Cross-tab notices carry no user information. The widget checks its uncached server session every 10 seconds, with a 10-second timeout per check. The lock is held through provider logout. A failed reset blocks reuse until the owning page reloads or closes. If the SDK throws while hiding, the app requests a reload to close the widget. The combination of minimize and hide is deliberate. In headed Chromium, tawk.to reported hidden while a maximized widget still left clickable launcher frames after logout. Minimizing before hiding cleared those frames in the same browser.

Availability comes from SDK status events and a fresh `getStatus()` read when the widget opens or is restored. The app preserves the provider connection across minimize and tab switches so it can receive status changes. An agent’s Invisible status can take time to reach the widget, and another Online agent or property settings may keep it Online. The same browser page observed an actual Online → Offline change and reopened Offline without a refresh or a second provider login. The offline form applies tawk.to’s own email validation. Use a valid reply address accepted by the provider. [Agent status](https://help.tawk.to/article/the-difference-between-online-away-and-invisible) · [Widget behavior](https://help.tawk.to/article/change-how-the-widget-behaves-on-your-site)

### Final functional acceptance

**PASS — all six use cases.** View profile, Edit profile, Create support request, View support requests, Cancel support request, and Start support chat passed functional acceptance.

On 5 December 2026, the project owner verified native tab switching with an active conversation on the updated implementation and real tawk.to. Both the visitor message and agent reply remained visible across several switches. The agent dashboard recorded minimize and maximize events, and the visitor sent a follow-up that arrived in the same active conversation. Earlier manual checks verified live two-way messaging, offline Inbox delivery, and conversation isolation between the two disposable visitors. [QA report and final evidence](ACCOUNTS_SUPPORT_QA_REPORT.md)
