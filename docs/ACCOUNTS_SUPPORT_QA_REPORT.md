# Accounts and Support QA

**Date** 5 December 2026 · **Branch** `feature/accounts-support`

**Baseline and local HEAD** `5d0c78af1d4a25e137611a3d7899d623079f4cec` · implementation in the working tree

The latest fetched `origin/main` matched local `main` when the feature branch was created. The only pre-existing untracked path was `Accounts_Support_Codex_Handover/`. It remains untracked. No changes were staged, committed, pushed or merged.

Environment was Windows PowerShell, Python 3.11.9, Django 5.2.20, SQLite 3.45.1, Node 26.14.0, npm 11.21.3 and Vite 8.3.8. Dependencies were installed from `backend/requirements.txt` and the frontend npm lockfile. Backend tests used Django’s isolated test database and the suite’s temporary test media. The upgrade probe used a separate temporary SQLite file. The development database received no migrations or fixture data.

## Manual acceptance and chat lifecycle follow-up

**Final functional acceptance verdict — PASS for all six use cases.** The final native tab-switch check passed on 5 December 2026 with the updated implementation and real tawk.to.

| Use case | Final verdict |
| --- | --- |
| View profile | PASS |
| Edit profile | PASS |
| Create support request | PASS |
| View support requests | PASS |
| Cancel support request | PASS |
| Start support chat | PASS, including live exchange, offline Inbox delivery, account isolation and native tab-switch continuity |

### Final manual conversation-continuity check — PASS

The project owner reported the following results from the updated application and the real Car Auction tawk.to dashboard on 5 December 2026.

- The visitor sent “QA final — tab switching” and received “QA final — agent reply”.
- Multiple native browser tab switches preserved both messages and the active conversation.
- The agent dashboard recorded minimize and maximize events while the conversation stayed active.
- After returning to the tab, the visitor sent “Another message.”, which arrived in the same active conversation in the agent dashboard.

### Manual results reported by the project owner on 5 December 2026

- Visitor A sent **QA online — Visitor A**. The dashboard identified the correct visitor. The dashboard reply **QA agent reply — Visitor A** appeared in the website widget.
- After signing out and signing in as Visitor B in the same browser without clearing cookies, B’s recent conversations did not contain A’s messages.
- Native tab switching triggered the original closure handler. A provider launcher remained visible, the dashboard reported the conversation expired, and A could not retrieve the previous messages in the visitor widget. The dashboard retained them.
- Following an application refresh, the widget showed Offline. The provider form rejected the synthetic test email and accepted a valid project Gmail address. **QA offline — Visitor B** reached the property Inbox.

### Real SDK investigation and changes

