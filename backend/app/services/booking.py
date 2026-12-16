"""Booking creation, atomic decisions, cancellations, owner blocks, and stale expiry."""
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import Settings
from app.models import BookedNight, Booking
from app.services.availability import Err, validate_range


class Conflict(Exception):
    """Double-booking / overlap conflict mapped to HTTP 409."""


class AlreadyDecided(Exception):
    """Booking was already approved/rejected/cancelled/expired, mapped to HTTP 409."""


def _utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _release(db: Session, booking_id: int) -> None:
    db.execute(delete(BookedNight).where(BookedNight.booking_id == booking_id))


def expire_stale(db: Session, s: Settings, now: datetime | None = None) -> list[int]:
    """Expire pending bookings older than PENDING_EXPIRY_HOURS and release their nights."""
    now = now or _utcnow_naive()
    cutoff = now - timedelta(hours=s.PENDING_EXPIRY_HOURS)
    ids = list(
        db.scalars(
            select(Booking.id).where(Booking.status == "pending", Booking.created_at < cutoff)
        )
    )
    expired_ids: list[int] = []
    for booking_id in ids:
        res = db.execute(
            update(Booking)
            .where(Booking.id == booking_id, Booking.status == "pending")
            .values(status="expired", decided_at=now, decided_via="auto_expire")
        )
        if res.rowcount == 1:
            _release(db, booking_id)
            expired_ids.append(booking_id)
    if expired_ids:
        db.commit()
    return expired_ids


def create_booking(db: Session, data: dict, s: Settings, today: date | None = None) -> Booking:
    """Validate and atomically create a pending booking plus its BookedNight locks."""
    if data.get("website"):
        raise Err("spam")
    nights = validate_range(data["check_in"], data["check_out"], s, today)
    if not (1 <= data["guests"] <= s.MAX_GUESTS):
        raise Err(f"Guests must be 1 to {s.MAX_GUESTS}")

    open_count = db.scalar(
        select(func.count())
        .select_from(Booking)
        .where(
            func.lower(Booking.email) == data["email"].lower(),
            Booking.status == "pending",
        )
    )
    if (open_count or 0) >= s.MAX_PENDING_PER_EMAIL:
        raise Err("You already have a pending request. Please wait for a reply.")

    booking = Booking(
        name=data["name"],
        email=data["email"],
        phone=data["phone"],
        guests=data["guests"],
        comments=data["comments"],
        check_in=data["check_in"],
        check_out=data["check_out"],
        nights=nights,
        status="pending",
        ip=data.get("ip"),
    )
    try:
        db.add(booking)
        db.flush()
        booking.ref = f"VR-{booking.check_in.year}-{booking.id:04d}"
        night_kind = "pending" if s.PENDING_BLOCKS else "pending"
        for i in range(nights):
            db.add(
                BookedNight(
                    night=booking.check_in + timedelta(days=i),
                    booking_id=booking.id,
                    kind=night_kind,
                )
            )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Conflict("Those dates were just taken. Please pick other dates.")
    return booking


def decide(
    db: Session,
    booking_id: int,
    action: str,
    reason: str | None = None,
    via: str = "email_link",
) -> Booking:
    """Atomically approve or reject a pending booking."""
    if action not in ("approve", "reject"):
        raise Err("Unknown action")
    if action == "reject" and (not reason or len(reason.strip()) < 3):
        raise Err("A reason is required to reject a booking")

    new_status = "approved" if action == "approve" else "rejected"
    res = db.execute(
        update(Booking)
        .where(Booking.id == booking_id, Booking.status == "pending")
        .values(
            status=new_status,
            reject_reason=reason.strip() if reason else None,
            decided_at=_utcnow_naive(),
            decided_via=via,
        )
    )
    if res.rowcount != 1:
        db.rollback()
        raise AlreadyDecided("This request has already been decided.")

    if action == "approve":
        db.execute(
            update(BookedNight)
            .where(BookedNight.booking_id == booking_id)
            .values(kind="approved")
        )
    else:
        _release(db, booking_id)

    db.commit()
    booking = db.get(Booking, booking_id)
    db.refresh(booking)
    return booking


def cancel_booking(db: Session, booking_id: int, via: str = "guest_link", reason: str | None = None) -> Booking:
    """Cancel a pending or approved booking and release its nights."""
    if via == "admin" and (not reason or len(reason.strip()) < 3):
        raise Err("A reason is required to cancel a booking")
    res = db.execute(
        update(Booking)
        .where(Booking.id == booking_id, Booking.status.in_(("pending", "approved")))
        .values(
            status="cancelled",
            decided_at=_utcnow_naive(),
            decided_via=via,
            reject_reason=reason.strip() if reason else None,
        )
    )
    if res.rowcount != 1:
        db.rollback()
        raise AlreadyDecided("This booking can no longer be cancelled.")
    _release(db, booking_id)
    db.commit()
    booking = db.get(Booking, booking_id)
    db.refresh(booking)
    return booking


def block_dates(db: Session, start: date, end: date, reason: str = "Owner hold") -> list[date]:
    """Block nights [start, end) for owner use. Raises Conflict if any night is already occupied."""
    days = (end - start).days
    if days < 1:
        raise Err("End date must be after start date")
    nights = [start + timedelta(days=i) for i in range(days)]
    conflicts = db.execute(
        select(BookedNight.night, BookedNight.kind, BookedNight.reason, Booking.name)
        .outerjoin(Booking, Booking.id == BookedNight.booking_id)
        .where(BookedNight.night.in_(nights))
        .order_by(BookedNight.night)
    ).all()
    if conflicts:
        details = "; ".join(
            f"{night.isoformat()} is held by {name or (held_reason or kind)} ({kind})"
            for night, kind, held_reason, name in conflicts
        )
        raise Conflict(f"Date conflicts: {details}")
    try:
        for night in nights:
            db.add(BookedNight(night=night, booking_id=None, kind="blocked", reason=reason.strip() or "Owner hold"))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Conflict("One or more dates are already booked or blocked.")
    return nights


def unblock_dates(db: Session, start: date, end: date) -> int:
    """Remove owner blocks in [start, end). Never removes booking nights."""
    res = db.execute(
        delete(BookedNight).where(
            BookedNight.kind == "blocked",
            BookedNight.night >= start,
            BookedNight.night < end,
        )
    )
    db.commit()
    return int(res.rowcount or 0)
