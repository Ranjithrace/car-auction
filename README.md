# Car Auction — Figma-based frontend + Django scaffold

This project preserves the original Figma Make website layout and styling, now split into feature-based React modules. It supports **visitor**, **regular Buyer & Seller**, and **Administrator**. There are **only two authenticated account roles**.

## Run the frontend (no Django required)

```bash
cd frontend
npm install
npm run dev
```

Open the local URL shown by Vite. On the login page, select either **Buyer & Seller** or **Administrator**. Enter any nonempty email and password (demo only). All vehicle/auction/bid/payment data is fake and local.

## Backend scaffold (optional, not required by frontend)

```bash
cd backend
python -m venv .venv
# activate your virtual environment
pip install -r requirements.txt
python manage.py check
```

**Do not run migrations until you have implemented the custom UserAccount model and configured AUTH_USER_MODEL.** The Django feature modules are placeholders; no real authentication, persistent storage, payment processing, or APIs are implemented.

## Integration plan

- `frontend/src/data/mockData.ts` — sample auction data to replace.
- `frontend/src/features/*/api/` — future Django request functions.
- `frontend/src/services/apiClient.ts` — shared network client (not used until integration).
- `frontend/src/app/App.tsx` — presentational state + screen switching; replace with React Router if needed.
- `backend/apps/*` — future Django models, serializers, services, permissions and views.
- `backend/integrations/` — VIN, payment gateway and support chat integrations.

### Important demo limitations

- Current navigation is client state, not URL-based routing; React Router can be added later.
- Several forms only show success notifications: this is a design prototype, not a functioning marketplace.
- Frontend permissions are for visibility only; Django must enforce authentication, ownership and permissions server-side.
- The sample completed auction (`id=3`) demonstrates a winner. In production the backend determines the winning bid and authorized payer.
- Unsplash image URLs require an internet connection.

Visual design adapted directly from the user-provided Figma Make source ZIP.
