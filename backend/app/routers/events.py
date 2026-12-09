from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_owned_event
from app.models.event import Event
from app.models.organization import Organization
from app.models.registration import Registration
from app.schemas.event import EventCreate, EventDetailResponse, EventSummaryResponse, EventUpdate
from app.services.event_defaults import generate_unique_slug, initialize_event_defaults
from app.services.event_queries import get_event_metrics, to_event_detail, to_event_summary

router = APIRouter(prefix="/api/org/events", tags=["events"])


@router.get("", response_model=list[EventSummaryResponse])
def list_events(
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """List all events belonging to the authenticated organization."""
    events = list(
        db.scalars(
            select(Event)
            .where(Event.organization_id == current_org.id)
            .order_by(Event.event_date.asc(), Event.created_at.desc())
        ).all()
    )
    reg_counts, capacities = get_event_metrics([ev.id for ev in events], db)
    return [to_event_summary(ev, reg_counts, capacities) for ev in events]


@router.post("", response_model=EventDetailResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Create a new event and initialize starter landing page, form, and ticket tier."""
    slug = generate_unique_slug(payload.name, db, custom_slug=payload.slug)

    event = Event(
        organization_id=current_org.id,
        slug=slug,
        name=payload.name.strip(),
        description=payload.description.strip(),
        category=payload.category.strip(),
        event_date=payload.event_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        mode=payload.mode,
        venue=payload.venue.strip(),
        organizer_name=payload.organizer_name.strip(),
        contact_email=str(payload.contact_email).lower(),
        contact_phone=payload.contact_phone,
        banner_url=payload.banner_url,
        logo_url=payload.logo_url,
        gallery_urls=payload.gallery_urls,
        promo_video_url=payload.promo_video_url,
        status="DRAFT",
    )
    db.add(event)
    db.flush()

    initialize_event_defaults(event, db)
    db.commit()
    db.refresh(event)

    return to_event_detail(event, db)


@router.get("/{event_id}", response_model=EventDetailResponse)
def get_event_detail(
    event_id: UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Fetch a single event owned by the current organization."""
    event = get_owned_event(event_id, current_org, db)
    return to_event_detail(event, db)


@router.patch("/{event_id}", response_model=EventDetailResponse)
def update_event(
    event_id: UUID,
    payload: EventUpdate,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Update basic details and media of an owned event."""
    event = get_owned_event(event_id, current_org, db)
    updates = payload.model_dump(exclude_unset=True)

    next_start = updates.get("start_time", event.start_time)
    next_end = updates.get("end_time", event.end_time)
    if next_end <= next_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="End time must be after start time.",
        )

    if "slug" in updates and updates["slug"] is not None:
        updates["slug"] = generate_unique_slug(
            updates.get("name", event.name),
            db,
            custom_slug=updates["slug"],
            exclude_event_id=event.id,
        )
    elif "slug" in updates and updates["slug"] is None:
        updates.pop("slug")

    for field in ("name", "description", "category", "venue", "organizer_name"):
        if field in updates and isinstance(updates[field], str):
            updates[field] = updates[field].strip()

    if "contact_email" in updates and updates["contact_email"] is not None:
        updates["contact_email"] = str(updates["contact_email"]).lower()

    for key, value in updates.items():
        setattr(event, key, value)

    db.commit()
    db.refresh(event)
    return to_event_detail(event, db)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Delete an owned event and all associated registrations, forms, and tickets."""
    event = get_owned_event(event_id, current_org, db)
    # Remove registrations before ticket categories so RESTRICT FK never blocks deletion on PostgreSQL
    db.execute(delete(Registration).where(Registration.event_id == event.id))
    db.delete(event)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
