from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class PublicRegisterRequest(BaseModel):
    ticket_category_id: UUID
    answers: dict[str, Any] = Field(default_factory=dict)
    fallback_email: EmailStr | None = None


class AnswerSnapshotItem(BaseModel):
    field_id: str
    field_key: str
    label: str
    field_type: str
    value: Any


class ConfirmationEventSummary(BaseModel):
    id: UUID
    slug: str
    name: str
    category: str
    event_date: date
    start_time: str
    end_time: str
    mode: str
    venue: str
    organizer_name: str
    contact_email: str
    banner_url: str | None = None
    logo_url: str | None = None


class RegistrationConfirmationResponse(BaseModel):
    id: UUID
    registration_code: str
    ticket_category_id: UUID
    ticket_category_name: str
    participant_name: str
    participant_email: str
    participant_phone: str | None = None
    answers: list[AnswerSnapshotItem]
    created_at: datetime
    event: ConfirmationEventSummary
