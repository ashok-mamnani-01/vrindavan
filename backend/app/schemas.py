"""Pydantic schemas for public, decision, cancel, and admin APIs."""
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator


class ConfigResponse(BaseModel):
    maxNights: int
    advanceDays: int
    maxGuests: int
    checkinTime: str
    checkoutTime: str
    caretakerWhatsapp: str
    propertyAddress: str
    propertyMapUrl: str


class AvailabilityResponse(BaseModel):
    booked: list[str]
    pending: list[str]


class BookingCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: EmailStr
    phone: str = Field(..., pattern=r"^\+?[0-9 \-]{8,15}$")
    guests: int = Field(..., ge=1)
    comments: str = Field(..., min_length=5, max_length=1000)
    checkIn: date
    checkOut: date
    website: str = ""

    @field_validator("name", "phone", "comments", mode="before")
    @classmethod
    def strip_text(cls, v: object) -> object:
        return v.strip() if isinstance(v, str) else v


class BookingCreateResponse(BaseModel):
    ref: str
    status: str


class DecisionInfo(BaseModel):
    ref: str
    name: str
    email: str
    phone: str
    guests: int
    comments: str
    checkIn: date
    checkOut: date
    nights: int
    status: str
    rejectReason: str | None = None
    decidedAt: datetime | None = None


class DecisionAction(BaseModel):
    action: Literal["approve", "reject"]
    reason: str | None = None


class CancelInfo(BaseModel):
    ref: str
    name: str
    checkIn: date
    checkOut: date
    nights: int
    status: str


class AdminLogin(BaseModel):
    password: str


class AdminBlockRequest(BaseModel):
    start: date
    end: date
    reason: str = Field(default="Owner hold", max_length=200)


class AdminSettingsResponse(BaseModel):
    ownerEmail: str
    emailMode: str
    testRecipient: str


class AdminSettingsUpdate(BaseModel):
    ownerEmail: EmailStr
    emailMode: Literal["live", "test"] | None = None
