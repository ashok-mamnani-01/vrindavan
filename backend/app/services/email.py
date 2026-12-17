"""Email rendering, .ics calendar invites, SMTP/Brevo API delivery, and EmailLog persistence."""
import base64
import logging
import os
import smtplib
import ssl
from contextvars import ContextVar
from datetime import datetime, time
from email.message import EmailMessage
from pathlib import Path
from zoneinfo import ZoneInfo

import httpx
from icalendar import Calendar, Event
from jinja2 import Environment, FileSystemLoader, select_autoescape
from sqlalchemy.orm import Session

from app.config import Settings
from app.models import AppSetting, Booking, EmailLog
from app.services.tokens import make_token

OWNER_EMAIL_SETTING_KEY = "owner_email"
EMAIL_MODE_SETTING_KEY = "email_mode"


def _get_setting(db: Session, key: str, default: str) -> str:
    row = db.get(AppSetting, key)
    if row and row.value.strip():
        return row.value.strip()
    return default


def get_owner_email(db: Session, s: Settings) -> str:
    """Return the DB-configured owner email if present, otherwise env default."""
    return _get_setting(db, OWNER_EMAIL_SETTING_KEY, s.OWNER_EMAIL)


def get_email_mode(db: Session, s: Settings) -> str:
    """Return the DB-configured email mode ('live' or 'test') if present, otherwise env default."""
    mode = _get_setting(db, EMAIL_MODE_SETTING_KEY, s.EMAIL_MODE).lower()
    return mode if mode in {"live", "test"} else s.EMAIL_MODE


def resolve_delivery_target(to: str, subject: str, s: Settings) -> tuple[str, str, str]:
    """Return (smtp_to, actual_subject, log_to_email) honoring test-mode redirection."""
    if s.EMAIL_MODE == "test":
        actual_subject = f"[TEST → {to}] {subject}"
        logged_to = f"{s.TEST_RECIPIENT} (test → {to})"[:254]
        return s.TEST_RECIPIENT, actual_subject, logged_to
    return to, subject, to[:254]

log = logging.getLogger("email")
_last_send_error: ContextVar[str | None] = ContextVar("_last_send_error", default=None)

_TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates" / "emails"
_env = Environment(
    loader=FileSystemLoader(str(_TEMPLATES_DIR)),
    autoescape=select_autoescape(["html", "xml"]),
)


def _parse_hhmm(value: str, default: tuple[int, int]) -> time:
    try:
        hh, mm = value.split(":")
        return time(int(hh), int(mm))
    except Exception:
        return time(*default)


def build_ics(booking: Booking, s: Settings) -> bytes:
    """Build a standard VCALENDAR invite for an approved stay."""
    tz = ZoneInfo(s.TZ)
    ci_time = _parse_hhmm(s.CHECKIN_TIME, (12, 0))
    co_time = _parse_hhmm(s.CHECKOUT_TIME, (11, 0))

    cal = Calendar()
    cal.add("prodid", "-//74 Vrindavan//Booking App//EN")
    cal.add("version", "2.0")

    event = Event()
    event.add("uid", f"{booking.ref or booking.id}@vrindavan74")
    event.add("summary", f"Stay at 74, Vrindavan ({booking.ref})")
    event.add("dtstart", datetime.combine(booking.check_in, ci_time, tzinfo=tz))
    event.add("dtend", datetime.combine(booking.check_out, co_time, tzinfo=tz))
    event.add("location", s.PROPERTY_ADDRESS)
    event.add(
        "description",
        f"Reference: {booking.ref}\nGuests: {booking.guests}\nNotes: {booking.comments}\nMap: {s.PROPERTY_MAP_URL}",
    )
    cal.add_component(event)
    return cal.to_ical()


def _is_vercel_runtime() -> bool:
    return os.getenv("VERCEL") == "1" or bool(os.getenv("VERCEL_ENV"))


