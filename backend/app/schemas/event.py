import re
from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

TIME_PATTERN = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

EventMode = Literal["ONLINE", "OFFLINE"]


def _clean_optional_str(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


class EventCreate(BaseModel):
    name: str = Field(min_length=3, max_length=200)
    slug: str | None = Field(default=None, max_length=180)
    description: str = Field(min_length=10, max_length=5000)
    category: str = Field(min_length=2, max_length=80)
    event_date: date
    start_time: str
    end_time: str
    mode: EventMode = "OFFLINE"
    venue: str = Field(min_length=2, max_length=300)
    organizer_name: str = Field(min_length=2, max_length=150)
    contact_email: EmailStr
    contact_phone: str | None = Field(default=None, max_length=30)
    banner_url: str | None = Field(default=None, max_length=500)
    logo_url: str | None = Field(default=None, max_length=500)
    gallery_urls: list[str] = Field(default_factory=list)
    promo_video_url: str | None = Field(default=None, max_length=500)

    @field_validator("slug", "contact_phone", "banner_url", "logo_url", "promo_video_url", mode="before")
    @classmethod
    def normalize_optional(cls, v: str | None) -> str | None:
        return _clean_optional_str(v)

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str | None) -> str | None:
        if v is not None:
            normalized = v.lower()
            if not SLUG_PATTERN.match(normalized):
                raise ValueError(
                    "Slug may only contain lowercase letters, numbers, and single hyphens."
                )
            return normalized
        return v

    @field_validator("start_time", "end_time")
    @classmethod
    def validate_time_format(cls, v: str) -> str:
        cleaned = v.strip()
        if not TIME_PATTERN.match(cleaned):
            raise ValueError("Time must be in HH:MM 24-hour format.")
        return cleaned

    @model_validator(mode="after")
    def validate_time_order(self) -> "EventCreate":
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time.")
        return self


class EventUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=200)
    slug: str | None = Field(default=None, max_length=180)
    description: str | None = Field(default=None, min_length=10, max_length=5000)
    category: str | None = Field(default=None, min_length=2, max_length=80)
    event_date: date | None = None
    start_time: str | None = None
    end_time: str | None = None
    mode: EventMode | None = None
    venue: str | None = Field(default=None, min_length=2, max_length=300)
    organizer_name: str | None = Field(default=None, min_length=2, max_length=150)
    contact_email: EmailStr | None = None
    contact_phone: str | None = Field(default=None, max_length=30)
    banner_url: str | None = Field(default=None, max_length=500)
    logo_url: str | None = Field(default=None, max_length=500)
    gallery_urls: list[str] | None = None
    promo_video_url: str | None = Field(default=None, max_length=500)

    @field_validator("slug", "contact_phone", "banner_url", "logo_url", "promo_video_url", mode="before")
    @classmethod
    def normalize_optional(cls, v: str | None) -> str | None:
        return _clean_optional_str(v)

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str | None) -> str | None:
        if v is not None:
            normalized = v.lower()
            if not SLUG_PATTERN.match(normalized):
                raise ValueError(
                    "Slug may only contain lowercase letters, numbers, and single hyphens."
                )
            return normalized
        return v

    @field_validator("start_time", "end_time")
    @classmethod
    def validate_time_format(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not TIME_PATTERN.match(cleaned):
            raise ValueError("Time must be in HH:MM 24-hour format.")
        return cleaned


class EventSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    slug: str
    name: str
    category: str
    event_date: date
    start_time: str
    end_time: str
    mode: str
    venue: str
    status: str
    banner_url: str | None = None
    logo_url: str | None = None
    registration_count: int = 0
    total_capacity: int = 0
    created_at: datetime


class EventDetailResponse(EventSummaryResponse):
    organization_id: UUID
    description: str
    organizer_name: str
    contact_email: str
    contact_phone: str | None = None
    gallery_urls: list[str] = Field(default_factory=list)
    promo_video_url: str | None = None
    max_registrations: int | None = None
    registration_start_at: datetime | None = None
    registration_end_at: datetime | None = None
    updated_at: datetime


class DashboardStats(BaseModel):
    total_events: int
    active_events: int
    total_registrations: int


class RecentRegistrationItem(BaseModel):
    id: UUID
    registration_code: str
    participant_name: str
    participant_email: str
    event_id: UUID
    event_name: str
    ticket_category_name: str
    created_at: datetime


class DashboardResponse(BaseModel):
    stats: DashboardStats
    upcoming_events: list[EventSummaryResponse]
    past_events: list[EventSummaryResponse]
    recent_registrations: list[RecentRegistrationItem]
