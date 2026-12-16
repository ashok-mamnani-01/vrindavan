"""Background jobs for 24h owner reminders and 48h pending booking expiry."""
import logging
from datetime import datetime, timedelta, timezone

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from sqlalchemy import select

from app.config import Settings
from app.models import Booking
from app.services.booking import expire_stale
from app.services.email import notify_expired, notify_reminder

log = logging.getLogger("jobs")


def run_expiry_and_reminders(
    session_factory,
    s: Settings,
    now: datetime | None = None,
) -> dict[str, list[int]]:
    """Expire stale pending requests (>48h) and send 24h owner reminders once."""
    current = now or datetime.now(timezone.utc).replace(tzinfo=None)
    reminded: list[int] = []
    expired: list[int] = []

    with session_factory() as db:
        expired = expire_stale(db, s, now=current)
        for booking_id in expired:
            notify_expired(db, booking_id, s)

        reminder_cutoff = current - timedelta(hours=s.REMINDER_HOURS)
        due_ids = list(
            db.scalars(
                select(Booking.id).where(
                    Booking.status == "pending",
                    Booking.reminder_sent.is_(False),
                    Booking.created_at < reminder_cutoff,
                )
            )
        )
        for booking_id in due_ids:
            booking = db.get(Booking, booking_id)
            if booking and booking.status == "pending" and not booking.reminder_sent:
                notify_reminder(db, booking.id, s)
                booking.reminder_sent = True
                db.commit()
                reminded.append(booking.id)

    return {"expired": expired, "reminded": reminded}


def start_jobs(session_factory, s: Settings) -> BackgroundScheduler:
    """Start the APScheduler background scheduler running every 15 minutes."""
    scheduler = BackgroundScheduler(timezone=s.TZ)
    scheduler.add_job(
        run_expiry_and_reminders,
        trigger=IntervalTrigger(minutes=15),
        args=[session_factory, s],
        id="expiry_and_reminders",
        replace_existing=True,
    )
    scheduler.start()
    log.info("Started APScheduler background job (15m interval)")
    return scheduler
