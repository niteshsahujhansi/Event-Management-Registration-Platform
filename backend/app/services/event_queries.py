from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.schemas.event import EventDetailResponse, EventSummaryResponse


def get_event_metrics(
    event_ids: list[UUID], db: Session
) -> tuple[dict[UUID, int], dict[UUID, int]]:
    """Fetch registration counts and total ticket capacities for a batch of events."""
    if not event_ids:
        return {}, {}

    reg_rows = db.execute(
        select(Registration.event_id, func.count(Registration.id))
        .where(Registration.event_id.in_(event_ids))
        .group_by(Registration.event_id)
    ).all()
    reg_counts: dict[UUID, int] = {row[0]: int(row[1]) for row in reg_rows}

    cap_rows = db.execute(
        select(
            TicketCategory.event_id,
            func.coalesce(func.sum(TicketCategory.quantity), 0),
        )
        .where(TicketCategory.event_id.in_(event_ids))
        .group_by(TicketCategory.event_id)
    ).all()
    capacities: dict[UUID, int] = {row[0]: int(row[1]) for row in cap_rows}

    return reg_counts, capacities


def to_event_summary(
    event: Event,
    reg_counts: dict[UUID, int],
    capacities: dict[UUID, int],
) -> EventSummaryResponse:
    return EventSummaryResponse(
        id=event.id,
        slug=event.slug,
        name=event.name,
        category=event.category,
        event_date=event.event_date,
        start_time=event.start_time,
        end_time=event.end_time,
        mode=event.mode,
        venue=event.venue,
        status=event.status,
        banner_url=event.banner_url,
        logo_url=event.logo_url,
        registration_count=reg_counts.get(event.id, 0),
        total_capacity=capacities.get(event.id, 0),
        created_at=event.created_at,
    )


def to_event_detail(event: Event, db: Session) -> EventDetailResponse:
    reg_counts, capacities = get_event_metrics([event.id], db)
    return EventDetailResponse(
        id=event.id,
        organization_id=event.organization_id,
        slug=event.slug,
        name=event.name,
        description=event.description,
        category=event.category,
        event_date=event.event_date,
        start_time=event.start_time,
        end_time=event.end_time,
        mode=event.mode,
        venue=event.venue,
        organizer_name=event.organizer_name,
        contact_email=event.contact_email,
        contact_phone=event.contact_phone,
        banner_url=event.banner_url,
        logo_url=event.logo_url,
        gallery_urls=list(event.gallery_urls or []),
        promo_video_url=event.promo_video_url,
        status=event.status,
        max_registrations=event.max_registrations,
        registration_start_at=event.registration_start_at,
        registration_end_at=event.registration_end_at,
        registration_count=reg_counts.get(event.id, 0),
        total_capacity=capacities.get(event.id, 0),
        created_at=event.created_at,
        updated_at=event.updated_at,
    )
