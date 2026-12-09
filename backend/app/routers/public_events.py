from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.event import Event
from app.models.form_field import FormField
from app.models.landing_page import LandingPageConfig
from app.models.organization import Organization
from app.models.ticket_category import TicketCategory
from app.schemas.form_field import FormFieldResponse
from app.schemas.landing_page import LandingPageConfigResponse
from app.schemas.public_event import (
    PublicEventBundleResponse,
    PublicEventInfo,
    PublicOrganizationInfo,
    PublicTicketCategoryResponse,
)
from app.services.availability import evaluate_event_availability
from app.services.event_defaults import initialize_event_defaults

router = APIRouter(prefix="/api/public/events", tags=["public-events"])


@router.get("/{slug}", response_model=PublicEventBundleResponse)
def get_public_event_by_slug(slug: str, db: Session = Depends(get_db)):
    """Public unauthenticated endpoint returning full landing page, form, and seat availability."""
    event = db.scalar(select(Event).where(Event.slug == slug.strip().lower()))
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        )

    org = db.scalar(select(Organization).where(Organization.id == event.organization_id))
    if (
        org is None
        or not org.is_active
        or event.is_taken_down
        or event.status in ("DRAFT", "CANCELLED")
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found or unavailable.",
        )

    config = db.scalar(
        select(LandingPageConfig).where(LandingPageConfig.event_id == event.id)
    )
    if config is None:
        initialize_event_defaults(event, db)
        db.commit()
        config = db.scalar(
            select(LandingPageConfig).where(LandingPageConfig.event_id == event.id)
        )
        assert config is not None

    fields = list(
        db.scalars(
            select(FormField)
            .where(FormField.event_id == event.id)
            .order_by(FormField.display_order.asc())
        ).all()
    )
    categories = list(
        db.scalars(
            select(TicketCategory)
            .where(TicketCategory.event_id == event.id)
            .order_by(TicketCategory.display_order.asc())
        ).all()
    )

    availability = evaluate_event_availability(event, categories)

    public_event = PublicEventInfo(
        id=event.id,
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
        total_capacity=availability.total_capacity,
        registration_count=availability.total_registered,
    )

    public_categories = [
        PublicTicketCategoryResponse(
            id=cat.id,
            name=cat.name,
            description=cat.description,
            quantity=cat.quantity,
            registered_count=cat.registered_count,
            remaining_seats=availability.category_remaining[cat.id],
            is_sold_out=availability.category_remaining[cat.id] <= 0,
            display_order=cat.display_order,
        )
        for cat in categories
    ]

    return PublicEventBundleResponse(
        event=public_event,
        organization=PublicOrganizationInfo.model_validate(org),
        config=LandingPageConfigResponse.model_validate(config),
        form_fields=[FormFieldResponse.model_validate(f) for f in fields],
        ticket_categories=public_categories,
        registration_open=availability.registration_open,
        registration_state=availability.registration_state,
        registration_message=availability.registration_message,
        total_remaining_seats=availability.total_remaining_seats,
    )
