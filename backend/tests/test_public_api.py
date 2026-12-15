"""Phase 2 TDD tests for public API endpoints (/api/config, /api/availability, /api/bookings)."""
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.models import BookedNight, Booking
from app.services.availability import today_ist


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr("app.services.email.send_email", lambda *a, **kw: True)
    s = Settings(
        _env_file=None,
        DATABASE_URL=f"sqlite:///{tmp_path}/api.db",
        SERVE_STATIC=False,
        SECRET_KEY="test-secret-key",
    )
    app = create_app(s, start_scheduler=False)
    with TestClient(app) as c:
        yield c, app


def _payload(ci: date, co: date, **overrides):
    data = {
        "name": "Asha Patel",
        "email": "asha@example.com",
        "phone": "+91 9876543210",
        "guests": 4,
        "comments": "4 family members: Asha, Raj, Meera, Dev",
        "checkIn": ci.isoformat(),
        "checkOut": co.isoformat(),
        "website": "",
    }
    data.update(overrides)
    return data


def test_get_config(client):
    c, _ = client
    res = c.get("/api/config")
    assert res.status_code == 200
    body = res.json()
    assert body["maxNights"] == 2
    assert body["advanceDays"] == 90
    assert body["maxGuests"] == 12
    assert body["checkinTime"] == "12:00"
    assert body["checkoutTime"] == "11:00"


def test_create_booking_and_availability(client):
    c, _ = client
    today = today_ist()
    ci = today + timedelta(days=5)
    co = today + timedelta(days=7)

    res = c.post("/api/bookings", json=_payload(ci, co))
    assert res.status_code == 201
    body = res.json()
    assert body["status"] == "pending"
    assert body["ref"].startswith(f"VR-{ci.year}-")

    avail = c.get(f"/api/availability?from={today.isoformat()}&to={(today + timedelta(days=30)).isoformat()}")
    assert avail.status_code == 200
    assert avail.json() == {
        "booked": [],
        "pending": [ci.isoformat(), (ci + timedelta(days=1)).isoformat()],
    }


def test_same_day_turnover_allowed_and_overlap_returns_409(client):
    c, _ = client
    today = today_ist()
    ci = today + timedelta(days=10)
    co = today + timedelta(days=12)

    assert c.post("/api/bookings", json=_payload(ci, co, email="one@example.com")).status_code == 201
    # Check-in on previous checkout day is allowed
    assert c.post("/api/bookings", json=_payload(co, co + timedelta(days=1), email="two@example.com")).status_code == 201
    # Overlapping middle night returns 409
    conflict = c.post("/api/bookings", json=_payload(ci + timedelta(days=1), co + timedelta(days=1), email="three@example.com"))
    assert conflict.status_code == 409


def test_validation_errors_return_422(client):
    c, _ = client
    today = today_ist()
    # Past date
    assert c.post("/api/bookings", json=_payload(today - timedelta(days=1), today)).status_code == 422
    # 3 nights
    assert c.post("/api/bookings", json=_payload(today + timedelta(days=2), today + timedelta(days=5))).status_code == 422
    # Day 91
    assert c.post("/api/bookings", json=_payload(today + timedelta(days=91), today + timedelta(days=92))).status_code == 422
    # Bad phone
    assert c.post("/api/bookings", json=_payload(today + timedelta(days=2), today + timedelta(days=3), phone="abc")).status_code == 422
    # Too many guests
    assert c.post("/api/bookings", json=_payload(today + timedelta(days=2), today + timedelta(days=3), guests=99)).status_code == 422


def test_honeypot_fakes_success_without_saving(client):
    c, app = client
    today = today_ist()
    res = c.post(
        "/api/bookings",
        json=_payload(today + timedelta(days=3), today + timedelta(days=4), website="https://spam.example"),
    )
    assert res.status_code == 201
    assert res.json()["status"] == "pending"
    with app.state.session_factory() as db:
        assert db.query(Booking).count() == 0


def test_availability_lazily_expires_stale_pending(client):
    c, app = client
    today = today_ist()
    ci = today + timedelta(days=4)
    co = today + timedelta(days=5)
    assert c.post("/api/bookings", json=_payload(ci, co)).status_code == 201

    with app.state.session_factory() as db:
        b = db.query(Booking).first()
        b.created_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=50)
        db.commit()

    avail = c.get(f"/api/availability?from={today.isoformat()}&to={(today + timedelta(days=10)).isoformat()}")
    assert avail.status_code == 200
    assert avail.json() == {"booked": [], "pending": []}


def test_owner_blocked_nights_appear_as_booked(client):
    c, app = client
    today = today_ist()
    blocked_day = today + timedelta(days=8)
    with app.state.session_factory() as db:
        db.add(BookedNight(night=blocked_day, booking_id=None, kind="blocked", reason="Family gathering"))
        db.commit()

    avail = c.get(f"/api/availability?from={today.isoformat()}&to={(today + timedelta(days=15)).isoformat()}")
    assert avail.status_code == 200
    assert blocked_day.isoformat() in avail.json()["booked"]
