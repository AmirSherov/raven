import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from .config import get_settings
from .database import Base, SessionLocal, engine, ensure_columns
from .routers import admin, auth, classroom, content, me, plan, public, study, tutor
from .services.seed import backfill_onboarding, ensure_admin, seed_content
from .services.tutor_store import migrate_legacy

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("raven")


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    s.data_dir.mkdir(parents=True, exist_ok=True)
    s.avatars_dir.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(engine)
    ensure_columns(engine)
    with SessionLocal() as db:
        seed_content(db)
        backfill_onboarding(db)
        ensure_admin(db)
        migrate_legacy(db)
    log.info("Raven SAT API ready (db=%s)", "sqlite" if s.is_sqlite else "postgres")
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(
        title="Raven SAT API", version="1.0.0", lifespan=lifespan,
        docs_url="/api/docs" if s.enable_docs else None, redoc_url=None, openapi_url="/api/openapi.json" if s.enable_docs else None,
    )
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    if s.cors_origins:
        app.add_middleware(CORSMiddleware, allow_origins=s.cors_origins, allow_methods=["*"], allow_headers=["*"], max_age=600)

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        resp = await call_next(request)
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "DENY")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        if request.url.path.startswith("/api/"):
            resp.headers.setdefault("Cache-Control", "no-store")
        return resp

    @app.exception_handler(Exception)
    async def unhandled(request: Request, exc: Exception):
        log.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse({"detail": "Internal server error"}, status_code=500)

    for r in (auth.router, me.router, content.router, public.router, study.router, tutor.router, classroom.teacher, classroom.student, classroom.files, plan.router, admin.router):
        app.include_router(r)

    @app.get("/api/health", tags=["system"])
    def health():
        with SessionLocal() as db:
            db.execute(text("select 1"))
        return {"status": "ok"}

    s.avatars_dir.mkdir(parents=True, exist_ok=True)
    s.tutor_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/media/avatars", StaticFiles(directory=s.avatars_dir), name="avatars")
    # Tutor screenshots: random 128-bit names act as capability URLs (like the avatars).
    app.mount("/media/tutor", StaticFiles(directory=s.tutor_dir), name="tutor")

    static = s.static_dir
    index = static / "index.html"

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            return JSONResponse({"detail": "Not found"}, status_code=404)
        if not index.exists():
            return JSONResponse({"detail": "Frontend is not built. API docs: /api/docs"}, status_code=404)
        target = (static / path).resolve()
        if path and target.is_file() and target.is_relative_to(static.resolve()):
            immutable = path.startswith("assets/")
            return FileResponse(target, headers={"Cache-Control": "public, max-age=31536000, immutable" if immutable else "no-cache"})
        return FileResponse(index, headers={"Cache-Control": "no-cache"})

    return app


app = create_app()
