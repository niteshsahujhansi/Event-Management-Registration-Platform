from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.form_field import FormFieldResponse
from app.schemas.landing_page import LandingPageConfigResponse

RegistrationState = Literal[
    "OPEN",
    "NOT_STARTED",
    "ENDED",
    "SOLD_OUT",
    "CLOSED",
    "UNAVAILABLE",
]


class PublicOrganizationInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    logo_url: str | None = None
    description: str | None = None


class PublicEventInfo(BaseModel):
    id: UUID
    slug: str
    name: str
    description: str
    category: str
    event_date: date
    start_time: str
    end_time: str
    mode: str
    venue: str
    organizer_name: str
    contact_email: str
    contact_phone: str | None = None
    banner_url: str | None = None
    logo_url: str | None = None
    gallery_urls: list[str] = Field(default_factory=list)
    promo_video_url: str | None = None
    status: str
    max_registrations: int | None = None
    registration_start_at: datetime | None = None
    registration_end_at: datetime | None = None
    total_capacity: int
    registration_count: int


class PublicTicketCategoryResponse(BaseModel):
    id: UUID
    name: str
    description: str | None = None
    quantity: int
    registered_count: int
    remaining_seats: int
    is_sold_out: bool
    display_order: int


class PublicEventBundleResponse(BaseModel):
    event: PublicEventInfo
    organization: PublicOrganizationInfo
    config: LandingPageConfigResponse
    form_fields: list[FormFieldResponse]
    ticket_categories: list[PublicTicketCategoryResponse]
    registration_open: bool
    registration_state: RegistrationState
    registration_message: str
    total_remaining_seats: int
