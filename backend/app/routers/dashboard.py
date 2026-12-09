from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org
from app.models.event import Event
from app.models.organization import Organization
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.schemas.event import DashboardResponse, DashboardStats, RecentRegistrationItem
from app.services.event_queries import get_event_metrics, to_event_summary

router = APIRouter(prefix="/api/org", tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardResponse)
def get_organization_dashboard(
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Return KPIs, upcoming/past events, and recent registrations for the current organization."""
    events = list(
        db.scalars(
            select(Event)
            .where(Event.organization_id == current_org.id)
            .order_by(Event.event_date.asc(), Event.created_at.desc())
        ).all()
    )

    event_ids = [ev.id for ev in events]
    reg_counts, capacities = get_event_metrics(event_ids, db)

    today = date.today()
    upcoming = [
        to_event_summary(ev, reg_counts, capacities)
        for ev in events
        if ev.event_date >= today
    ]
    past = [
        to_event_summary(ev, reg_counts, capacities)
        for ev in reversed(events)
        if ev.event_date < today
    ]

    recent_rows = db.execute(
        select(Registration, Event.name, TicketCategory.name)
        .join(Event, Registration.event_id == Event.id)
        .join(TicketCategory, Registration.ticket_category_id == TicketCategory.id)
        .where(Event.organization_id == current_org.id)
        .order_by(Registration.created_at.desc())
        .limit(10)
    ).all()

    recent_registrations = [
        RecentRegistrationItem(
            id=reg.id,
            registration_code=reg.registration_code,
            participant_name=reg.participant_name,
            participant_email=reg.participant_email,
            event_id=reg.event_id,
            event_name=event_name,
            ticket_category_name=ticket_name,
            created_at=reg.created_at,
        )
        for reg, event_name, ticket_name in recent_rows
    ]

    stats = DashboardStats(
        total_events=len(events),
        active_events=sum(1 for ev in events if ev.status == "PUBLISHED"),
        total_registrations=sum(reg_counts.values()),
    )

    return DashboardResponse(
        stats=stats,
        upcoming_events=upcoming,
        past_events=past,
        recent_registrations=recent_registrations,
    )
