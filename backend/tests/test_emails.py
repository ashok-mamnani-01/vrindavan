"""Phase 3 TDD tests: E1-E7 templates, XSS escaping, .ics attachment, EmailLog, and test-mode redirect."""
from datetime import date, timedelta

import pytest

from app import core
from app.config import Settings
from app.models import EmailLog
from app.services.booking import cancel_booking, create_booking, decide
from app.services.email import (
    build_ics,
    notify_cancelled,
    notify_decision,
    notify_expired,
    notify_new_booking,
    notify_reminder,
)


class CaptureSMTP:
    sent = []

    def __init__(self, *a, **k): ...
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def starttls(self, context=None): ...
    def login(self, u, p): ...
    def send_message(self, msg): CaptureSMTP.sent.append(msg)


@pytest.fixture
def env(tmp_path, monkeypatch):
    monkeypatch.setattr(core.smtplib, "SMTP", CaptureSMTP)
    CaptureSMTP.sent.clear()
    s = Settings(
        _env_file=None,
        SITE_URL="https://vrindavan.example.com",
        SECRET_KEY="email-test-secret",
        EMAIL_MODE="test",
        TEST_RECIPIENT="ashok.mamnani01@gmail.com",
        OWNER_EMAIL="chintankatira@gmail.com",
        DATABASE_URL=f"sqlite:///{tmp_path}/email.db",
    )
    sf = core.make_session_factory(s.DATABASE_URL)
    return sf, s


def _create_sample(db, s: Settings, comments="<script>alert(1)</script> Family of 4"):
    today = date(2026, 12, 16)
    return create_booking(
        db,
        {
            "name": "Asha Patel",
            "email": "guest@example.com",
            "phone": "+91 9876543210",
            "guests": 4,
            "comments": comments,
            "check_in": today + timedelta(days=2),
            "check_out": today + timedelta(days=4),
        },
        s,
        today=today,
    )


def _html_body(msg) -> str:
    html_part = msg.get_body(preferencelist=("html",))
    return html_part.get_content() if html_part else ""


def test_e1_and_e2_on_new_booking_escape_html_and_log(env):
    sf, s = env
    with sf() as db:
        b = _create_sample(db, s)
        notify_new_booking(db, b.id, s)
        logs = db.query(EmailLog).all()

    assert len(CaptureSMTP.sent) == 2
    assert len(logs) == 2
    assert all(log.status == "sent" for log in logs)
    assert all("ashok.mamnani01@gmail.com (test → " in log.to_email for log in logs)
    assert all(log.subject.startswith("[TEST → ") for log in logs)

    owner_msg, guest_msg = CaptureSMTP.sent
    assert owner_msg["To"] == "ashok.mamnani01@gmail.com"
    assert "[TEST → chintankatira@gmail.com]" in owner_msg["Subject"]
    assert owner_msg["Reply-To"] == "guest@example.com"
    owner_html = _html_body(owner_msg)
    assert "/decision/" in owner_html
    assert "?a=approve" in owner_html
    assert "?a=reject" in owner_html
    assert "<script>alert(1)</script>" not in owner_html
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in owner_html

    assert "[TEST → guest@example.com]" in guest_msg["Subject"]
    assert guest_msg["Reply-To"] == "chintankatira@gmail.com"
    assert "/cancel/" in _html_body(guest_msg)


def test_e3_approved_includes_ics_attachment(env):
    sf, s = env
    with sf() as db:
        b = _create_sample(db, s)
        b = decide(db, b.id, "approve")
        notify_decision(db, b.id, s)

    assert len(CaptureSMTP.sent) == 1
    msg = CaptureSMTP.sent[0]
    assert "confirmed" in msg["Subject"].lower()
    attachments = list(msg.iter_attachments())
    assert len(attachments) == 1
    assert attachments[0].get_filename().endswith(".ics")
    ics_bytes = build_ics(b, s)
    assert b"BEGIN:VCALENDAR" in ics_bytes
    assert b"Vrindavan" in ics_bytes


def test_e4_rejected_includes_exact_reason(env):
    sf, s = env
    with sf() as db:
        b = _create_sample(db, s)
        b = decide(db, b.id, "reject", "Family renovation that weekend")
        notify_decision(db, b.id, s)

    assert len(CaptureSMTP.sent) == 1
    msg = CaptureSMTP.sent[0]
    text_body = msg.get_body(preferencelist=("plain",)).get_content()
    html = _html_body(msg)
    assert "could not be confirmed due to the following reason:" in text_body
    assert "Family renovation that weekend" in html


