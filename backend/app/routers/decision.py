"""Decision and guest-cancellation API routes (/api/decision/{token}, /api/cancel/{token})."""
import os

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from itsdangerous import BadSignature, SignatureExpired
from sqlalchemy.orm import Session

from app.config import Settings
from app.deps import get_app_settings, get_db
from app.models import Booking
from app.schemas import CancelInfo, DecisionAction, DecisionInfo
from app.services.availability import Err
from app.services.booking import AlreadyDecided, cancel_booking, decide, expire_stale
from app.services.email import notify_cancelled, notify_decision
from app.services.tokens import read_token

router = APIRouter(prefix="/api", tags=["decision"])


def _read_booking_from_token(token: str, scope: str, max_hours: int, db: Session, s: Settings) -> Booking:
    try:
        booking_id = read_token(token, scope, s, max_age_hours=max_hours)
    except (BadSignature, SignatureExpired) as exc:
        raise HTTPException(status_code=400, detail="This link is invalid or has expired.") from exc
    booking = db.get(Booking, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    return booking


def _to_decision_info(b: Booking) -> DecisionInfo:
    return DecisionInfo(
        ref=b.ref or f"VR-{b.check_in.year}-{b.id:04d}",
        name=b.name,
        email=b.email,
        phone=b.phone,
        guests=b.guests,
        comments=b.comments,
        checkIn=b.check_in,
        checkOut=b.check_out,
        nights=b.nights,
        status=b.status,
        rejectReason=b.reject_reason,
        decidedAt=b.decided_at,
    )


def _bg_notify(session_factory, fn, *args) -> None:
    with session_factory() as db:
        fn(db, *args)


@router.get("/decision/{token}", response_model=DecisionInfo)
def get_decision(
    token: str,
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
) -> DecisionInfo:
    expire_stale(db, s)
    booking = _read_booking_from_token(token, "decide", s.PENDING_EXPIRY_HOURS + 24, db, s)
    return _to_decision_info(booking)


@router.post("/decision/{token}", response_model=DecisionInfo)
def post_decision(
    token: str,
    payload: DecisionAction,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
) -> DecisionInfo:
    expire_stale(db, s)
    booking = _read_booking_from_token(token, "decide", s.PENDING_EXPIRY_HOURS + 24, db, s)
    try:
        updated = decide(db, booking.id, payload.action, payload.reason, via="email_link")
    except Err as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AlreadyDecided as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    if os.getenv("VERCEL") == "1" or os.getenv("VERCEL_ENV"):
        _bg_notify(request.app.state.session_factory, notify_decision, updated.id, s)
    else:
        background_tasks.add_task(_bg_notify, request.app.state.session_factory, notify_decision, updated.id, s)
    return _to_decision_info(updated)


@router.get("/cancel/{token}", response_model=CancelInfo)
def get_cancel(
    token: str,
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
) -> CancelInfo:
    max_hours = (s.ADVANCE_DAYS + s.MAX_NIGHTS + 14) * 24
    booking = _read_booking_from_token(token, "cancel", max_hours, db, s)
    return CancelInfo(
        ref=booking.ref or f"VR-{booking.check_in.year}-{booking.id:04d}",
        name=booking.name,
        checkIn=booking.check_in,
        checkOut=booking.check_out,
        nights=booking.nights,
        status=booking.status,
    )


@router.post("/cancel/{token}", response_model=CancelInfo)
def post_cancel(
    token: str,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
) -> CancelInfo:
    max_hours = (s.ADVANCE_DAYS + s.MAX_NIGHTS + 14) * 24
    booking = _read_booking_from_token(token, "cancel", max_hours, db, s)
    try:
        updated = cancel_booking(db, booking.id, via="guest_link")
    except AlreadyDecided as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    if os.getenv("VERCEL") == "1" or os.getenv("VERCEL_ENV"):
        _bg_notify(request.app.state.session_factory, notify_cancelled, updated.id, "guest", s)
    else:
        background_tasks.add_task(_bg_notify, request.app.state.session_factory, notify_cancelled, updated.id, "guest", s)
    return CancelInfo(
        ref=updated.ref or f"VR-{updated.check_in.year}-{updated.id:04d}",
        name=updated.name,
        checkIn=updated.check_in,
        checkOut=updated.check_out,
        nights=updated.nights,
        status=updated.status,
    )
