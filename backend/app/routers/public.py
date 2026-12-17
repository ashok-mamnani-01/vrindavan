"""Public API routes: config, availability, and booking creation."""
import os
from datetime import date, timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.config import Settings
from app.deps import get_app_settings, get_db, limiter
from app.schemas import AvailabilityResponse, BookingCreate, BookingCreateResponse, ConfigResponse
from app.services.availability import Err, availability, today_ist
from app.services.booking import Conflict, create_booking, expire_stale

router = APIRouter(prefix="/api", tags=["public"])


@router.get("/config", response_model=ConfigResponse)
def get_config(s: Settings = Depends(get_app_settings)) -> ConfigResponse:
    return ConfigResponse(
        maxNights=s.MAX_NIGHTS,
        advanceDays=s.ADVANCE_DAYS,
        maxGuests=s.MAX_GUESTS,
        checkinTime=s.CHECKIN_TIME,
        checkoutTime=s.CHECKOUT_TIME,
        caretakerWhatsapp=s.CARETAKER_WHATSAPP,
        propertyAddress=s.PROPERTY_ADDRESS,
        propertyMapUrl=s.PROPERTY_MAP_URL,
    )


@router.get("/availability", response_model=AvailabilityResponse)
def get_availability(
    from_date: date | None = Query(default=None, alias="from"),
    to_date: date | None = Query(default=None, alias="to"),
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
) -> AvailabilityResponse:
    expire_stale(db, s)
    today = today_ist()
    start = from_date or today
    end = to_date or (today + timedelta(days=s.ADVANCE_DAYS + s.MAX_NIGHTS))
    if end < start:
        raise HTTPException(status_code=422, detail="'to' date must be on or after 'from' date")
    data = availability(db, start, end)
    return AvailabilityResponse(**data)


def _dispatch_new_booking_emails(session_factory, booking_id: int, s: Settings) -> None:
    """Background task hook to send owner + guest notifications."""
    try:
        from app.services.email import notify_new_booking
    except ImportError:
        return
    with session_factory() as db:
        notify_new_booking(db, booking_id, s)


@router.post("/bookings", response_model=BookingCreateResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/hour")
def post_booking(
    request: Request,
    payload: BookingCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    s: Settings = Depends(get_app_settings),
) -> BookingCreateResponse:
    if payload.website:
        # Honeypot triggered: fake a normal response without storing or emailing.
        return BookingCreateResponse(ref=f"VR-{payload.checkIn.year}-0000", status="pending")

    client_ip = request.client.host if request.client else None
    try:
        booking = create_booking(
            db,
            {
                "name": payload.name,
                "email": str(payload.email),
                "phone": payload.phone,
                "guests": payload.guests,
                "comments": payload.comments,
                "check_in": payload.checkIn,
                "check_out": payload.checkOut,
                "website": payload.website,
                "ip": client_ip,
            },
            s,
        )
    except Err as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Conflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    if os.getenv("VERCEL") == "1" or os.getenv("VERCEL_ENV"):
        _dispatch_new_booking_emails(request.app.state.session_factory, booking.id, s)
    else:
        background_tasks.add_task(
            _dispatch_new_booking_emails,
            request.app.state.session_factory,
            booking.id,
            s,
        )
    return BookingCreateResponse(ref=booking.ref or f"VR-{booking.check_in.year}-{booking.id:04d}", status=booking.status)
