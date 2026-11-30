from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .database import Base, SessionLocal, engine
from .routers import admin, auth, supervisor, sync, worker
from .seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


settings = get_settings()

app = FastAPI(
    title="ASHA Udhavi API",
    version="2.0.0",
    description="Voice-first rural healthcare operations backend with RBAC, deterministic clinical safety rules, and offline-first idempotent sync.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(Exception)
async def safe_global_exception_handler(_request: Request, _exc: Exception):
    # Never expose internal stack traces or patient details in API errors
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "asha-udhavi-api", "env": settings.app_env}


app.include_router(auth.router)
app.include_router(worker.router)
app.include_router(sync.router)
app.include_router(supervisor.router)
app.include_router(admin.router)
