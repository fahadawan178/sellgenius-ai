import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.main import app, init_db  # noqa: E402

try:
    init_db()
except Exception:
    pass  # /health still responds; check DATABASE_URL in Vercel env settings
