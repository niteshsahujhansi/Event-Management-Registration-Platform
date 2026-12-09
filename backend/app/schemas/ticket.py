from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class TicketCategoryInput(BaseModel):
    id: UUID | None = None
    name: str = Field(min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=300)
    quantity: int = Field(ge=1, le=1_000_000)

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, v: str) -> str:
        return str(v).strip()

    @field_validator("description", mode="before")
    @classmethod
    def clean_desc(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = str(v).strip()
        return cleaned if cleaned else None


class TicketsUpdateRequest(BaseModel):
    max_registrations: int | None = Field(default=None, ge=1, le=1_000_000)
    registration_start_at: datetime | None = None
    registration_end_at: datetime | None = None
    categories: list[TicketCategoryInput] = Field(min_length=1, max_length=25)

    @model_validator(mode="after")
    def validate_dates_and_unique_names(self) -> "TicketsUpdateRequest":
        if (
            self.registration_start_at is not None
            and self.registration_end_at is not None
        ):
            start = self.registration_start_at
            end = self.registration_end_at
            if start.tzinfo is not None and end.tzinfo is None:
                raise ValueError("Both registration dates must include or omit timezone.")
            if start.tzinfo is None and end.tzinfo is not None:
                raise ValueError("Both registration dates must include or omit timezone.")
            if end <= start:
                raise ValueError("Registration end date must be after start date.")

        seen_names: set[str] = set()
        for cat in self.categories:
            lowered = cat.name.lower()
            if lowered in seen_names:
                raise ValueError(f'Duplicate ticket category name "{cat.name}".')
            seen_names.add(lowered)

        return self


class TicketCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_id: UUID
    name: str
    description: str | None = None
    quantity: int
    registered_count: int
    display_order: int

    @property
    def remaining_seats(self) -> int:
        return max(0, self.quantity - self.registered_count)


class EventTicketsResponse(BaseModel):
    event_id: UUID
    slug: str
    status: str
    max_registrations: int | None = None
    registration_start_at: datetime | None = None
    registration_end_at: datetime | None = None
    total_registered: int
    total_capacity: int
    categories: list[TicketCategoryResponse]


EventStatusAction = Literal["publish", "unpublish", "close", "cancel"]


class EventStatusUpdateRequest(BaseModel):
    action: EventStatusAction
