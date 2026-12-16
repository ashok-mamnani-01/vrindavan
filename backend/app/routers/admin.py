"""Admin dashboard and scheduled cron routes."""
import secrets
from datetime import date, datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Query, Request, Response, status
from pydantic import BaseModel
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import Settings
from app.deps import get_app_settings, get_db, limiter
from app.jobs import run_expiry_and_reminders
from app.models import AppSetting, BookedNight, Booking, EmailLog
from app.schemas import AdminBlockRequest, AdminLogin, AdminSettingsResponse, AdminSettingsUpdate
from app.services.availability import Err
from app.services.booking import AlreadyDecided, Conflict, block_dates, cancel_booking, decide, unblock_dates
from app.services.email import (
    EMAIL_MODE_SETTING_KEY,
    OWNER_EMAIL_SETTING_KEY,
    get_email_mode,
    get_owner_email,
    notify_cancelled,
    notify_decision,
)
from app.services.tokens import make_admin_token, verify_admin_token

router = APIRouter(prefix="/api", tags=["admin"])
COOKIE_NAME = "vrindavan_admin"


class AdminBookingDecision(BaseModel):
    action: Literal["approve", "reject", "cancel"]
    reason: str | None = None


def require_admin(
    vrindavan_admin: str | None = Cookie(default=None),
    s: Settings = Depends(get_app_settings),
) -> None:
    if not vrindavan_admin or not verify_admin_token(vrindavan_admin, s):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin login required.")


def require_admin_write(
    request: Request,
    _: None = Depends(require_admin),
    x_requested_with: str | None = Header(default=None, alias="X-Requested-With"),
) -> None:
    if x_requested_with != "admin":
        raise HTTPException(status_code=403, detail="Invalid request header.")


def _bg_notify(session_factory, fn, *args) -> None:
    with session_factory() as db:
        fn(db, *args)


@router.post("/admin/login")
@limiter.limit("5/15minutes")
def admin_login(
    request: Request,
    payload: AdminLogin,
    response: Response,
    x_requested_with: str | None = Header(default=None, alias="X-Requested-With"),
    s: Settings = Depends(get_app_settings),
):
    if x_requested_with != "admin":
        raise HTTPException(status_code=403, detail="Invalid request header.")
    if not secrets.compare_digest(payload.password, s.ADMIN_PASSWORD):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect password.")
    token = make_admin_token(s)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=(s.APP_ENV == "production"),
        max_age=8 * 3600,
    )
    return {"authenticated": True}


@router.post("/admin/logout", dependencies=[Depends(require_admin_write)])
def admin_logout(response: Response):
    response.delete_cookie(COOKIE_NAME)
    return {"authenticated": False}


@router.get("/admin/me", dependencies=[Depends(require_admin)])
def admin_me():
    return {"authenticated": True}


@router.get("/admin/stats", dependencies=[Depends(require_admin)])
def admin_stats(db: Session = Depends(get_db), s: Settings = Depends(get_app_settings)):
    today = datetime.now(ZoneInfo(s.TZ)).date()
    month_start = today.replace(day=1)
    month_end = (month_start.replace(day=28) + timedelta(days=4)).replace(day=1)
    horizon = today + timedelta(days=90)
    pending_count = len(db.scalars(select(Booking.id).where(Booking.status == "pending")).all())
    upcoming_count = len(db.scalars(select(Booking.id).where(Booking.status == "approved", Booking.check_out >= today)).all())
    nights_month = len(db.scalars(select(BookedNight.night).where(BookedNight.kind == "approved", BookedNight.night >= month_start, BookedNight.night < month_end)).all())
    occupied_90 = len(db.scalars(select(BookedNight.night).where(BookedNight.kind == "approved", BookedNight.night >= today, BookedNight.night < horizon)).all())
    return {"pending": pending_count, "upcoming": upcoming_count, "nightsThisMonth": nights_month, "occupancyNext90Days": round(occupied_90 / 90 * 100)}


@router.get("/admin/calendar", dependencies=[Depends(require_admin)])
def admin_calendar(month: str = Query(..., pattern=r"^\d{4}-\d{2}$"), db: Session = Depends(get_db)):
    year, month_number = map(int, month.split("-"))
    start = date(year, month_number, 1)
    end = date(year + (month_number == 12), month_number % 12 + 1, 1)
    rows = db.execute(select(BookedNight, Booking).outerjoin(Booking, BookedNight.booking_id == Booking.id).where(BookedNight.night >= start, BookedNight.night < end).order_by(BookedNight.night)).all()
    return [{"night": night.night.isoformat(), "kind": night.kind, "reason": night.reason, "name": booking.name if booking else None, "ref": booking.ref if booking else None} for night, booking in rows]


