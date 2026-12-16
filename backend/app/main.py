"""FastAPI application factory, health check, security headers, and static SPA serving."""
from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path

from fastapi import FastAPI, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import Settings, get_settings
from app.db import Base, make_engine
from app.deps import limiter
from sqlalchemy.orm import sessionmaker
import app.models  # noqa: F401  Ensure all models register with Base.metadata


def create_app(settings: Settings | None = None, start_scheduler: bool | None = None) -> FastAPI:
    """Create and configure the FastAPI app instance."""
    cfg = settings or get_settings()
    if start_scheduler is None:
        # Vercel functions are short-lived; scheduled work is run by Vercel Cron.
        start_scheduler = os.getenv("VERCEL") != "1"
    engine = make_engine(cfg.DATABASE_URL)
    session_factory = sessionmaker(engine, expire_on_commit=False)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        try:
            Base.metadata.create_all(engine)
        except Exception:
            logging.getLogger("app").exception("Database initialization failed on startup")
            raise
        application.state.settings = cfg
        application.state.engine = engine
        application.state.session_factory = session_factory
        scheduler = None
        if start_scheduler:
            try:
                from app.jobs import start_jobs
                scheduler = start_jobs(session_factory, cfg)
            except ModuleNotFoundError:
                scheduler = None
        try:
            yield
        finally:
            if scheduler is not None:
                scheduler.shutdown(wait=False)

    application = FastAPI(title="74 Vrindavan Booking API", lifespan=lifespan)
    application.state.settings = cfg
    application.state.session_factory = session_factory
    limiter.reset()
    application.state.limiter = limiter
    application.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next) -> Response:
        response = await call_next(request)
        if request.url.path.startswith("/api/admin") or request.url.path.startswith("/admin"):
            response.headers["Cache-Control"] = "no-store"
            response.headers["X-Robots-Tag"] = "noindex, nofollow"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline'; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src 'self' https://fonts.gstatic.com data:; "
            "img-src 'self' data: https:; "
            "media-src 'self' https:; "
            "frame-src 'self' https://www.google.com https://maps.google.com https://www.youtube.com; "
            "connect-src 'self';",
        )
        return response

    @application.get("/healthz")
    def healthz():
        return {"status": "ok"}

    # Routers will be mounted here as later phases are implemented.
    _mount_routers(application)

    if cfg.SERVE_STATIC and os.getenv("VERCEL") != "1":
        static_dir = _resolve_static_dir()
        if static_dir is not None:
            assets_dir = static_dir / "assets"
            if assets_dir.is_dir():
                application.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
            media_dir = static_dir / "media"
            if media_dir.is_dir():
                application.mount("/media", StaticFiles(directory=str(media_dir)), name="media")

            @application.get("/{full_path:path}", include_in_schema=False)
            def spa_fallback(full_path: str):
                if full_path.startswith("api/") or full_path == "api":
                    return JSONResponse({"detail": "Not found"}, status_code=404)
                candidate = (static_dir / full_path).resolve()
                if full_path and candidate.is_file() and candidate.is_relative_to(static_dir.resolve()):
                    return FileResponse(candidate)
                return FileResponse(static_dir / "index.html")

    return application


def _mount_routers(application: FastAPI) -> None:
    """Attach API routers if present."""
    for module_path in ("app.routers.public", "app.routers.decision", "app.routers.admin"):
        try:
            mod = __import__(module_path, fromlist=["router"])
            application.include_router(mod.router)
        except ModuleNotFoundError:
            continue


def _resolve_static_dir() -> Path | None:
    for candidate in (Path("static"), Path(__file__).resolve().parents[2] / "frontend" / "dist"):
        if (candidate / "index.html").is_file():
            return candidate
    return None


app = create_app()
