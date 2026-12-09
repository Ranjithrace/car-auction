# Car Auction

Car Auction is the KTU Lab 4 team project for buying and selling vehicles through timed auctions. One regular account can buy and sell. Administrators review vehicle submissions and auction cancellation requests.

| Subsystem | Implemented workflows |
| --- | --- |
| Vehicle Management | Create, edit and delete vehicle records, manage photos, view published vehicles and review verification with VIN evidence. |
| Auction Management | Create, edit and delete draft auctions, publish verified vehicles, browse auctions and results, request cancellation and review cancellations. |
| Buyer Participation | Watch auctions, place bids, review bidding history, and request and respond to vehicle viewings. |
| Payments and Billing | Add, view, edit and remove billing information, pay for a won auction through Stripe Checkout, and review payment history and receipts. |
| Accounts and Support | View and edit profiles, create, view and cancel support requests, and start authenticated live or offline support chat. |

## About this project

Developed collaboratively for the **Fundamentals of Information Systems (P170B114)** course at **Kaunas University of Technology (KTU)**. The project connects requirements analysis and UML modelling with a working full-stack car auction application.

The team modelled use cases, activity and robustness diagrams, sequence diagrams, a conceptual entity model, a physical database schema, interface navigation and system architecture using MagicDraw / Magic Systems of Systems Architect. The implementation uses React and TypeScript for the interface, Django for backend services, and SQLite for local data storage.

### Team contributions

The following table summarises the team's subsystem responsibilities, reflected in the colour-coded models in the project report. Each row describes the subsystem's scope; shared integration work can span several members' areas.

| Team member | Main subsystem | Scope |
| --- | --- | --- |
| Andrius Račkauskas | Accounts and Support | User profiles, support requests and authenticated support chat. |
| Salvijus Loda | Vehicle Management | Vehicle records, photographs, VIN information and administrator verification. |
| Ranjith Rajagopalan | Auction Management | Draft auctions, publication, auction browsing and results, cancellation requests and administrator review. |
| Nikita Ryzhenkov | Buyer Participation | Watchlists, bidding, bidding history and vehicle viewing requests and responses. |
| Žamal Adomas Youssef | Payments and Billing | Billing information, Stripe Checkout payments, payment history and receipts. |

### My contribution

I was responsible for **Auction Management**, including creating, editing, deleting and publishing draft auctions; viewing auctions and results; requesting auction cancellation; and administrator review of cancellation requests. My modelling work covered the related use cases, activity diagrams, robustness diagrams and sequence diagrams.

The complex cancellation workflow checks ownership, auction state and existing requests. Eligible auctions without accepted bids are cancelled automatically; those with accepted bids require administrator review. Request status and auction status are handled separately to preserve a consistent auction history.

I also worked on presentation improvements for the seller vehicle list and administrator vehicle verification details.

