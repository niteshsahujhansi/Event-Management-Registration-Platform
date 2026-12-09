from collections import Counter
from datetime import UTC, date, datetime, time
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_owned_event
from app.models.form_field import FormField
from app.models.organization import Organization
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.schemas.management import (
    CategoryBreakdownItem,
    DailyRegistrationCount,
    EventAnalyticsResponse,
    ParticipantListItem,
    ParticipantListResponse,
)
from app.schemas.registration import AnswerSnapshotItem
from app.services.availability import evaluate_event_availability, to_utc
from app.services.csv_export import generate_participants_csv

router = APIRouter(prefix="/api/org/events/{event_id}", tags=["event-management"])


def _build_filtered_query(
    event_id: UUID,
    search: str | None,
    ticket_category_id: UUID | None,
    date_from: date | None,
    date_to: date | None,
):
    stmt = (
        select(Registration, TicketCategory.name)
        .join(TicketCategory, Registration.ticket_category_id == TicketCategory.id)
        .where(Registration.event_id == event_id)
    )

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Registration.participant_name.ilike(pattern),
                Registration.participant_email.ilike(pattern),
                Registration.participant_phone.ilike(pattern),
                Registration.registration_code.ilike(pattern),
            )
        )

    if ticket_category_id is not None:
        stmt = stmt.where(Registration.ticket_category_id == ticket_category_id)

    if date_from is not None:
        start_dt = datetime.combine(date_from, time.min, tzinfo=UTC)
        stmt = stmt.where(Registration.created_at >= start_dt)

    if date_to is not None:
        end_dt = datetime.combine(date_to, time.max, tzinfo=UTC)
        stmt = stmt.where(Registration.created_at <= end_dt)

    return stmt


@router.get("/analytics", response_model=EventAnalyticsResponse)
def get_event_analytics(
    event_id: UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Return registration totals, per-category breakdown, seats remaining, and daily trend."""
    event = get_owned_event(event_id, current_org, db)
    categories = list(
        db.scalars(
            select(TicketCategory)
            .where(TicketCategory.event_id == event.id)
            .order_by(TicketCategory.display_order.asc())
        ).all()
    )
    availability = evaluate_event_availability(event, categories)

    timestamps = list(
        db.scalars(
            select(Registration.created_at)
            .where(Registration.event_id == event.id)
            .order_by(Registration.created_at.asc())
        ).all()
    )
    daily_counts: Counter[str] = Counter()
    for ts in timestamps:
        utc_ts = to_utc(ts)
        if utc_ts is not None:
            daily_counts[utc_ts.strftime("%Y-%m-%d")] += 1

    return EventAnalyticsResponse(
        event_id=event.id,
        total_registrations=availability.total_registered,
        total_capacity=availability.total_capacity,
        seats_remaining=availability.total_remaining_seats,
        category_breakdown=[
            CategoryBreakdownItem(
                id=cat.id,
                name=cat.name,
                quantity=cat.quantity,
                registered_count=cat.registered_count,
                remaining_seats=availability.category_remaining[cat.id],
            )
            for cat in categories
        ],
        registrations_over_time=[
            DailyRegistrationCount(date=day, count=count)
            for day, count in sorted(daily_counts.items())
        ],
    )


@router.get("/registrations", response_model=ParticipantListResponse)
def list_event_registrations(
    event_id: UUID,
    search: str | None = Query(default=None, max_length=120),
    ticket_category_id: UUID | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Search, filter, and paginate participants for an owned event."""
    event = get_owned_event(event_id, current_org, db)
    base_stmt = _build_filtered_query(
        event.id, search, ticket_category_id, date_from, date_to
    )

    total = int(
        db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    )

    rows = db.execute(
        base_stmt.order_by(Registration.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items = [
        ParticipantListItem(
            id=reg.id,
            registration_code=reg.registration_code,
            ticket_category_id=reg.ticket_category_id,
            ticket_category_name=ticket_name,
            participant_name=reg.participant_name,
            participant_email=reg.participant_email,
            participant_phone=reg.participant_phone,
            answers=[AnswerSnapshotItem(**ans) for ans in (reg.answers or [])],
            created_at=reg.created_at,
        )
        for reg, ticket_name in rows
    ]

    return ParticipantListResponse(
        total=total,
        page=page,
        page_size=page_size,
        items=items,
    )


@router.get("/registrations/export")
def export_event_registrations_csv(
    event_id: UUID,
    search: str | None = Query(default=None, max_length=120),
    ticket_category_id: UUID | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Stream filtered participants and all dynamic form answers as CSV."""
    event = get_owned_event(event_id, current_org, db)
    base_stmt = _build_filtered_query(
        event.id, search, ticket_category_id, date_from, date_to
    )
    rows = list(
        db.execute(base_stmt.order_by(Registration.created_at.desc())).all()
    )
    fields = list(
        db.scalars(
            select(FormField)
            .where(FormField.event_id == event.id)
            .order_by(FormField.display_order.asc())
        ).all()
    )

    filename = f"{event.slug}-participants.csv"
    return StreamingResponse(
        generate_participants_csv([(reg, tname) for reg, tname in rows], fields),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
