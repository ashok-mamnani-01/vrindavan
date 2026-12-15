"""Date range validation and availability queries (Asia/Kolkata)."""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.models import BookedNight

IST = ZoneInfo("Asia/Kolkata")


class Err(ValueError):
    """Domain validation error mapped to HTTP 422."""


def today_ist() -> date:
    """Return today's calendar date in Asia/Kolkata."""
    return datetime.now(IST).date()


def validate_range(check_in: date, check_out: date, s: Settings, today: date | None = None) -> int:
    """Validate check-in / check-out range and return number of nights."""
    t = today or today_ist()
    nights = (check_out - check_in).days
    if check_in < t:
        raise Err("Check-in can't be in the past")
    if nights < 1:
        raise Err("Check-out must be after check-in")
    if nights > s.MAX_NIGHTS:
        raise Err(f"Maximum {s.MAX_NIGHTS} nights per booking")
    if check_in > t + timedelta(days=s.ADVANCE_DAYS):
        raise Err(f"Bookings open up to {s.ADVANCE_DAYS} days ahead")
    return nights


def availability(db: Session, start: date, end: date) -> dict[str, list[str]]:
    """Return sorted ISO dates for booked (approved/blocked) and pending nights."""
    rows = db.execute(
        select(BookedNight.night, BookedNight.kind).where(
            BookedNight.night >= start,
            BookedNight.night <= end,
        )
    ).all()
    return {
        "booked": sorted(n.isoformat() for n, k in rows if k in ("approved", "blocked")),
        "pending": sorted(n.isoformat() for n, k in rows if k == "pending"),
    }
