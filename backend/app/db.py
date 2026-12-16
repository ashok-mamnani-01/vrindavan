"""Database engine and session factory helpers."""
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Base(DeclarativeBase):
    """SQLAlchemy declarative base."""


def normalize_db_url(url: str) -> str:
    """Ensure Postgres URLs use the installed psycopg v3 driver."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url.removeprefix("postgres://")
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


def _ensure_sqlite_dir(url: str) -> None:
    if url.startswith("sqlite:///") and not url.startswith("sqlite:///:memory:"):
        raw_path = url.removeprefix("sqlite:///").split("?")[0]
        if raw_path and raw_path != ":memory:":
            Path(raw_path).parent.mkdir(parents=True, exist_ok=True)


def make_engine(url: str) -> Engine:
    """Create a SQLAlchemy engine with SQLite concurrency defaults when needed."""
    normalized = normalize_db_url(url)
    _ensure_sqlite_dir(normalized)
    connect_args = {"timeout": 30, "check_same_thread": False} if normalized.startswith("sqlite") else {}
    return create_engine(normalized, connect_args=connect_args, pool_pre_ping=True)


def make_session_factory(url: str, create_tables: bool = True) -> sessionmaker:
    """Create engine, optionally initialize tables, and return an expire_on_commit=False sessionmaker."""
    eng = make_engine(url)
    if create_tables:
        Base.metadata.create_all(eng)
    return sessionmaker(eng, expire_on_commit=False)
