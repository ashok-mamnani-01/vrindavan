"""Appendix B core tests (adapted to import single-source app.core)."""
import threading
import time
from datetime import date, datetime, timedelta, timezone

import pytest
from itsdangerous import BadSignature, SignatureExpired

from app import core
from app.core import (
    AlreadyDecided,
    BookedNight,
    Booking,
    Conflict,
    Err,
    Settings,
    availability,
    create_booking,
    decide,
    expire_stale,
    make_session_factory,
    make_token,
    read_token,
    send_email,
    validate_range,
)

S = Settings(_env_file=None)
TODAY = date(2026, 12, 15)


@pytest.fixture
def SF(tmp_path):
    return make_session_factory(f"sqlite:///{tmp_path}/t.db")


def data(ci, co, email="a@x.com", **kw):
    d = dict(
        name="Asha",
        email=email,
        phone="+919999999999",
        guests=4,
        comments="Family of four",
        check_in=ci,
        check_out=co,
    )
    d.update(kw)
    return d


# ---- validation ----
def test_range_rules():
    assert validate_range(TODAY, TODAY + timedelta(1), S, TODAY) == 1
    assert validate_range(TODAY, TODAY + timedelta(2), S, TODAY) == 2
    for ci, co, msg in [
        (TODAY - timedelta(1), TODAY, "past"),
        (TODAY, TODAY, "after"),
        (TODAY, TODAY + timedelta(3), "Maximum"),
    ]:
        with pytest.raises(Err, match=msg):
            validate_range(ci, co, S, TODAY)


def test_90_day_boundary():
    ok = TODAY + timedelta(90)
    assert validate_range(ok, ok + timedelta(1), S, TODAY) == 1
    with pytest.raises(Err, match="90"):
        validate_range(ok + timedelta(1), ok + timedelta(2), S, TODAY)


# ---- overlap / turnover ----
def test_same_day_turnover_ok_and_overlap_rejected(SF):
    db = SF()
    create_booking(db, data(TODAY + timedelta(5), TODAY + timedelta(7)), S, TODAY)
    create_booking(db, data(TODAY + timedelta(7), TODAY + timedelta(8), email="b@x.com"), S, TODAY)
    with pytest.raises(Conflict):
        create_booking(db, data(TODAY + timedelta(6), TODAY + timedelta(8), email="c@x.com"), S, TODAY)
    a = availability(db, TODAY, TODAY + timedelta(30))
    assert a["pending"] == [(TODAY + timedelta(d)).isoformat() for d in (5, 6, 7)]
    assert db.query(Booking).count() == 2


def test_conflict_leaves_no_partial_nights(SF):
    db = SF()
    create_booking(db, data(TODAY + timedelta(6), TODAY + timedelta(7)), S, TODAY)
    with pytest.raises(Conflict):
        create_booking(db, data(TODAY + timedelta(5), TODAY + timedelta(7), email="b@x.com"), S, TODAY)
    nights = [n for n in availability(db, TODAY, TODAY + timedelta(20))["pending"]]
    assert nights == [(TODAY + timedelta(6)).isoformat()]


