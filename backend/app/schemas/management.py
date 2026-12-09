from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.schemas.registration import AnswerSnapshotItem


class CategoryBreakdownItem(BaseModel):
    id: UUID
    name: str
    quantity: int
    registered_count: int
    remaining_seats: int


class DailyRegistrationCount(BaseModel):
    date: str
    count: int


class EventAnalyticsResponse(BaseModel):
    event_id: UUID
    total_registrations: int
    total_capacity: int
    seats_remaining: int
    category_breakdown: list[CategoryBreakdownItem]
    registrations_over_time: list[DailyRegistrationCount]


class ParticipantListItem(BaseModel):
    id: UUID
    registration_code: str
    ticket_category_id: UUID
    ticket_category_name: str
    participant_name: str
    participant_email: str
    participant_phone: str | None = None
    answers: list[AnswerSnapshotItem]
    created_at: datetime


class ParticipantListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[ParticipantListItem]
