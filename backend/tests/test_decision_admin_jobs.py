"""Phase 4 TDD tests: /api/decision, /api/cancel, /api/admin/*, and expiry/reminder jobs."""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.jobs import run_expiry_and_reminders
from app.main import create_app
from app.models import Booking
from app.services.availability import today_ist
from app.services.tokens import make_token


@pytest.fixture
def env(tmp_path, monkeypatch):
    sent = []

    def fake_send_email(to, subject, html, text, s, reply_to=None, attachments=None):
        sent.append((to, subject))
        return True

    monkeypatch.setattr("app.services.email.send_email", fake_send_email)
    s = Settings(
        _env_file=None,
        DATABASE_URL=f"sqlite:///{tmp_path}/admin.db",
        SERVE_STATIC=False,
        SECRET_KEY="admin-test-secret",
        ADMIN_PASSWORD="super-secret-password",
        CRON_SECRET="cron-secret-123",
    )
    app = create_app(s, start_scheduler=False)
    with TestClient(app) as client:
        yield client, app, s, sent


def _create_booking_api(client, days_ahead=5, nights=2, email="guest@example.com"):
    today = today_ist()
    ci = today + timedelta(days=days_ahead)
    co = ci + timedelta(days=nights)
    res = client.post(
        "/api/bookings",
        json={
            "name": "Ravi Verma",
            "email": email,
            "phone": "+91 9811122233",
            "guests": 5,
            "comments": "Ravi, Neha, Kabir, Ira, Tara",
            "checkIn": ci.isoformat(),
            "checkOut": co.isoformat(),
            "website": "",
        },
    )
    assert res.status_code == 201
    return ci, co, res.json()["ref"]


def test_decision_token_validation_and_approve_flow(env):
    client, app, s, _ = env
    _create_booking_api(client)
    with app.state.session_factory() as db:
        booking = db.query(Booking).first()
        booking_id = booking.id

    bad_token = make_token(booking_id, "cancel", s)  # wrong scope
    assert client.get(f"/api/decision/{bad_token}").status_code == 400
    assert client.get("/api/decision/tampered-token").status_code == 400

    token = make_token(booking_id, "decide", s)
    info = client.get(f"/api/decision/{token}")
    assert info.status_code == 200
    assert info.json()["status"] == "pending"

    approve = client.post(f"/api/decision/{token}", json={"action": "approve"})
    assert approve.status_code == 200
    assert approve.json()["status"] == "approved"

    # Second attempt returns 409
    second = client.post(f"/api/decision/{token}", json={"action": "reject", "reason": "Too late"})
    assert second.status_code == 409


def test_decision_reject_requires_reason_and_releases_dates(env):
    client, app, s, _ = env
    ci, co, _ = _create_booking_api(client)
    with app.state.session_factory() as db:
        booking_id = db.query(Booking).first().id
    token = make_token(booking_id, "decide", s)

    assert client.post(f"/api/decision/{token}", json={"action": "reject", "reason": "  "}).status_code == 422
    rej = client.post(f"/api/decision/{token}", json={"action": "reject", "reason": "Water pump maintenance"})
    assert rej.status_code == 200
    assert rej.json()["status"] == "rejected"
    assert rej.json()["rejectReason"] == "Water pump maintenance"

    avail = client.get(f"/api/availability?from={ci.isoformat()}&to={co.isoformat()}").json()
    assert avail == {"booked": [], "pending": []}


def test_guest_cancel_flow(env):
    client, app, s, _ = env
    ci, co, _ = _create_booking_api(client)
    with app.state.session_factory() as db:
        booking_id = db.query(Booking).first().id

    assert client.get(f"/api/cancel/{make_token(booking_id, 'decide', s)}").status_code == 400
    ctok = make_token(booking_id, "cancel", s)
    assert client.get(f"/api/cancel/{ctok}").status_code == 200
    res = client.post(f"/api/cancel/{ctok}")
    assert res.status_code == 200
    assert res.json()["status"] == "cancelled"
    assert client.post(f"/api/cancel/{ctok}").status_code == 409

    avail = client.get(f"/api/availability?from={ci.isoformat()}&to={co.isoformat()}").json()
    assert avail == {"booked": [], "pending": []}