# ---- concurrency ----
def test_concurrent_same_dates_exactly_one_wins(SF):
    results = []

    def go(i):
        db = SF()
        try:
            create_booking(db, data(TODAY + timedelta(10), TODAY + timedelta(12), email=f"u{i}@x.com"), S, TODAY)
            results.append("ok")
        except Conflict:
            results.append("conflict")
        finally:
            db.close()

    ts = [threading.Thread(target=go, args=(i,)) for i in range(8)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert results.count("ok") == 1 and results.count("conflict") == 7


# ---- anti-abuse ----
def test_honeypot_and_pending_limit_and_guests(SF):
    db = SF()
    with pytest.raises(Err):
        create_booking(db, data(TODAY + timedelta(3), TODAY + timedelta(4), website="http://spam"), S, TODAY)
    create_booking(db, data(TODAY + timedelta(3), TODAY + timedelta(4)), S, TODAY)
    with pytest.raises(Err, match="pending"):
        create_booking(db, data(TODAY + timedelta(20), TODAY + timedelta(21), email="A@X.com"), S, TODAY)
    with pytest.raises(Err, match="Guests"):
        create_booking(db, data(TODAY + timedelta(20), TODAY + timedelta(21), email="z@x.com", guests=99), S, TODAY)


# ---- decisions ----
def test_approve_then_second_decision_blocked(SF):
    db = SF()
    b = create_booking(db, data(TODAY + timedelta(4), TODAY + timedelta(6)), S, TODAY)
    assert b.ref == f"VR-{b.check_in.year}-{b.id:04d}"
    assert decide(db, b.id, "approve").status == "approved"
    assert availability(db, TODAY, TODAY + timedelta(30))["booked"] and not availability(db, TODAY, TODAY + timedelta(30))["pending"]
    with pytest.raises(AlreadyDecided):
        decide(db, b.id, "reject", "changed my mind")
    with pytest.raises(AlreadyDecided):
        decide(db, b.id, "approve")


def test_reject_needs_reason_and_releases_dates(SF):
    db = SF()
    b = create_booking(db, data(TODAY + timedelta(4), TODAY + timedelta(5)), S, TODAY)
    for bad in (None, "", "  ", "ab"):
        with pytest.raises(Err):
            decide(db, b.id, "reject", bad)
    assert db.get(Booking, b.id).status == "pending"
    r = decide(db, b.id, "reject", "Maintenance that weekend")
    assert r.status == "rejected" and r.reject_reason == "Maintenance that weekend"
    assert availability(db, TODAY, TODAY + timedelta(30)) == {"booked": [], "pending": []}
    create_booking(db, data(TODAY + timedelta(4), TODAY + timedelta(5), email="b@x.com"), S, TODAY)


def test_concurrent_decisions_one_winner(SF):
    db = SF()
    b = create_booking(db, data(TODAY + timedelta(4), TODAY + timedelta(5)), S, TODAY)
    out = []

    def go(action):
        d = SF()
        try:
            decide(d, b.id, action, "no availability" if action == "reject" else None)
            out.append("won")
        except AlreadyDecided:
            out.append("lost")
        finally:
            d.close()

    ts = [threading.Thread(target=go, args=(a,)) for a in ["approve", "reject"] * 3]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert out.count("won") == 1 and out.count("lost") == 5


def test_expiry_releases_dates(SF):
    db = SF()
    b = create_booking(db, data(TODAY + timedelta(4), TODAY + timedelta(5)), S, TODAY)
    assert expire_stale(db, S) == []
    later = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=49)
    assert expire_stale(db, S, now=later) == [b.id]
    assert db.get(Booking, b.id).status == "expired"
    assert availability(db, TODAY, TODAY + timedelta(30))["pending"] == []


# ---- tokens ----
def test_tokens():
    t = make_token(7, "decide", S)
    assert read_token(t, "decide", S, 72) == 7
    with pytest.raises(BadSignature):
        read_token(t + "x", "decide", S, 72)
    with pytest.raises(BadSignature):
        read_token(t, "cancel", S, 72)
    with pytest.raises(BadSignature):
        read_token(make_token(7, "decide", Settings(_env_file=None, SECRET_KEY="other")), "decide", S, 72)
    time.sleep(1.1)
    with pytest.raises(SignatureExpired):
        read_token(t, "decide", S, 0)


# ---- email test mode ----
class FakeSMTP:
    sent = []

    def __init__(self, *a, **k): ...
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def starttls(self, context=None): ...
    def login(self, u, p): ...
    def send_message(self, m): FakeSMTP.sent.append(m)


def test_email_test_mode_redirects(monkeypatch):
    monkeypatch.setattr(core.smtplib, "SMTP", FakeSMTP)
    FakeSMTP.sent.clear()
    assert send_email(
        "guest@real.com",
        "Hello",
        "<b>hi</b>",
        "hi",
        S,
        reply_to="guest@real.com",
        attachments=[("stay.ics", b"BEGIN:VCALENDAR", "text/calendar")],
    )
    m = FakeSMTP.sent[0]
    assert m["To"] == "ashok.mamnani01@gmail.com"
    assert m["Subject"] == "[TEST → guest@real.com] Hello"
    assert m["Reply-To"] == "guest@real.com"
    assert any(p.get_filename() == "stay.ics" for p in m.iter_attachments())


def test_email_live_mode_goes_to_real(monkeypatch):
    monkeypatch.setattr(core.smtplib, "SMTP", FakeSMTP)
    FakeSMTP.sent.clear()
    send_email("guest@real.com", "Hello", "<b>hi</b>", "hi", Settings(_env_file=None, EMAIL_MODE="live"))
    assert FakeSMTP.sent[0]["To"] == "guest@real.com" and FakeSMTP.sent[0]["Subject"] == "Hello"


def test_email_failure_returns_false(monkeypatch):
    class Boom(FakeSMTP):
        def login(self, u, p): raise RuntimeError("auth failed")

    monkeypatch.setattr(core.smtplib, "SMTP", Boom)
    assert send_email("a@b.com", "s", "h", "t", S) is False