def _send_via_brevo_api(
    to: str,
    subject: str,
    html: str,
    text: str,
    s: Settings,
    reply_to: str | None = None,
    attachments: list[tuple[str, bytes, str]] | None = None,
) -> tuple[bool, str | None]:
    sender_email = s.FROM_EMAIL or s.SMTP_USER
    payload: dict = {
        "sender": {"name": s.FROM_NAME, "email": sender_email},
        "to": [{"email": to}],
        "subject": subject,
        "htmlContent": html,
        "textContent": text,
    }
    if reply_to:
        payload["replyTo"] = {"email": reply_to}
    if attachments:
        payload["attachment"] = [
            {"name": fname, "content": base64.b64encode(data).decode("ascii")}
            for fname, data, _ in attachments
        ]
    try:
        resp = httpx.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={"api-key": s.BREVO_API_KEY, "Content-Type": "application/json"},
            json=payload,
            timeout=min(s.SMTP_TIMEOUT, 10),
        )
        if 200 <= resp.status_code < 300:
            log.info("email sent via Brevo API to %s", to)
            return True, None
        err = f"Brevo API {resp.status_code}: {resp.text[:350]}"
        log.warning("Brevo API failed for %s: %s", to, err)
        return False, err
    except Exception as exc:
        err = f"Brevo API error: {exc}"[:400]
        log.warning("Brevo API exception for %s: %s", to, err)
        return False, err


def _send_via_smtp(
    to: str,
    subject: str,
    html: str,
    text: str,
    s: Settings,
    reply_to: str | None = None,
    attachments: list[tuple[str, bytes, str]] | None = None,
    *,
    attempts: int | None = None,
    timeout: int | None = None,
) -> tuple[bool, str | None]:
    msg = EmailMessage()
    sender_email = s.FROM_EMAIL or s.SMTP_USER
    msg["From"] = f"{s.FROM_NAME} <{sender_email}>"
    msg["To"] = to
    msg["Subject"] = subject
    if reply_to:
        msg["Reply-To"] = reply_to
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")
    for fname, data, mime in attachments or []:
        maintype, subtype = mime.split("/")
        msg.add_attachment(data, maintype=maintype, subtype=subtype, filename=fname)

    ctx = ssl.create_default_context()
    last_err: Exception | None = None
    max_tries = attempts if attempts is not None else max(1, s.SMTP_ATTEMPTS)
    smtp_timeout = timeout if timeout is not None else s.SMTP_TIMEOUT
    for attempt in range(max_tries):
        try:
            with smtplib.SMTP(s.SMTP_HOST, s.SMTP_PORT, timeout=smtp_timeout) as srv:
                srv.starttls(context=ctx)
                srv.login(s.SMTP_USER, s.SMTP_PASSWORD)
                srv.send_message(msg)
            log.info("email sent via SMTP to %s", to)
            return True, None
        except Exception as exc:
            last_err = exc
            log.warning("email attempt %s failed: %s", attempt + 1, exc)
    err_str = str(last_err)[:500] if last_err else "Unknown SMTP failure"
    return False, err_str


def _send_with_error(
    to: str,
    subject: str,
    html: str,
    text: str,
    s: Settings,
    reply_to: str | None = None,
    attachments: list[tuple[str, bytes, str]] | None = None,
) -> tuple[bool, str | None]:
    to, subject, _ = resolve_delivery_target(to, subject, s)
    has_api = bool((s.BREVO_API_KEY or "").strip())
    is_vercel = _is_vercel_runtime()

    if is_vercel and has_api:
        ok, api_err = _send_via_brevo_api(to, subject, html, text, s, reply_to=reply_to, attachments=attachments)
        if ok:
            return True, None
        ok_smtp, smtp_err = _send_via_smtp(
            to,
            subject,
            html,
            text,
            s,
            reply_to=reply_to,
            attachments=attachments,
            attempts=1,
            timeout=min(s.SMTP_TIMEOUT, 8),
        )
        if ok_smtp:
            return True, None
        combined = f"{api_err} | SMTP fallback: {smtp_err}"[:500]
        log.error("email FAILED to %s: %s", to, combined)
        return False, combined

    ok_smtp, smtp_err = _send_via_smtp(to, subject, html, text, s, reply_to=reply_to, attachments=attachments)
    if ok_smtp:
        return True, None
    if has_api:
        ok_api, api_err = _send_via_brevo_api(to, subject, html, text, s, reply_to=reply_to, attachments=attachments)
        if ok_api:
            return True, None
        combined = f"SMTP: {smtp_err} | {api_err}"[:500]
        log.error("email FAILED to %s: %s", to, combined)
        return False, combined

    log.error("email FAILED to %s: %s", to, smtp_err)
    return False, smtp_err


