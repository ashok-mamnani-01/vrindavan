"""FastAPI dependencies and rate limiter."""
from collections.abc import Generator

from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import Settings

limiter = Limiter(key_func=get_remote_address)


def get_app_settings(request: Request) -> Settings:
    """Return application Settings bound to app.state."""
    return request.app.state.settings


def get_db(request: Request) -> Generator[Session, None, None]:
    """Yield a SQLAlchemy Session bound to app.state.session_factory."""
    session_factory = request.app.state.session_factory
    db = session_factory()
    try:
        yield db
    finally:
        db.close()