@router.get("/admin/bookings", dependencies=[Depends(require_admin)])
def list_bookings(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
):
    stmt = select(Booking).order_by(Booking.created_at.desc(), Booking.id.desc())
    if status_filter:
        stmt = stmt.where(Booking.status == status_filter)
    if search:
        needle = f"%{search.strip()}%"
        stmt = stmt.where(or_(Booking.name.ilike(needle), Booking.email.ilike(needle), Booking.phone.ilike(needle), Booking.ref.ilike(needle)))
    rows = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    return [
        {
            "id": b.id,
            "ref": b.ref,
            "name": b.name,
            "email": b.email,
            "phone": b.phone,
            "guests": b.guests,
            "comments": b.comments,
            "checkIn": b.check_in.isoformat(),
            "checkOut": b.check_out.isoformat(),
            "nights": b.nights,
            "status": b.status,
            "rejectReason": b.reject_reason,
            "decidedAt": b.decided_at.isoformat() if b.decided_at else None,
            "decidedVia": b.decided_via,
            "createdAt": b.created_at.isoformat(),
        }
        for b in rows
    ]


@router.post("/admin/bookings/{booking_id}/decision", dependencies=[Depends(require_admin_write)])
def admin_decide(
    booking_id: int,
    payload: AdminBookingDecision,
    request: Request,
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
):
    try:
        if payload.action in ("approve", "reject"):
            updated = decide(db, booking_id, payload.action, payload.reason, via="admin")
            _bg_notify(request.app.state.session_factory, notify_decision, updated.id, s)
        else:
            updated = cancel_booking(db, booking_id, via="admin", reason=payload.reason)
            _bg_notify(request.app.state.session_factory, notify_cancelled, updated.id, "owner", s)
    except Err as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AlreadyDecided as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"id": updated.id, "ref": updated.ref, "status": updated.status, "rejectReason": updated.reject_reason}


@router.get("/admin/blocks", dependencies=[Depends(require_admin)])
def list_blocks(db: Session = Depends(get_db)):
    rows = db.scalars(select(BookedNight).where(BookedNight.kind == "blocked").order_by(BookedNight.night)).all()
    return [{"night": r.night.isoformat(), "reason": r.reason} for r in rows]


@router.post("/admin/blocks", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin_write)])
def create_blocks(payload: AdminBlockRequest, db: Session = Depends(get_db)):
    try:
        nights = block_dates(db, payload.start, payload.end, payload.reason)
    except Err as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Conflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"blocked": [n.isoformat() for n in nights]}


@router.delete("/admin/blocks", dependencies=[Depends(require_admin_write)])
def delete_blocks(
    start: date = Query(...),
    end: date = Query(...),
    db: Session = Depends(get_db),
):
    if end <= start:
        raise HTTPException(status_code=422, detail="End date must be after start date")
    removed = unblock_dates(db, start, end)
    return {"removed": removed}


@router.get("/admin/email-logs", dependencies=[Depends(require_admin)])
def list_email_logs(db: Session = Depends(get_db)):
    rows = db.scalars(select(EmailLog).order_by(EmailLog.created_at.desc(), EmailLog.id.desc()).limit(100)).all()
    return [
        {
            "id": r.id,
            "bookingId": r.booking_id,
            "toEmail": r.to_email,
            "subject": r.subject,
            "kind": r.kind,
            "status": r.status,
            "error": r.error,
            "createdAt": r.created_at.isoformat(),
        }
        for r in rows
    ]


def _upsert_setting(db: Session, key: str, value: str) -> None:
    row = db.get(AppSetting, key)
    if row:
        row.value = value
    else:
        db.add(AppSetting(key=key, value=value))


@router.get("/admin/settings", response_model=AdminSettingsResponse, dependencies=[Depends(require_admin)])
def get_admin_settings(
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
) -> AdminSettingsResponse:
    return AdminSettingsResponse(
        ownerEmail=get_owner_email(db, s),
        emailMode=get_email_mode(db, s),
        testRecipient=s.TEST_RECIPIENT,
    )


@router.post("/admin/settings", response_model=AdminSettingsResponse, dependencies=[Depends(require_admin_write)])
def update_admin_settings(
    payload: AdminSettingsUpdate,
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
) -> AdminSettingsResponse:
    clean_email = str(payload.ownerEmail).strip()
    _upsert_setting(db, OWNER_EMAIL_SETTING_KEY, clean_email)
    if payload.emailMode is not None:
        _upsert_setting(db, EMAIL_MODE_SETTING_KEY, payload.emailMode)
    db.commit()
    return AdminSettingsResponse(
        ownerEmail=clean_email,
        emailMode=get_email_mode(db, s),
        testRecipient=s.TEST_RECIPIENT,
    )


@router.api_route("/cron/expire", methods=["GET", "POST"])
def cron_expire(
    request: Request,
    authorization: str | None = Header(default=None),
    x_cron_secret: str | None = Header(default=None),
    s: Settings = Depends(get_app_settings),
):
    token = x_cron_secret
    if not token and authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
    if not token or not secrets.compare_digest(token, s.CRON_SECRET):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid cron secret.")
    return run_expiry_and_reminders(request.app.state.session_factory, s)