def send_email(
    to: str,
    subject: str,
    html: str,
    text: str,
    s: Settings,
    reply_to: str | None = None,
    attachments: list[tuple[str, bytes, str]] | None = None,
) -> bool:
    """Send an email via SMTP with test-mode redirection and retries."""
    ok, err = _send_with_error(to, subject, html, text, s, reply_to=reply_to, attachments=attachments)
    _last_send_error.set(err)
    return ok


def send_and_log(
    db: Session,
    booking_id: int | None,
    kind: str,
    to: str,
    subject: str,
    html: str,
    text: str,
    s: Settings,
    reply_to: str | None = None,
    attachments: list[tuple[str, bytes, str]] | None = None,
) -> bool:
    """Send email and persist an EmailLog entry without throwing on SMTP failures."""
    effective_mode = get_email_mode(db, s)
    effective_settings = s if effective_mode == s.EMAIL_MODE else s.model_copy(update={"EMAIL_MODE": effective_mode})
    _, actual_subject, logged_to = resolve_delivery_target(to, subject, effective_settings)
    _last_send_error.set(None)
    ok = send_email(to, subject, html, text, effective_settings, reply_to=reply_to, attachments=attachments)
    err = None if ok else (_last_send_error.get() or "Email delivery failed")
    db.add(
        EmailLog(
            booking_id=booking_id,
            to_email=logged_to,
            subject=actual_subject[:255],
            kind=kind,
            status="sent" if ok else "failed",
            error=err,
        )
    )
    db.commit()
    return ok


def _render(template_base: str, context: dict) -> tuple[str, str]:
    html = _env.get_template(f"{template_base}.html").render(**context)
    text = _env.get_template(f"{template_base}.txt").render(**context)
    return html, text


def _dates_label(booking: Booking) -> str:
    return f"{booking.check_in.strftime('%d %b %Y')} → {booking.check_out.strftime('%d %b %Y')}"


def _owner_action_urls(booking: Booking, s: Settings) -> tuple[str, str]:
    token = make_token(booking.id, "decide", s)
    base = s.SITE_URL.rstrip("/")
    return f"{base}/decision/{token}?a=approve", f"{base}/decision/{token}?a=reject"


def _cancel_url(booking: Booking, s: Settings) -> str:
    token = make_token(booking.id, "cancel", s)
    return f"{s.SITE_URL.rstrip('/')}/cancel/{token}"


def _base_context(booking: Booking, s: Settings, heading: str) -> dict:
    return {
        "booking": booking,
        "heading": heading,
        "dates_label": _dates_label(booking),
        "site_url": s.SITE_URL.rstrip("/"),
        "expiry_hours": s.PENDING_EXPIRY_HOURS,
        "checkin_time": s.CHECKIN_TIME,
        "checkout_time": s.CHECKOUT_TIME,
        "property_address": s.PROPERTY_ADDRESS,
        "property_map_url": s.PROPERTY_MAP_URL,
        "caretaker_phone": s.CARETAKER_PHONE,
    }


def notify_new_booking(db: Session, booking_id: int, s: Settings) -> None:
    """Send E1 (owner approval request) and E2 (guest acknowledgement)."""
    booking = db.get(Booking, booking_id)
    if not booking:
        return
    owner_email = get_owner_email(db, s)
    dates = _dates_label(booking)
    approve_url, reject_url = _owner_action_urls(booking, s)

    e1_ctx = {
        **_base_context(booking, s, "New booking request"),
        "approve_url": approve_url,
        "reject_url": reject_url,
        "is_reminder": False,
    }
    e1_html, e1_text = _render("e1_owner_new", e1_ctx)
    send_and_log(
        db,
        booking.id,
        "E1_owner_new",
        owner_email,
        f"New booking request: {booking.name}, {dates} ({booking.nights} night(s))",
        e1_html,
        e1_text,
        s,
        reply_to=booking.email,
    )

    e2_ctx = {
        **_base_context(booking, s, "We received your request"),
        "cancel_url": _cancel_url(booking, s),
    }
    e2_html, e2_text = _render("e2_guest_received", e2_ctx)
    send_and_log(
        db,
        booking.id,
        "E2_guest_received",
        booking.email,
        f"We got your request for 74, Vrindavan ({booking.ref})",
        e2_html,
        e2_text,
        s,
        reply_to=owner_email,
    )