Originally developed in the [team repository](https://github.com/zamaladomasyoussef/car-auction). This repository retains the team's commit history and credits.

## Interface preview

Selected screenshots from the team's Lab 4 report, captured with demo accounts and sample records. They illustrate the coursework interface at the time of the report.

### Homepage

The public entry point introduces the auction platform and provides access to auctions and vehicles.

![Car Auction homepage with auction browsing links](docs/screenshots/homepage.webp)

### My auctions — Auction Management

The seller dashboard shows auction statuses and results, with controls for creating drafts and opening auction details. This is part of my main subsystem responsibility.

![Seller My auctions dashboard showing active and ended auctions](docs/screenshots/my-auctions.webp)

<details>
<summary>Explore more of the team's interface</summary>

### Payment details

The payment view presents the auction amount, transaction status, billing information and receipt access.

![Payment details with successful payment status and receipt access](docs/screenshots/payment-details.webp)

### Support requests

Users can review support requests and their statuses, create a request, or open support chat.

![Support requests list and support chat entry point](docs/screenshots/support-requests.webp)

</details>

## Architecture

React 19, TypeScript, Vite and Tailwind CSS provide the frontend. The Vite development server proxies the same-origin `/api` calls to Django. Django uses session cookies, CSRF checks and role and ownership rules. Each app owns its HTTP endpoints, business rules and ORM records. SQLite stores the local database, and Django serves vehicle photos through authorized endpoints.

Auction lifecycle, bidding and checkout share the auction write lock. The worker starts and ends auctions and resolves pending cancellation requests. Relevant API operations also advance due auctions, so a delayed worker does not make an expired auction biddable or hide a payable win. Bid ranking uses amount, placement time and then ID. Sessions from different browser tabs are checked against the session that rendered each page.

External calls use Stripe Checkout and signed webhooks, NHTSA vPIC for VIN decoding, and tawk.to Secure Mode for chat. The demonstration uses Stripe test mode.

## Set up on Windows

Install Git, Python 3.11 or newer, and Node.js 22.13 or later in the 22.x series, or Node.js 24.x, with npm. Internet access is needed for dependency installation and external-provider demonstrations. Clone this repository and open PowerShell in its root. Use your own local configuration and disposable demo accounts. Check that `git`, `python` and `npm.cmd` are on your PATH before starting.

```powershell
git clone https://github.com/Ranjithrace/car-auction.git
Set-Location car-auction
```

### Django and the database

```powershell
Set-Location backend
if (!(Test-Path .venv/Scripts/python.exe)) { python -m venv .venv }
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py createsuperuser
.\.venv\Scripts\python.exe manage.py runserver 8000
```

Run `createsuperuser` the first time you set up the demo administrator. Use the same email for both Username and Email so the website login accepts it. The default database is `backend/db.sqlite3`; `migrate` initializes a fresh file or upgrades an existing one. Keep any existing local `.env`, database and media. Keep private configuration, credentials, data, and generated files out of Git.

### Frontend

From the repository root in another terminal:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [the application at localhost:5173](http://localhost:5173). Register regular accounts in the application. Keep Django and Vite running in their terminals. The default Vite proxy expects Django on port 8000, and Vite stops if port 5173 is occupied. Use the same frontend origin for sign-in, Stripe returns and provider testing.

### Auction lifecycle worker

From the repository root in a third terminal:

```powershell
Set-Location backend
.\.venv\Scripts\python.exe manage.py advance_auctions --watch
```

Keep it running for automatic expiry and cancellation resolution even when nobody opens the site. Run without `--watch` to process due auctions once. The request-time fallback covers interactive auction and payment operations.

## Configure integrations

Django reads `backend/.env` at startup. Restart it after editing the file. Configure only the integrations you plan to demonstrate.

| Variable | Local value or placeholder |
| --- | --- |
| `PAYMENTS_FRONTEND_URL` | `http://localhost:5173`. If you deliberately change the frontend origin, set this to match. Django uses it for both Stripe returns and the CSRF trusted origin. |
| `STRIPE_SECRET_KEY` | `sk_test_REPLACE_ME` from your Stripe test environment. |
| `STRIPE_WEBHOOK_SECRET` | `whsec_REPLACE_ME` from the Stripe listener for this demo. |
| `VIN_PROVIDER` | `nhtsa`, the default. vPIC requires internet access. |
| `TAWK_PROPERTY_ID` | Property ID from the tawk.to dashboard. |
| `TAWK_WIDGET_ID` | Widget ID from the same tawk.to property. |
| `TAWK_API_KEY` | JavaScript API key from the property's Secure Mode settings. Keep it server-side. |

### Stripe test mode

Install the Stripe CLI, run `stripe login`, and keep this listener running in a separate terminal. Copy its signing secret privately into `backend/.env`. [Stripe CLI](https://docs.stripe.com/stripe-cli)

```powershell
stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed --forward-to http://localhost:8000/api/payments/webhook/
```

For a won auction, add billing information, open **Profile > Won auctions**, and pay through the hosted Checkout page. Use Stripe's test card `4242 4242 4242 4242`, any future expiry date and any three-digit test CVC. Check the completed payment and receipt, then confirm Stripe CLI saw a successful webhook response. New auction prices and bids must support the EUR 0.50 minimum charge for EUR settlement. [Stripe test cards](https://docs.stripe.com/testing) | [Stripe charge limits](https://docs.stripe.com/currencies#minimum-and-maximum-charge-amounts)

If Checkout temporarily fails, retry with the same billing details or cancel the pending attempt in **Payment history** before using different details. The app verifies the original attempt at Stripe before releasing the auction for another payment.

### VIN verification

Submit a vehicle using a lab-approved VIN and matching make and model. The administrator opens **Vehicle verification**, imports vPIC data and reviews manufacturing year separately before approval. Provider downtime, incomplete coverage and mismatched make or model can prevent verification. [Vehicle Management and VIN behavior](docs/VEHICLE_MANAGEMENT.md)

### tawk.to support chat

Enable Secure Mode and Live Chat for the widget. Add an Offline form, allow opening the widget while offline, and use **Maximize** as click behavior. Allow the local testing origin. Have a dashboard agent available to exchange live messages. Switch the agent offline and use a reply address accepted by the provider to verify Inbox delivery. Use localhost or HTTPS with a browser that supports Web Locks. [Configuration and session behavior](docs/ACCOUNTS_SUPPORT.md#configure-tawkto)

## Demonstrate the complete project

1. Prepare an administrator, a seller and two regular buyer accounts. Use separate browser profiles for users who must act concurrently, and two tabs in one profile when demonstrating a shared session change.
2. As seller, add a vehicle and photos. As administrator, import VIN evidence, review the manufacturing year, and approve. Return to the review centre to show the pending count update.
3. Publish a short scheduled auction for the verified vehicle. As buyer, use the public catalogue to open the details, add it to the watchlist, and request a future viewing before auction end. As seller, respond through **My auctions > Viewing requests**. Check the outcome as buyer.
4. Once the auction is Active, place valid bids with the two regular buyers. Leave enough time for both bids before expiry. After expiry, show the result and bidding history, then have the winner complete payment and open the receipt.
5. On a separate auction, demonstrate automatic cancellation without bids, or request cancellation after an accepted bid and approve it as administrator. Show the decision to the seller and cancelled status to affected bidders.
6. View and edit a profile, then create, list and cancel a support request. Open **Support chat**, exchange a message with the agent, and switch tabs and return. With the widget Offline, send a separate message and confirm it appears in the Inbox.

The optional commands below run from `backend`. Replace the example addresses with existing regular accounts in your demo database. Auction fixtures include a draft and a synthetic review request. Payment fixtures are completed auctions for the selected buyer. Use the actual bidding and expiry workflow to demonstrate winner determination.

```powershell
.\.venv\Scripts\python.exe manage.py seed_auctions seller@example.test
.\.venv\Scripts\python.exe manage.py seed_payments buyer@example.test
```

## Run verification

From `backend`:

```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe manage.py migrate --check
.\.venv\Scripts\python.exe manage.py test
```

From `frontend`:

```powershell
node --test
npm.cmd run typecheck
npm.cmd run build
```

From the repository root, run `git diff --check`. The Django test runner isolates the test database. Use a disposable settings profile for migration rehearsals against a separate SQLite file. Automated Stripe, VIN and tawk.to tests use mocked responses. Verify provider access and credentials on the laptop used for the live demonstration.

## Limits

- The checked-in settings target local coursework. Serving a production build publicly would require deployment settings, a production server and proper secret handling.
- Cancellation and viewing updates appear in the relevant website histories. There is no separate email or notification service.
- A Stripe attempt with an unknown outcome remains pending until verified. After 24 hours, an attempt with no known provider session requires reconciliation in Stripe before retry or cancellation. Historical wins below the card minimum remain visible in results without checkout eligibility.
- Provider delays can affect VIN imports and chat availability. A dashboard agent should confirm the live and offline widget states before the demonstration.

## Project documentation

Subsystem guides describe the implementation. QA reports retain dated results and limitations from each review stage.

| Subsystem | Technical notes | Verification evidence |
| --- | --- | --- |
| Vehicle Management | [Implementation](docs/VEHICLE_MANAGEMENT.md) | [QA report](docs/VEHICLE_QA_REPORT.md) |
| Auction Management | [Implementation](docs/AUCTION_MANAGEMENT.md) | [Checklist and earlier observations](docs/AUCTION_FINISH_CHECKLIST.md) |
| Buyer Participation | [Implementation](docs/BUYER_PARTICIPATION.md) | [QA report](docs/BUYER_PARTICIPATION_QA_REPORT.md) |
| Payments and Billing | [Stripe setup and payment workflow](#stripe-test-mode) | [Integrated verification](docs/INTEGRATION_QA_REPORT.md) |
| Accounts and Support | [Implementation](docs/ACCOUNTS_SUPPORT.md) | [QA report](docs/ACCOUNTS_SUPPORT_QA_REPORT.md) |

See the [integration QA and MagicDraw handoff](docs/INTEGRATION_QA_REPORT.md) for the defense fixes and remaining model updates.
