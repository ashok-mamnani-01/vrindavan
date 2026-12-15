"""Tamper-proof, expiring, scoped tokens for owner decisions, guest cancellations, and admin sessions."""
from itsdangerous import BadSignature, URLSafeTimedSerializer

from app.config import Settings


def _ser(s: Settings, salt: str = "booking-decision") -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(s.SECRET_KEY, salt=salt)


def make_token(booking_id: int, scope: str, s: Settings) -> str:
    """Create a signed token bound to a booking id and scope ('decide' | 'cancel')."""
    return _ser(s).dumps({"b": booking_id, "s": scope})


def read_token(token: str, scope: str, s: Settings, max_age_hours: int) -> int:
    """Verify signature, expiry, and scope; return booking_id."""
    data = _ser(s).loads(token, max_age=max_age_hours * 3600)
    if data.get("s") != scope:
        raise BadSignature("wrong scope")
    return int(data["b"])


def make_admin_token(s: Settings) -> str:
    """Create a signed admin session cookie token."""
    return _ser(s, salt="admin-session").dumps({"role": "admin"})


def verify_admin_token(token: str, s: Settings, max_age_hours: int = 12) -> bool:
    """Return True if the signed admin session token is valid and unexpired."""
    try:
        data = _ser(s, salt="admin-session").loads(token, max_age=max_age_hours * 3600)
        return data.get("role") == "admin"
    except Exception:
        return False