1. **Launcher visibility.** Before the fix, headed Chromium found pointer-interactive provider frames after the old visibility handler called logout, even though `isChatHidden()` reported true. Clicking the residual launcher acted on the provider widget without using the app button. The observed click collapsed the widget. The probe did not establish unauthorized access to a conversation. The documented `minimize()` followed by `hideWidget()` removed the interactive frames before any further click. After the fix, browser hit-testing found no provider frames to click while backgrounded, minimized, or signed out across tabs. [tawk.to JavaScript API](https://developer.tawk.to/jsapi/)
2. **Preserving sessions.** The app hides the widget when the visitor switches tabs and retains the SDK connection and same-origin lock. It verifies the current Django session before restoring the widget on return. Injected visibility events against the actual SDK exercised both sides of that transition. The widget restored without provider logout or another login. Actual cross-tab sign-out hid the provider UI, called logout and let Visitor B sign in and open chat. Server session expiry, account changes and explicit page exit still invalidate the old identity. [tawk.to JavaScript API](https://developer.tawk.to/jsapi/)
3. **Availability without refresh.** While the same real widget was connected, the project owner set the agent Offline. The SDK changed from Online to Offline during the 75-second observation window. Minimizing and reopening through **Open support chat** kept the original page and SDK connection and showed Offline. The adapter listens for status changes and also rereads status on open. The observation establishes the update in this run. Other agents or the property’s availability settings can affect the result, and the provider does not promise immediate propagation. [tawk.to agent status](https://help.tawk.to/article/the-difference-between-online-away-and-invisible)

### Regression verification

| Check | Result |
| --- | --- |
| Real widget lifecycle probe, headed Chromium, isolated QA database | PASS, hidden-tab and foreground handlers exercised with injected visibility events, launcher hit-testing, app reopen, and actual cross-tab sign-out and second-account login |
| Actual provider availability transition and form | PASS, Online → Offline and reopen without a refresh or another SDK login. The real form displayed Name, Email and Message fields. |
| `manage.py check`, migration consistency and `manage.py test` | PASS, 71 tests in 21.100 s |
| Browser technical failure fallback | PASS, blocked script, unavailable configuration, cross-tab session invalidation during setup and missing session cookie |
| Widget adapter, tab notification and submission-lock tests | PASS, 19 tests. Added foreground session gating, revised tab lifecycle, status reread on reopen and expired-session rejection |
| TypeScript and Vite production build | PASS |
| `git diff --check` | PASS |

The automated follow-up probes sent no messages. The project owner later verified native tab switching with an active conversation separately, as recorded above. The provider manages visitor history and dashboard retention for previously expired threads.

## Initial browser acceptance

At this earlier automated stage, profile and support request workflows and display of the real Online widget passed. Later manual and provider results are recorded above.

Playwright Core 1.65.2 drove Chromium 158.0.8127.108 with fresh browser contexts. Local app workflows ran headless. Live tawk.to ran in headed Chromium because headless Chrome and Edge received HTTP 403 for the public embed, including a direct browser request. Headed Chrome received HTTP 200 without changing the app’s network or browser security settings. A separate QA-only Django process and SQLite file served `http://localhost:5181`. The app used only disposable accounts and support requests, with a separate ID range for live visitors. The development database and environment credentials were preserved. No Playwright trace or network response-body archive was recorded.

| Browser scenario | Actual result |
| --- | --- |
| View profile and permissions | PASS. Guest API access was denied. Regular and staff browser sessions showed their own details. Won auctions, Billing information and Payment history opened. |
| Edit profile | PASS. Prefill, cancel, native invalid-email validation, duplicate-email feedback, retained values, changed name/email/phone, header refresh, persistence after browser reload, sign-in with the new email and rejection of the old one. A delayed PUT took one request under repeated submit attempts while inputs were disabled. Profile view and edit both recovered via Try again. |
| Create support request | PASS. Empty-list state, whitespace validation, retained multiline description, delayed POST duplicate suppression, disabled inputs, and two distinct records. |
| View support requests | PASS. List and detail retries after injected network failures, reload persistence, ownership isolation and distinct records. The other user received 404 for a private detail and staff received 403 for customer support. |
| Cancel support request | PASS. Keep request, Close and Escape left the record open. Focus returned to the cancel action after dismissal. Confirm persisted Cancelled, and a stale second page received a conflict and refreshed. |
| Responsive and regression checks | PASS. At 320 px the profile and request details had no document-level horizontal overflow with a 146-character name, a long email, and a 200-character subject plus a long multiline description. The support list and dialog fit their containers. Public auction and vehicle navigation and all three profile payment links passed their route smoke checks. |
| Real tawk.to initialization, authentication and Online display | PASS. The configured script and SDK initialized, visitor login succeeded, and the actual widget showed Online and New Conversation. A second signed-in account also opened chat after sign-out hid the first widget. The real widget closed after session cookie removal and the next server check. |
| Tabs and provider identity | PASS for live cross-tab lock contention and account switching. The second tab was denied while the first held the provider lock. An injected browser visibility event hid and reset the real widget and it reopened. Playwright’s tab activation and window minimization did not produce the native hidden event in this environment. Native tab switching and conversation-history isolation were verified separately in the later manual checks above. |
| Technical failure fallback | PASS. A blocked provider script offered the real local request form. The missing-config case used an injected app endpoint 503 and loaded no provider script. Sign-out/account change in another tab during setup invalidated the pending request, and a cleared session blocked a fresh widget. |
| Agent message exchange and Offline form | NOT RUN. The live property stayed Online throughout the browser checks. The provider Inbox was outside browser automation. |

### Defects found and corrected

- Real tawk.to visitor login returned HTTP 400 for an app-valid test email. The same signed ID and display name were accepted when email was omitted. The app now sends only the signed ID and optional display name. The updated app then initialized the real widget without login instrumentation and accepted both disposable accounts. The backend regression test checks the reduced context payload.
- At 320 px the header extended to 338 px and clipped sign-out. Reduced mobile header spacing, tightened the profile card and request heading, and separated the email input’s accessible name from its hint. The final screenshots show the full header and long text. Chat actions align left so the widget does not cover the request option at the tested desktop width.

Local evidence from the isolated browser was saved at these repository-relative paths. The Git-ignored screenshots are available only in the original QA workspace. `frontend/.tmp-browser-qa/profile-mobile.png` · `frontend/.tmp-browser-qa/support-mobile.png` · `frontend/.tmp-browser-qa/live-widget.png`

### Automated reruns after the fixes

| Check | Result |
| --- | --- |
| `manage.py check` and `manage.py makemigrations --check --dry-run` | PASS, no issues or migration drift |
| `manage.py test` | PASS, 71 tests in 20.317 s |
| `node --test` for the widget adapter, tab notification and submission lock | PASS, 16 tests |
| `npm.cmd run typecheck` and `npm.cmd run build` | PASS, Vite transformed 66 modules |
| `git diff --check` | PASS |

### Manual checks planned at the initial browser stage

1. In the Car Auction tawk.to property, set an agent Online. Sign up as a disposable visitor at `http://localhost:5181`, open Support chat, choose **New Conversation**, and send a harmless QA message. In the dashboard, verify the expected visitor identity and reply. Confirm both messages in the visitor widget.
2. Set all agents to Invisible or sign them out. With the property now Offline, reopen the widget and verify the Name, Email and Message fields. Submit a harmless test with a disposable address and confirm its arrival in the tawk.to Inbox.
3. With the first visitor’s conversation available, switch tabs in a normal browser and verify that the widget in the original tab closes. Sign out and sign in as a different disposable account and confirm that the first visitor’s conversation is inaccessible.

## Independent review follow-up

The follow-up added cleanup for a throwing SDK status check after login and moved the initial availability check ahead of provider login. The widget now rechecks the application session before opening, resets when the tab is hidden or the app signals a sign-in change, and verifies the server session periodically while open. A browser tab lock serializes provider use and reset. Profile and support forms guard pending submissions and retain values after validation errors. The retrieval pages offer retry, and long-text and narrow-screen layout changes are scoped to profile and support.

| Follow-up check | Result |
| --- | --- |
| `manage.py check` | PASS, no issues |
| `manage.py makemigrations --check --dry-run` | PASS, no changes detected |
| `manage.py test` | PASS, 71 tests in 20.255 s, including denial of widget configuration and visitor context on an expired Django session |
| `node --test src/features/support/api/tawkWidget.test.mjs src/features/support/api/chatSession.test.mjs src/components/forms/submissionLock.test.mjs` | PASS, 16 tests, including 14 mocked SDK tests, one tab notification test and one submission lock test |
| `npm.cmd run typecheck` | PASS |
| `npm.cmd run build` | PASS, Vite 8.3.8 transformed 66 modules |
| `git diff --check` | PASS |

The mocked tests cover availability before and after visitor login, a throwing post-login status call leading to logout without showing the widget, a changed account during setup, loss of a running session, tab lock contention, SDK hide failure, and the previous offline and callback scenarios. The first run of the updated mocks exposed an assertion waiting for setup to reject before completing the mocked logout. The mock sequence was corrected to complete logout first, and the adapter was changed to attempt reset once per visitor login. The final rerun passed. The submission test verifies synchronous duplicate suppression and unlock after failure. The layout, disabled controls, retained draft values and visible retry behavior still need the browser walkthrough.

## Initial implementation automation

Backend commands ran in `backend` with `.\.venv\Scripts\python.exe`. Frontend commands ran in `frontend`. All results shown as PASS exited with code 0.

| Command or check | Baseline | Final |
| --- | --- | --- |
| `manage.py check` | PASS, no issues | PASS, no issues |
| `manage.py makemigrations --check --dry-run` | PASS, no changes detected | PASS, no changes detected |
| `manage.py test` | PASS, 54 tests in 19.363 s | PASS, 70 tests in 19.943 s |
| `npm.cmd run typecheck` | PASS | PASS |
| `npm.cmd run build` | PASS, 55 modules transformed | PASS, 62 modules transformed |
| `node --test src/features/support/api/tawkWidget.test.mjs` | New test file | PASS, 8 mocked adapter tests |
| Disposable SQLite upgrade and concurrent cancellation | Feature checks | PASS, details below |
| `git diff --check` | — | PASS |

An initial backend attempt started while pip was still installing Django REST Framework and exited with an import error. After dependency installation finished, the baseline checks were rerun successfully before implementation. Development tools and build output are ignored by Git. The three tawk.to variables in the example environment file are blank.

### Coverage and results

| Use case | Automated result |
| --- | --- |
| View profile | PASS. Guest denied. Regular and staff sessions return their own stored identity. A legacy read produces no profile row. Only the expected response fields are returned. |
| Edit profile | PASS. Valid changes persist, preserve the original PK, password and role, and update the current session’s identity. Sign-out and sign-in with the new email work, and the previous email is rejected. Blank phone, malformed JSON, invalid or duplicate input, field injection, CSRF, and rollback on a synthetic write failure are covered. |
| Create support request | PASS. Input is trimmed, server fields are populated, and invalid or injected fields create no row. Guest and staff restrictions and CSRF are tested. |
| View support requests | PASS. Empty list, actual details, stable descending order, mixed statuses and ownership checks are covered. A foreign ID and a missing ID receive the same 404. |
| Cancel support request | PASS. Boolean confirmation and CSRF are required. Open becomes Cancelled, retaining its original row and data. A repeat leaves the timestamps intact. Resolved, foreign and missing requests cannot be cancelled. |
| Start support chat | PASS for backend and mocked adapter behavior. Tests cover signed own-account context, role and configuration checks, no-store, script readiness and timeouts, offline opening, rejection of foreign context, provider callback failure, logout sequencing, failed logout and changed profile context. Live provider verification is BLOCKED pending property configuration and an available agent. |

The full backend run includes the pre-existing authentication, payments, auctions and vehicles tests. The file-backed upgrade probe applied the baseline migration targets, added a synthetic account, vehicle and auction, then applied the two new migrations using Django’s migration executor. It verified that the password hash, vehicle owner and auction winner references persisted, and that the new tables started empty. Two threads against that temporary SQLite database then attempted to cancel the same request. One transitioned the record and one received a conflict, with the winning timestamp retained. This verifies the observed SQLite behavior for that scenario. Production load and other database engines were outside this check.

## Original browser walkthrough

This checklist was prepared during terminal-only review. Results from the later browser session are above.

1. With Django and Vite running, sign in with a disposable regular account. Open Profile, verify stored values, and follow the three payment links. Verify the form is prefilled, cancel a local edit, submit invalid and duplicate email, and then save valid changes. Check the header, reload, and confirm the new email on the next sign-in. Repeat own-profile access as staff and check that staff and guests lack customer support access.
2. Open Support with an empty list. Submit an invalid request and then create two valid requests. Reload, reopen Support, and confirm the correct IDs, statuses, timestamps and descriptions. Use a second account to confirm isolation. Check small-screen table scroll and long form text.
3. Open an actual request, launch its cancellation dialog, and use **Keep request**, the close button and Escape. Check focus returns to the cancel action and the record stays Open. Confirm once and verify Cancelled appears in the details and list. From a stale copy, check that a duplicate attempt gives a conflict and refreshes the state.
4. Configure the property for same-tab Maximize and the offline form, then verify registration of the signed visitor in the agent dashboard, an agent/visitor test exchange, and offline submission to the tawk.to Inbox. Exercise script blocking, missing configuration, route changes during setup, returning to chat, profile edits, logout and account switching with two disposable accounts. Check that the local support request form is only submitted by user action. Verify widget visibility and identity across reloads, mobile layouts and separate tabs during the live-provider review.
5. With a chat open, switch tabs and verify the previous widget is hidden. In two same-origin tabs, sign out and sign in under another account during chat setup and while a chat is open. Verify the old tab cannot reopen the previous conversation. Check that the widget stays hidden when the Django session expires, the server cannot be reached, or the widget cannot reset. Verify that returning to a hidden/restored tab requires a fresh open and that a second tab cannot take over before provider logout completes.
6. Slow a profile save and a support request submission. Try double-clicking and pressing Enter during each request. Confirm one request is sent, the inputs are disabled while pending, and any validation error preserves the submitted values. Try a failed profile, support list and support detail read and confirm **Try again** recovers after service returns. Check long permitted names and email addresses, a 200-character subject, a multi-line description with long unbroken text, and the confirmation dialog at narrow widths.
7. Check browser navigation for sign-in/out, billing, payments, vehicles and auctions. Leave live Stripe transactions and buyer-participation workflows to their own integration reviews.

Configuration and code-to-model mappings are in [ACCOUNTS_SUPPORT.md](ACCOUNTS_SUPPORT.md).


## Configured widget smoke check

Django loaded the local tawk.to configuration. A disposable SQLite database and account were used to exercise the running site at `http://localhost:5173`. The HTTP smoke check passed signup and login, profile retrieval and update, support request creation, detail and cancellation, and authenticated retrieval of the configured widget IDs and signed visitor context. The app denied chat context after logout. The public tawk.to embed script returned HTTP 200. No key or visitor signature was logged.

An initial HTTP smoke attempt at `http://127.0.0.1:5173` received HTTP 403 on signup with the existing CSRF configuration. The rerun at the configured localhost origin passed.

Browser acceptance was blocked at that stage because the browser-access host and native browser-control pipe were unavailable. A later Playwright installation provided independent browser coverage, as recorded above.
