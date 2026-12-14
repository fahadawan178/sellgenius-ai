from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api import admin, ai, auth, catalog, orders, shops, store
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.services.seed import seed_demo

@asynccontextmanager
async def lifespan(_app):
    init_db()
    yield


app = FastAPI(title="SellGenius AI API", version="1.0.0",
              description="Multi-tenant AI e-commerce SaaS backend.",
              lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": str(exc.detail)})


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    errors = exc.errors()
    message = errors[0].get("msg", "validation error") if errors else "validation error"
    return JSONResponse(status_code=422, content={"detail": message})


@app.get("/health")
def health():
    return {"status": "ok", "service": "sellgenius-ai"}


@app.get("/")
def root():
    return {"service": "SellGenius AI API", "health": "/health", "docs": "/docs"}


for router in (auth.router, shops.router, catalog.router, orders.router,
               ai.router, store.router, admin.router):
    app.include_router(router, prefix="/api/v1")

settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.UPLOAD_DIR)), name="uploads")


def init_db():
    import app.models  # noqa: F401  (register tables)
    Base.metadata.create_all(bind=engine)
    if settings.SEED_DEMO:
        db = SessionLocal()
        try:
            seed_demo(db)
        finally:
            db.close()

