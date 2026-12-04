# market. — Multi-vendor ecommerce marketplace

A responsive React storefront backed by an Express API and a JSON file store. Product prices and checkout totals use Indian rupees (INR). Buyers, sellers, and administrators sign in with role-based access.

## Run locally

Requirements: Node.js 20.19+ or 22.12+, npm.

Open two PowerShell terminals from the project root.

Terminal 1 — start the API:

```powershell
cd backend
npm install
npm run dev
```

Terminal 2 — start the storefront:

```powershell
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Vite proxies `/api` requests to the API on port `3001`.

The API creates `backend/data/store.json` on first startup and seeds demo products, categories, and accounts. Demo credentials:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@ecommerce.com` | `Admin@123` |
| Seller | `seller@ecommerce.com` | `Seller@123` |
| Buyer | `buyer@ecommerce.com` | `Buyer@123` |

These are local demo credentials. Change or remove them before deployment.

## API overview

- `GET /api/products`, `GET /api/products/:id`: public product catalog.
- `GET /api/products/manage`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id`: authenticated seller/admin catalog management. Sellers can only manage their own products.
- `GET /api/categories`: public category list; admin users can add and delete categories.
- `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`: JWT session endpoints.
- `/api/cart`, `/api/wishlist`: buyer-owned cart and wishlist.
- `GET /api/orders`, `POST /api/orders`: role-scoped order history and buyer checkout. Checkout validates stock and decrements inventory on the server.
- `PATCH /api/orders/:id/status`: seller/admin order fulfillment updates; buyers can cancel newly confirmed orders through `POST /api/orders/:id/cancel`.
- `/api/admin/users`: admin-only user listing and CRUD.
- `GET /api/admin/dashboard`: admin or seller dashboard counts.
- `GET /api/health`: API health check.

## Build and lint

From the project root:

```powershell
npm run build
npm run lint
```

The API can be type-checked with:

```powershell
cd backend
npm run build
```

## Storage and deployment notes

The JSON store is intended for local development and single-process demos, not production or multi-instance deployment. It contains user profile and order data; passwords are stored as bcrypt hashes. `MARKETPLACE_DATA_DIR` can override the default data directory for isolated local environments. Set a strong `JWT_SECRET` and configure `CORS_ORIGIN` before running in production. Payment collection is not implemented; checkout is cash-on-delivery demo flow only.
