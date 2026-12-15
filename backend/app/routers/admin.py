"""Admin dashboard and scheduled cron routes."""
import secrets
from datetime import date
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, Header, HTTPException, Query, Request, Response, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.deps import get_app_settings, get_db, limiter
from app.jobs import run_expiry_and_reminders
from app.models import BookedNight, Booking, EmailLog
from app.schemas import AdminBlockRequest, AdminLogin
from app.services.availability import Err
from app.services.booking import AlreadyDecided, Conflict, block_dates, cancel_booking, decide, unblock_dates
from app.services.email import notify_cancelled, notify_decision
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


def _bg_notify(session_factory, fn, *args) -> None:
    with session_factory() as db:
        fn(db, *args)


@router.post("/admin/login")
@limiter.limit("10/15minutes")
def admin_login(
    request: Request,
    payload: AdminLogin,
    response: Response,
    s: Settings = Depends(get_app_settings),
):
    if not secrets.compare_digest(payload.password, s.ADMIN_PASSWORD):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect password.")
    token = make_admin_token(s)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=(s.APP_ENV == "production"),
        max_age=12 * 3600,
    )
    return {"authenticated": True}


@router.post("/admin/logout")
def admin_logout(response: Response):
    response.delete_cookie(COOKIE_NAME)
    return {"authenticated": False}


@router.get("/admin/me", dependencies=[Depends(require_admin)])
def admin_me():
    return {"authenticated": True}


@router.get("/admin/bookings", dependencies=[Depends(require_admin)])
def list_bookings(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    stmt = select(Booking).order_by(Booking.created_at.desc(), Booking.id.desc())
    if status_filter:
        stmt = stmt.where(Booking.status == status_filter)
    rows = db.scalars(stmt).all()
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


@router.post("/admin/bookings/{booking_id}/decision", dependencies=[Depends(require_admin)])
def admin_decide(
    booking_id: int,
    payload: AdminBookingDecision,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
):
    try:
        if payload.action in ("approve", "reject"):
            updated = decide(db, booking_id, payload.action, payload.reason, via="admin")
            background_tasks.add_task(_bg_notify, request.app.state.session_factory, notify_decision, updated.id, s)
        else:
            updated = cancel_booking(db, booking_id, via="admin")
            background_tasks.add_task(_bg_notify, request.app.state.session_factory, notify_cancelled, updated.id, "owner", s)
    except Err as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AlreadyDecided as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"id": updated.id, "ref": updated.ref, "status": updated.status, "rejectReason": updated.reject_reason}


@router.get("/admin/blocks", dependencies=[Depends(require_admin)])
def list_blocks(db: Session = Depends(get_db)):
    rows = db.scalars(select(BookedNight).where(BookedNight.kind == "blocked").order_by(BookedNight.night)).all()
    return [{"night": r.night.isoformat(), "reason": r.reason} for r in rows]


@router.post("/admin/blocks", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin)])
def create_blocks(payload: AdminBlockRequest, db: Session = Depends(get_db)):
    try:
        nights = block_dates(db, payload.start, payload.end, payload.reason)
    except Err as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Conflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"blocked": [n.isoformat() for n in nights]}


@router.delete("/admin/blocks", dependencies=[Depends(require_admin)])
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


@router.post("/cron/expire")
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
