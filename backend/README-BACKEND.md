# SellGenius AI — Backend notes for coordinator

FastAPI + SQLAlchemy 2.x + Pydantic v2 + PyJWT. Passwords use stdlib
PBKDF2-HMAC-SHA256 (no native bcrypt dependency, works everywhere).
PostgreSQL via `DATABASE_URL` (`postgresql://` is normalized to
`postgresql+psycopg://`); SQLite quick mode by default
(`sqlite:///./sellgenius.db`). Follows `../API-CONTRACT.md` exactly:
base `/api/v1`, `GET /health`, errors as `{"detail": "..."}`, money as
JSON numbers, paginated lists as `{items,total,page,page_size}`.

## Run locally
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   |   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Tables auto-create on startup; demo seed runs when `SEED_DEMO=true`
(default) and the users table is empty. Demo logins are in the contract
(admin/merchant/merchant2/customer @sellgenius.ai).

## Tests
```bash
pip install pytest httpx
python -m pytest tests -q
```

## Layout
- `app/main.py` — app factory, CORS (`CORS_ORIGINS`), error handlers, `/uploads` static mount
- `app/core/` — config (env), database (engine/session), security (PBKDF2 + JWT)
- `app/models.py` — all tables incl. addresses, order_status_history, refresh/reset tokens
- `app/schemas.py` — Pydantic request models
- `app/api/` — deps (auth + tenant isolation/RBAC), auth, shops, catalog
  (categories/products/bulk/CSV/upload/inventory/coupons), orders
  (orders/customers/reviews/notifications/audit/analytics), ai, store, admin
- `app/services/` — common (serializers/helpers), ai (OpenAI via httpx with
  local fallback + rate limit), seed (idempotent demo data)
- `migrations/` + `alembic.ini` — Alembic; initial migration creates all
  tables from metadata (`alembic upgrade head`)
- `api/index.py` + `vercel.json` — Vercel serverless entry (set `DATABASE_URL`
  to Neon Postgres, `SECRET_KEY`, `CORS_ORIGINS` in Vercel env)
- `Dockerfile`; root `docker-compose.yml` (postgres+redis+backend+frontend),
  root `.env.example`, `.github/workflows/ci.yml` (backend pytest + frontend build)

## Key behaviors
- Tenant isolation: every `/shops/{id}/...` route resolves membership
  server-side (`app/api/deps.py:get_membership`). Roles owner > manager >
  staff; staff = view + order-status only; team management is owner-only;
  suspended shop → merchant routes 403 "shop suspended", storefront 404.
- Checkout recalculates price/tax/shipping/coupon server-side in one
  transaction, decrements product + variant stock (409 if insufficient),
  snapshots order items, upserts customer + address, increments coupon
  usage, notifies owner/manager, writes audit log + status history,
  order numbers `SG-XXXXXX`, idempotency key returns the same order.
  Cancel restocks exactly once.
- AI Studio: OpenAI when `OPENAI_API_KEY` set (httpx, structured JSON,
  validated), otherwise quality local generator (English/Urdu/Roman Urdu,
  4 tones, supplied facts only). Apply is explicit-approval only and never
  touches price/stock/status. 60 generations/hour/user in-memory limit.
- Uploads validated (ext + content type + 5MB) to `backend/uploads/`,
  served at `/uploads/<file>`. Note: on Vercel the filesystem is ephemeral —
  uploads there won't persist; use object storage for production uploads.
