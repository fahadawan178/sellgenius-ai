# SellGenius AI — Frontend

React + TypeScript + Vite + Tailwind CSS frontend for SellGenius AI, a multi-tenant
AI e-commerce SaaS: landing page, merchant dashboard, platform admin console and
themed public storefronts.

## Run locally

```bash
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:8000/api/v1
npm run dev            # http://localhost:5173
```

The backend must be running (default `http://localhost:8000`). Demo accounts are
seeded by the backend and can be filled with one tap on the login page:

| Role | Email | Password |
|---|---|---|
| Platform admin | admin@sellgenius.ai | Admin@123 |
| Merchant (UrbanKart) | merchant@sellgenius.ai | Merchant@123 |
| Merchant (TechNova) | merchant2@sellgenius.ai | Merchant@123 |
| Customer | customer@sellgenius.ai | Customer@123 |

Demo stores: `/store/urbankart` and `/store/technova`.

## Scripts

- `npm run dev` — development server
- `npm run build` — type-check (`tsc -b`) + production build to `dist/`
- `npm run preview` — preview the production build
- `npm test` — Vitest unit tests (cart store logic)

## Deploy (Vercel, free)

1. Import this folder as a Vercel project (framework preset: Vite).
2. Set environment variable `VITE_API_URL` to your deployed backend, e.g.
   `https://your-backend.vercel.app/api/v1`.
3. Deploy. `vercel.json` already contains the SPA rewrite.

A `Dockerfile` (build + nginx) is included for container deployments.

## Structure

```
src/
  api/         Axios client, endpoint wrappers, shared types (API contract)
  store/       Zustand stores: auth + shop selection, cart + wishlist, UI/toasts/theme
  components/  UI kit (shadcn-style), merchant/admin layouts, shared helpers
  pages/       Landing, Auth, merchant/*, admin/*, store/* (storefront)
  lib/         Utilities and hooks (current shop, debounce)
public/demo/   Generated demo SVG product/hero/logo assets
scripts/       generate-demo.mjs — regenerates the demo SVGs
```

## Notes

- All business data comes from the API — no hardcoded shop/product/order data.
  The only seeded values in the UI are the clearly labelled demo-login fill
  buttons and illustrative marketing copy on the landing page.
- Auth tokens persist in localStorage; a 401 triggers one refresh-token retry.
- Cart and wishlist persist per shop slug; checkout sends an idempotency key
  that is regenerated whenever the cart contents change.
- AI-generated content is only applied after explicit merchant approval with
  per-field checkboxes; AI never changes price, stock or publish status.
