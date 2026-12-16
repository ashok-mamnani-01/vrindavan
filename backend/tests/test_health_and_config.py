"""Phase 1 TDD tests: configuration, database schema, and /healthz endpoint."""
from fastapi.testclient import TestClient
from sqlalchemy import inspect

from app.config import Settings
from app.db import Base, make_engine
from app.main import create_app


def test_settings_defaults():
    """Verify Section 10 / 1 default rules and configuration."""
    s = Settings(_env_file=None)
    assert s.MAX_NIGHTS == 2
    assert s.ADVANCE_DAYS == 90
    assert s.MAX_GUESTS == 12
    assert s.PENDING_EXPIRY_HOURS == 48
    assert s.MAX_PENDING_PER_EMAIL == 1
    assert s.TZ == "Asia/Kolkata"
    assert s.EMAIL_MODE == "test"
    assert s.TEST_RECIPIENT == "ashok.mamnani01@gmail.com"
    assert s.OWNER_EMAIL == "chintankatira@gmail.com"
    assert s.CHECKIN_TIME == "12:00"
    assert s.CHECKOUT_TIME == "11:00"


def test_database_tables_created(tmp_path):
    """Verify SQLAlchemy creates booking, booked_night, and email_log tables."""
    engine = make_engine(f"sqlite:///{tmp_path}/phase1.db")
    Base.metadata.create_all(engine)
    tables = set(inspect(engine).get_table_names())
    assert {"booking", "booked_night", "email_log"}.issubset(tables)


def test_sqlite_falls_back_to_temp_when_dir_unwritable(monkeypatch, tmp_path):
    """Verify read-only container filesystems fall back to temp dir instead of crashing."""
    from pathlib import Path
    from app.db import normalize_db_url

    def fail_mkdir(self, *args, **kwargs):
        raise PermissionError("read-only filesystem")

    monkeypatch.setattr(Path, "mkdir", fail_mkdir)
    eng = make_engine(normalize_db_url("sqlite:///./readonly_data/app.db"))
    assert "vrindavan_app.db" in str(eng.url)


def test_healthz_and_security_headers(tmp_path):
    """Verify /healthz returns 200 ok and security headers are attached."""
    s = Settings(
        _env_file=None,
        DATABASE_URL=f"sqlite:///{tmp_path}/health.db",
        SERVE_STATIC=False,
    )
    app = create_app(s, start_scheduler=False)
    with TestClient(app) as client:
        res = client.get("/healthz")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