def notify_decision(db: Session, booking_id: int, s: Settings) -> None:
    """Send E3 (confirmed + .ics) or E4 (rejected with reason) to guest."""
    booking = db.get(Booking, booking_id)
    if not booking:
        return
    owner_email = get_owner_email(db, s)
    dates = _dates_label(booking)
    if booking.status == "approved":
        ctx = {
            **_base_context(booking, s, "Your booking is confirmed"),
            "cancel_url": _cancel_url(booking, s),
        }
        html, text = _render("e3_guest_confirmed", ctx)
        ics = build_ics(booking, s)
        send_and_log(
            db,
            booking.id,
            "E3_guest_confirmed",
            booking.email,
            f"✅ Your booking is confirmed: {dates}",
            html,
            text,
            s,
            reply_to=owner_email,
            attachments=[(f"{booking.ref or 'vrindavan'}.ics", ics, "text/calendar")],
        )
    elif booking.status == "rejected":
        ctx = _base_context(booking, s, "Booking update")
        html, text = _render("e4_guest_rejected", ctx)
        send_and_log(
            db,
            booking.id,
            "E4_guest_rejected",
            booking.email,
            "Your booking could not be confirmed",
            html,
            text,
            s,
            reply_to=owner_email,
        )


def notify_reminder(db: Session, booking_id: int, s: Settings) -> None:
    """Send E5 reminder to owner for unanswered pending booking."""
    booking = db.get(Booking, booking_id)
    if not booking:
        return
    owner_email = get_owner_email(db, s)
    approve_url, reject_url = _owner_action_urls(booking, s)
    ctx = {
        **_base_context(booking, s, "Reminder: pending booking request"),
        "approve_url": approve_url,
        "reject_url": reject_url,
        "is_reminder": True,
    }
    html, text = _render("e1_owner_new", ctx)
    send_and_log(
        db,
        booking.id,
        "E5_owner_reminder",
        owner_email,
        f"Reminder: pending request from {booking.name}",
        html,
        text,
        s,
        reply_to=booking.email,
    )


def notify_expired(db: Session, booking_id: int, s: Settings) -> None:
    """Send E6 expiry notice to both guest and owner."""
    booking = db.get(Booking, booking_id)
    if not booking:
        return
    owner_email = get_owner_email(db, s)
    ctx = _base_context(booking, s, "Booking request expired")
    html, text = _render("e6_expired", ctx)
    send_and_log(db, booking.id, "E6_expired_guest", booking.email, "Request expired", html, text, s, reply_to=owner_email)
    send_and_log(db, booking.id, "E6_expired_owner", owner_email, "Request expired", html, text, s, reply_to=booking.email)


def notify_cancelled(db: Session, booking_id: int, cancelled_by: str, s: Settings) -> None:
    """Send E7 cancellation notice to both guest and owner."""
    booking = db.get(Booking, booking_id)
    if not booking:
        return
    owner_email = get_owner_email(db, s)
    ctx = {
        **_base_context(booking, s, "Booking cancelled"),
        "cancelled_by": cancelled_by,
        "cancellation_reason": booking.reject_reason if cancelled_by == "owner" else None,
    }
    html, text = _render("e7_cancelled", ctx)
    send_and_log(db, booking.id, "E7_cancelled_guest", booking.email, "Booking cancelled", html, text, s, reply_to=owner_email)
    send_and_log(db, booking.id, "E7_cancelled_owner", owner_email, "Booking cancelled", html, text, s, reply_to=booking.email)
