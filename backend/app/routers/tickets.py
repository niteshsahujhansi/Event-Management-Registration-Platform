import uuid
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_owned_event
from app.models.organization import Organization
from app.models.ticket_category import TicketCategory
from app.schemas.event import EventDetailResponse
from app.schemas.ticket import (
    EventStatusUpdateRequest,
    EventTicketsResponse,
    TicketCategoryResponse,
    TicketsUpdateRequest,
)
from app.services.event_queries import to_event_detail

router = APIRouter(prefix="/api/org/events/{event_id}", tags=["tickets-and-publishing"])


def _get_ordered_categories(event_id: UUID, db: Session) -> list[TicketCategory]:
    return list(
        db.scalars(
            select(TicketCategory)
            .where(TicketCategory.event_id == event_id)
            .order_by(TicketCategory.display_order.asc())
        ).all()
    )


def _build_tickets_response(event, categories: list[TicketCategory]) -> EventTicketsResponse:
    total_registered = sum(cat.registered_count for cat in categories)
    raw_capacity = sum(cat.quantity for cat in categories)
    total_capacity = (
        min(raw_capacity, event.max_registrations)
        if event.max_registrations is not None
        else raw_capacity
    )
    return EventTicketsResponse(
        event_id=event.id,
        slug=event.slug,
        status=event.status,
        max_registrations=event.max_registrations,
        registration_start_at=event.registration_start_at,
        registration_end_at=event.registration_end_at,
        total_registered=total_registered,
        total_capacity=total_capacity,
        categories=[TicketCategoryResponse.model_validate(c) for c in categories],
    )


@router.get("/tickets", response_model=EventTicketsResponse)
def get_event_tickets(
    event_id: UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Fetch ticket categories, capacity limits, and registration dates for an owned event."""
    event = get_owned_event(event_id, current_org, db)
    categories = _get_ordered_categories(event.id, db)
    return _build_tickets_response(event, categories)


@router.put("/tickets", response_model=EventTicketsResponse)
def update_event_tickets(
    event_id: UUID,
    payload: TicketsUpdateRequest,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Update ticket categories, overall registration cap, and registration window."""
    event = get_owned_event(event_id, current_org, db)
    existing = {cat.id: cat for cat in _get_ordered_categories(event.id, db)}

    total_registered = sum(cat.registered_count for cat in existing.values())
    if (
        payload.max_registrations is not None
        and payload.max_registrations < total_registered
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Maximum registrations ({payload.max_registrations}) cannot be less than already registered attendees ({total_registered}).",
        )

    kept_ids: set[UUID] = set()
    for index, item in enumerate(payload.categories):
        if item.id is not None and item.id in existing:
            cat = existing[item.id]
            if item.quantity < cat.registered_count:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f'Cannot set quantity of "{cat.name}" below {cat.registered_count} already registered.',
                )
            cat.name = item.name
            cat.description = item.description
            cat.quantity = item.quantity
            cat.display_order = index
            kept_ids.add(cat.id)
        else:
            new_id = item.id if item.id is not None else uuid.uuid4()
            cat = TicketCategory(
                id=new_id,
                event_id=event.id,
                name=item.name,
                description=item.description,
                quantity=item.quantity,
                registered_count=0,
                display_order=index,
            )
            db.add(cat)
            kept_ids.add(new_id)

    for old_id, old_cat in existing.items():
        if old_id not in kept_ids:
            if old_cat.registered_count > 0:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f'Cannot delete ticket category "{old_cat.name}" because {old_cat.registered_count} participant(s) have already registered under it.',
                )
            db.delete(old_cat)

    event.max_registrations = payload.max_registrations
    event.registration_start_at = payload.registration_start_at
    event.registration_end_at = payload.registration_end_at

    db.commit()
    db.refresh(event)
    updated_categories = _get_ordered_categories(event.id, db)
    return _build_tickets_response(event, updated_categories)


@router.patch("/status", response_model=EventDetailResponse)
def update_event_status(
    event_id: UUID,
    payload: EventStatusUpdateRequest,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Publish, unpublish, close registrations, or cancel an owned event."""
    event = get_owned_event(event_id, current_org, db)

    if payload.action == "publish":
        if event.is_taken_down:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This event has been taken down by platform moderation.",
            )
        categories = _get_ordered_categories(event.id, db)
        if not categories:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Add at least one ticket category before publishing.",
            )
        event.status = "PUBLISHED"
    elif payload.action == "unpublish":
        event.status = "DRAFT"
    elif payload.action == "close":
        event.status = "CLOSED"
    elif payload.action == "cancel":
        event.status = "CANCELLED"

    db.commit()
    db.refresh(event)
    return to_event_detail(event, db)
