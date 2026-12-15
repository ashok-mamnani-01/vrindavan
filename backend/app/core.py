"""Single-source re-exports matching Appendix A interface."""
from app.config import Settings
from app.db import Base, make_session_factory
from app.models import BookedNight, Booking, EmailLog
from app.services.availability import IST, Err, availability, today_ist, validate_range
from app.services.booking import AlreadyDecided, Conflict, create_booking, decide, expire_stale
from app.services.email import send_email, smtplib
from app.services.tokens import make_token, read_token

__all__ = [
    "IST",
    "Settings",
    "Err",
    "Conflict",
    "AlreadyDecided",
    "Base",
    "Booking",
    "BookedNight",
    "EmailLog",
    "make_session_factory",
    "today_ist",
    "validate_range",
    "expire_stale",
    "create_booking",
    "decide",
    "availability",
    "make_token",
    "read_token",
    "send_email",
    "smtplib",
]
