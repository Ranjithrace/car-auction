# Car Auction

University team project using React, TypeScript, Django and SQLite. A regular user can buy and sell vehicles; administrators have separate privileges.

## Run the project (Windows CMD)

Backend, from the project root:

```cmd
cd backend
py -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000
```

Frontend, in another terminal from the project root:

```cmd
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173/ and register an account or sign in.

Use the committed Django migrations. If a team member changes a model, generate and review new migrations before committing them. Do not reuse the old demo database with an incompatible schema.

## Test Payments and Billing

1. Install [Stripe CLI](https://docs.stripe.com/stripe-cli) and run `stripe login` using your Stripe test environment.
2. In a separate terminal, run:

   ```cmd
   stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed --forward-to http://localhost:8000/api/payments/webhook/
   ```

3. Create `backend/.env` (or copy `.env.example`) and configure your own credentials:

   ```dotenv
   STRIPE_SECRET_KEY=sk_test_YOUR_KEY
   STRIPE_WEBHOOK_SECRET=whsec_YOUR_SECRET
   ```

   Get the API key from the [Stripe Dashboard](https://dashboard.stripe.com/test/apikeys) and the webhook secret from the CLI output. Restart Django after editing the file. The backend must load `.env` using `python-dotenv`, which should be included in `requirements.txt`.

4. Register a user, then create sample won auctions from the backend terminal:

   ```cmd
   python manage.py seed_payments buyer@example.com
   ```

   Replace the email with your registered email. This creates sample auctions for testing; it does not implement bidding or reset paid auctions.

5. Add billing information, open Profile > Won auctions and select an auction to pay for. Use Stripe test card `4242 4242 4242 4242`, expiry `12/30` and CVC `123`. Check payment history, the receipt and webhook HTTP 200 in Stripe CLI.

Keep Django, Vite and Stripe CLI running during payment testing. Only Stripe test mode is supported; no real money is charged.

## Team integration

Payments and Billing implements adding, viewing, editing and deleting billing information, paying for won auctions, and viewing payment history and receipts. Billing deletion is soft deletion. The backend uses ordinary Django views and a payment service.

Basic registration, login and logout use Django's built-in User and sessions. Minimum Vehicle and Auction models were added to support real payments. Other marketplace functionality, including bidding and support, still needs implementation. The original static auction listings are not real database auctions.

Payments depends on these functions in `backend/apps/auctions/services.py`:

- `get_unpaid_won_auctions(user)`
- `get_payable_auction(user, auction_id)`
- `mark_auction_paid(auction_id, user_id)`

Coordinate changes to shared authentication, Vehicle and Auction models, these functions, API client, navigation and migrations before merging. Payments uses EUR; older prototype listings use GBP and should be aligned by the team.

## Checks and Git

Backend (from `backend/`):

```cmd
python manage.py check
python manage.py test apps.accounts apps.payments
```

Frontend (from `frontend/`):

```cmd
npm run typecheck
npm run build
```

Work on your own feature branch. Commit source code, migrations and `.env.example`, but never commit `.env`, secret keys, `db.sqlite3`, `.venv`, `node_modules` or generated `dist` files.

References: [Django](https://docs.djangoproject.com/en/stable/) | [Stripe testing](https://docs.stripe.com/testing) | [Vite](https://vite.dev/guide/)
