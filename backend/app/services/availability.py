from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

from app.models.event import Event
from app.models.ticket_category import TicketCategory
from app.schemas.public_event import RegistrationState


def to_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


@dataclass(frozen=True)
class AvailabilitySnapshot:
    registration_open: bool
    registration_state: RegistrationState
    registration_message: str
    total_registered: int
    total_capacity: int
    total_remaining_seats: int
    category_remaining: dict[UUID, int]


def evaluate_event_availability(
    event: Event,
    categories: list[TicketCategory],
    now: datetime | None = None,
) -> AvailabilitySnapshot:
    """Compute live seat counts and registration window status for an event."""
    current_time = to_utc(now) or datetime.now(UTC)
    start_at = to_utc(event.registration_start_at)
    end_at = to_utc(event.registration_end_at)

    total_registered = sum(cat.registered_count for cat in categories)
    raw_total_capacity = sum(cat.quantity for cat in categories)
    total_capacity = (
        min(raw_total_capacity, event.max_registrations)
        if event.max_registrations is not None
        else raw_total_capacity
    )

    sum_cat_remaining = sum(max(0, cat.quantity - cat.registered_count) for cat in categories)
    if event.max_registrations is not None:
        event_remaining = max(
            0, min(sum_cat_remaining, event.max_registrations - total_registered)
        )
    else:
        event_remaining = sum_cat_remaining

    cat_remaining = {
        cat.id: min(max(0, cat.quantity - cat.registered_count), event_remaining)
        for cat in categories
    }

    if event.status == "CLOSED":
        state: RegistrationState = "CLOSED"
        is_open = False
        message = "Registrations have been closed by the organizer."
    elif event.status != "PUBLISHED":
        state = "UNAVAILABLE"
        is_open = False
        message = "This event is currently not accepting registrations."
    elif start_at is not None and current_time < start_at:
        state = "NOT_STARTED"
        is_open = False
        message = f"Registrations open on {start_at.strftime('%b %d, %Y at %H:%M UTC')}."
    elif end_at is not None and current_time > end_at:
        state = "ENDED"
        is_open = False
        message = "The registration deadline for this event has passed."
    elif event_remaining <= 0:
        state = "SOLD_OUT"
        is_open = False
        message = "All seats for this event are sold out."
    else:
        state = "OPEN"
        is_open = True
        message = "Registrations are open."

    return AvailabilitySnapshot(
        registration_open=is_open,
        registration_state=state,
        registration_message=message,
        total_registered=total_registered,
        total_capacity=total_capacity,
        total_remaining_seats=event_remaining,
        category_remaining=cat_remaining,
    )
