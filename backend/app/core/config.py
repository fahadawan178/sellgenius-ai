import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
except Exception:
    pass


def _bool(name: str, default: bool) -> bool:
    v = os.getenv(name)
    if v is None:
        return default
    return v.strip().lower() in ("1", "true", "yes", "on")


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./sellgenius.db")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-only-change-me-sellgenius-secret")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
    REFRESH_TOKEN_EXPIRE_DAYS: int = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "30"))
    CORS_ORIGINS: list = [o.strip() for o in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
    SEED_DEMO: bool = _bool("SEED_DEMO", True)
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    UPLOAD_DIR: Path = Path("/tmp/uploads") if os.getenv("VERCEL") else Path(__file__).resolve().parents[2] / "uploads"
    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024


settings = Settings()