def test_admin_auth_bookings_blocks_and_email_logs(env):
    client, app, s, _ = env
    admin_hdr = {"X-Requested-With": "admin"}
    assert client.get("/api/admin/bookings").status_code == 401
    assert client.post("/api/admin/login", json={"password": s.ADMIN_PASSWORD}).status_code == 403
    assert client.post("/api/admin/login", json={"password": "wrong"}, headers=admin_hdr).status_code == 401

    login = client.post("/api/admin/login", json={"password": s.ADMIN_PASSWORD}, headers=admin_hdr)
    assert login.status_code == 200

    ci, co, _ = _create_booking_api(client, days_ahead=6, nights=1)
    listing = client.get("/api/admin/bookings?status=pending")
    assert listing.status_code == 200
    bookings = listing.json()
    assert len(bookings) == 1
    bid = bookings[0]["id"]

    # Approve via admin, then cancel via admin (reason required)
    assert client.post(f"/api/admin/bookings/{bid}/decision", json={"action": "approve"}, headers=admin_hdr).status_code == 200
    assert client.post(f"/api/admin/bookings/{bid}/decision", json={"action": "cancel"}, headers=admin_hdr).status_code == 422
    assert client.post(
        f"/api/admin/bookings/{bid}/decision",
        json={"action": "cancel", "reason": "Family emergency"},
        headers=admin_hdr,
    ).status_code == 200

    # Block and unblock dates
    block_start = today_ist() + timedelta(days=12)
    block_end = block_start + timedelta(days=2)
    assert client.post(
        "/api/admin/blocks",
        json={"start": block_start.isoformat(), "end": block_end.isoformat(), "reason": "Family Diwali"},
        headers=admin_hdr,
    ).status_code == 201
    blocks = client.get("/api/admin/blocks").json()
    assert len(blocks) == 2

    # Conflict blocking same dates
    assert client.post(
        "/api/admin/blocks",
        json={"start": block_start.isoformat(), "end": block_end.isoformat(), "reason": "Duplicate"},
        headers=admin_hdr,
    ).status_code == 409

    assert client.delete(
        f"/api/admin/blocks?start={block_start.isoformat()}&end={block_end.isoformat()}",
        headers=admin_hdr,
    ).status_code == 200
    assert client.get("/api/admin/blocks").json() == []

    # Email logs endpoint works
    assert client.get("/api/admin/email-logs").status_code == 200

    # Admin settings: read default ownerEmail, validate, update, and verify persistence
    settings_res = client.get("/api/admin/settings")
    assert settings_res.status_code == 200
    assert settings_res.json()["ownerEmail"] == s.OWNER_EMAIL

    assert client.post("/api/admin/settings", json={"ownerEmail": "new@owner.com"}).status_code == 403
    assert client.post("/api/admin/settings", json={"ownerEmail": "not-an-email"}, headers=admin_hdr).status_code == 422

    upd = client.post(
        "/api/admin/settings",
        json={"ownerEmail": "newowner@vrindavan.in", "emailMode": "live"},
        headers=admin_hdr,
    )
    assert upd.status_code == 200
    assert upd.json()["ownerEmail"] == "newowner@vrindavan.in"
    assert upd.json()["emailMode"] == "live"
    fetched = client.get("/api/admin/settings").json()
    assert fetched["ownerEmail"] == "newowner@vrindavan.in"
    assert fetched["emailMode"] == "live"

    # Subsequent booking notifies the updated owner email in live mode
    sent_before = len(env[3])
    _create_booking_api(client, days_ahead=18, nights=1, email="guest2@example.com")
    assert any(to == "newowner@vrindavan.in" for to, _ in env[3][sent_before:])
    assert any(to == "guest2@example.com" for to, _ in env[3][sent_before:])


def test_jobs_reminder_and_expiry_and_cron_endpoint(env):
    client, app, s, _ = env
    _create_booking_api(client, days_ahead=4, nights=1, email="one@example.com")
    _create_booking_api(client, days_ahead=10, nights=1, email="two@example.com")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    with app.state.session_factory() as db:
        b1, b2 = db.query(Booking).order_by(Booking.id).all()
        b1.created_at = now - timedelta(hours=25)  # due for 24h reminder
        b2.created_at = now - timedelta(hours=49)  # due for 48h expiry
        db.commit()
        b1_id, b2_id = b1.id, b2.id

    summary = run_expiry_and_reminders(app.state.session_factory, s, now=now)
    assert summary["reminded"] == [b1_id]
    assert summary["expired"] == [b2_id]

    with app.state.session_factory() as db:
        assert db.get(Booking, b1_id).reminder_sent is True
        assert db.get(Booking, b2_id).status == "expired"

    # Running again shouldn't re-remind b1
    summary2 = run_expiry_and_reminders(app.state.session_factory, s, now=now)
    assert summary2 == {"reminded": [], "expired": []}

    # Cron endpoint checks CRON_SECRET and supports both GET (Vercel Cron) and POST
    assert client.post("/api/cron/expire").status_code == 401
    assert client.get("/api/cron/expire", headers={"Authorization": f"Bearer {s.CRON_SECRET}"}).status_code == 200
    assert client.post("/api/cron/expire", headers={"X-Cron-Secret": s.CRON_SECRET}).status_code == 200