def test_e5_e6_e7_and_failed_email_logged(env, monkeypatch):
    sf, s = env
    with sf() as db:
        b = _create_sample(db, s)
        notify_reminder(db, b.id, s)
        notify_expired(db, b.id, s)
        b = cancel_booking(db, b.id, via="guest_link")
        notify_cancelled(db, b.id, "guest", s)
        assert len(CaptureSMTP.sent) == 5  # E5(1) + E6(2) + E7(2)

        class BoomSMTP(CaptureSMTP):
            def login(self, u, p): raise RuntimeError("smtp down")

        monkeypatch.setattr(core.smtplib, "SMTP", BoomSMTP)
        notify_reminder(db, b.id, s)
        failed = db.query(EmailLog).filter(EmailLog.status == "failed").all()
        assert len(failed) == 1
        assert "smtp down" in (failed[0].error or "")


def test_from_email_override_used_when_set(monkeypatch):
    monkeypatch.setattr(core.smtplib, "SMTP", CaptureSMTP)
    CaptureSMTP.sent.clear()
    s = Settings(
        _env_file=None,
        SMTP_USER="c8b0f0001@smtp-brevo.com",
        FROM_EMAIL="ashok.mamnani01@gmail.com",
    )
    assert core.send_email("guest@example.com", "Hi", "<b>hi</b>", "hi", s) is True
    assert CaptureSMTP.sent[0]["From"] == "74 Vrindavan Bookings <ashok.mamnani01@gmail.com>"


def test_vercel_uses_brevo_api_first_and_falls_back_to_smtp(monkeypatch):
    import app.services.email as email_mod

    monkeypatch.setenv("VERCEL", "1")
    calls = []

    class FakeResp:
        def __init__(self, status_code, text="{}"):
            self.status_code = status_code
            self.text = text

    def fake_post(url, headers=None, json=None, timeout=None):
        calls.append((url, headers, json))
        return FakeResp(201, '{"messageId":"<m1>"}')

    monkeypatch.setattr(email_mod.httpx, "post", fake_post)
    monkeypatch.setattr(core.smtplib, "SMTP", CaptureSMTP)
    CaptureSMTP.sent.clear()

    s = Settings(
        _env_file=None,
        EMAIL_MODE="live",
        FROM_EMAIL="owner@vrindavan.in",
        BREVO_API_KEY="xkeysib-test-key",
    )
    assert core.send_email(
        "guest@example.com",
        "Confirmed",
        "<b>ok</b>",
        "ok",
        s,
        reply_to="owner@vrindavan.in",
        attachments=[("stay.ics", b"BEGIN:VCALENDAR", "text/calendar")],
    ) is True
    assert len(calls) == 1
    assert calls[0][0] == "https://api.brevo.com/v3/smtp/email"
    assert calls[0][1]["api-key"] == "xkeysib-test-key"
    assert calls[0][2]["attachment"][0]["name"] == "stay.ics"
    assert len(CaptureSMTP.sent) == 0

    # When Brevo REST API returns 401/error on Vercel, fall back to SMTP
    def failing_post(url, headers=None, json=None, timeout=None):
        return FakeResp(401, '{"code":"unauthorized"}')

    monkeypatch.setattr(email_mod.httpx, "post", failing_post)
    assert core.send_email("guest@example.com", "Confirmed", "<b>ok</b>", "ok", s) is True
    assert len(CaptureSMTP.sent) == 1


def test_smtp_falls_back_to_brevo_api_when_smtp_unavailable(monkeypatch):
    import app.services.email as email_mod

    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.delenv("VERCEL_ENV", raising=False)

    class BoomSMTP(CaptureSMTP):
        def login(self, u, p):
            raise OSError("port 587 blocked")

    class OkResp:
        status_code = 201
        text = '{"messageId":"<m2>"}'

    posted = []

    def fake_post(url, headers=None, json=None, timeout=None):
        posted.append(json)
        return OkResp()

    monkeypatch.setattr(core.smtplib, "SMTP", BoomSMTP)
    monkeypatch.setattr(email_mod.httpx, "post", fake_post)
    s = Settings(
        _env_file=None,
        EMAIL_MODE="live",
        FROM_EMAIL="owner@vrindavan.in",
        BREVO_API_KEY="xkeysib-test-key",
    )
    assert core.send_email("guest@example.com", "Hello", "<b>hi</b>", "hi", s) is True
    assert len(posted) == 1
    assert posted[0]["to"] == [{"email": "guest@example.com"}]
