"""Database engine and session factory helpers."""
import logging
import os
import tempfile
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

log = logging.getLogger("db")


class Base(DeclarativeBase):
    """SQLAlchemy declarative base."""


def normalize_db_url(url: str) -> str:
    """Ensure Postgres URLs use the installed psycopg v3 driver."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url.removeprefix("postgres://")
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


def _resolve_sqlite_url(url: str) -> str:
    if not url.startswith("sqlite:///") or url.startswith("sqlite:///:memory:"):
        return url
    raw_path = url.removeprefix("sqlite:///").split("?")[0]
    if not raw_path or raw_path == ":memory:":
        return url
    parent = Path(raw_path).parent
    try:
        parent.mkdir(parents=True, exist_ok=True)
        if not os.access(parent, os.W_OK):
            raise PermissionError(f"{parent} is not writable")
        return url
    except OSError as exc:
        fallback = Path(tempfile.gettempdir()) / "vrindavan_app.db"
        log.warning("SQLite path %s not writable (%s); falling back to %s", parent, exc, fallback)
        return f"sqlite:///{fallback.as_posix()}"


def make_engine(url: str) -> Engine:
    """Create a SQLAlchemy engine with SQLite concurrency or Postgres timeout defaults."""
    normalized = _resolve_sqlite_url(normalize_db_url(url))
    if normalized.startswith("sqlite"):
        connect_args: dict = {"timeout": 30, "check_same_thread": False}
    elif normalized.startswith("postgresql"):
        connect_args = {"connect_timeout": 5}
    else:
        connect_args = {}
    return create_engine(normalized, connect_args=connect_args, pool_pre_ping=True)


def make_session_factory(url: str, create_tables: bool = True) -> sessionmaker:
    """Create engine, optionally initialize tables, and return an expire_on_commit=False sessionmaker."""
    eng = make_engine(url)
    if create_tables:
        Base.metadata.create_all(eng)
    return sessionmaker(eng, expire_on_commit=False)
