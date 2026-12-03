# Auction Management implementation

Scope: create, edit and delete draft auctions; publish; browse database auctions and results; request cancellation; administrator review. Source: the supplied Lab4 repository snapshot. Work on feature/auction-management and submit for team review; do not merge directly.

## Run after applying the update

Keep your existing database. From Windows CMD:

```cmd
cd /d D:\Projects\car-auction-lab4\backend
.venv\Scripts\activate.bat
python manage.py migrate
python manage.py check
python manage.py test apps.auctions apps.accounts apps.payments
python manage.py runserver 8000
```

In another CMD:

```cmd
cd /d D:\Projects\car-auction-lab4\frontend
npm ci
npm run typecheck
npm run build
npm run dev
```

In a third CMD, run the lifecycle worker so expiry works without opening a page:

```cmd
cd /d D:\Projects\car-auction-lab4\backend
.venv\Scripts\activate.bat
python manage.py advance_auctions --watch
```

In deployment, schedule `python manage.py advance_auctions` repeatedly instead. Do not rely on browser polling alone.

## Local demonstration

Register a regular account in the website. In an activated backend terminal run `python manage.py seed_auctions YOUR_REGISTERED_EMAIL`, replacing the placeholder. This DEBUG-only command creates verified demo vehicles, a draft and a synthetic pending cancellation request; it does not create actual bids. Existing auctions are not reset.

For an administrator, run `python manage.py createsuperuser`. Use an email address as the username, and enter that same address in the website login email field. Choose your own password. Use the administrator cancellation review screen.

Verify:
1. My auctions: create a draft, refresh, edit it and check persistence.
2. Delete a separate draft, confirming the dialog.
3. Publish a verified vehicle's draft with an end time in the future. A future start produces Scheduled; a past/current start produces Active.
4. Check the public auction catalogue and details. Drafts remain private.
5. Request cancellation without real bids: approved automatically and auction cancelled.
6. Review the explicitly synthetic pending request as administrator, with a reason; confirm the decision persists.
7. Use a short-lived auction to observe Ended and the worker resolving pending requests. An auction without accepted bids has no winner and is not payable.
8. Check that another regular account cannot edit your drafts or use administrator endpoints.

## Shared contracts to review with the team

- Vehicle now has verification_status (pending/verified/rejected). Existing vehicles default to pending. Coordinate with Salvijus before merging; his verification workflow must set the field or provide AUCTION_VEHICLE_VALIDATOR, a dotted callable accepting a Vehicle and raising a validation error when ineligible.
- Auction retains the payment-facing status value `completed`; the UI calls it Ended. Existing payment service function names remain. final_price is nullable until there is a winner. Existing payment models and payment code are not replaced.
- Configure AUCTION_BID_READER in Django settings when Nikita's real bidding model is introduced. It must name a callable accepting an Auction and returning accepted bids as dictionaries with bidder_id (int), amount (Decimal), placed_at (aware datetime), id (int). Highest amount wins; ties use earliest timestamp then ID. Agree this policy with the team.
- The bidding writer must acquire the same Auction write lock via services.locked inside transaction.atomic before revalidating status, end time, ownership and amount, then inserting a bid. Otherwise cancellation/end and bid submission are not jointly protected.
- With no installed Bid model, the starter cannot store real bids, so the reader returns an empty list. If an installed model named Bid is detected without the adapter, operations fail with 503 rather than assume no bids. Other model names/external bid storage must also configure the adapter before use.
- Pending cancellation leaves the auction active/scheduled. Approval cancels; rejection leaves its state unchanged. Expiry resolves pending requests as rejected. Requests and decision metadata are retained.
- Changes to App.tsx, config/urls.py, Vehicle, Auction and migrations need coordinated review. Do not regenerate or delete teammates' committed migrations.

## Limits and remaining integration

The new auction workspace uses real API data and EUR. Homepage cards, watchlist, bidding and vehicle prototype screens still belong to the existing mock UI. Prototype card links open the real catalogue rather than treating mock IDs as database IDs. Direct watchlist/bidding-to-detail navigation still needs joint integration. The new auction details do not implement placing bids.

No email delivery or new notification subsystem is included. Outcome records can be viewed in the auction/review screens. Vehicle photos and full vehicle details depend on the vehicle subsystem. The seed's pending request is only a UI fixture, not evidence that real bids work.

Validation completed before packaging: 25 Django auction/account/payment tests, TypeScript checking, frontend build, fresh migrations and migration consistency. Bid-dependent tests use a mocked reader; live bidding concurrency, external Stripe calls and a complete browser walkthrough are not verified. These checks do not prove the proposed Lab3 performance targets.

After integration, update the Lab4 diagrams to match the actual database and services, and verify the lab handout's required deliverables. Do not claim the entire Lab4 is complete from this code update alone.
