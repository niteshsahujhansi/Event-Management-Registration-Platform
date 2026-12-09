import re
import uuid
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.form_field import FormField
from app.models.landing_page import LandingPageConfig
from app.models.ticket_category import TicketCategory


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:160] or "event"


def generate_unique_slug(
    name: str,
    db: Session,
    custom_slug: str | None = None,
    exclude_event_id: UUID | None = None,
) -> str:
    """Resolve a unique public URL slug for an event."""
    if custom_slug is not None:
        query = select(Event.id).where(Event.slug == custom_slug)
        if exclude_event_id is not None:
            query = query.where(Event.id != exclude_event_id)
        if db.scalar(query) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This event URL slug is already taken.",
            )
        return custom_slug

    base = _slugify(name)
    candidate = base
    suffix = 2
    while True:
        query = select(Event.id).where(Event.slug == candidate)
        if exclude_event_id is not None:
            query = query.where(Event.id != exclude_event_id)
        if db.scalar(query) is None:
            return candidate
        candidate = f"{base[:150]}-{suffix}"
        suffix += 1


def initialize_event_defaults(event: Event, db: Session) -> None:
    """Create starter landing page config, form fields, and ticket tier for a new event."""
    landing = LandingPageConfig(
        event_id=event.id,
        template_id="modern",
        theme={
            "primaryColor": "#4f46e5",
            "backgroundColor": "#ffffff",
            "textColor": "#0f172a",
            "fontFamily": "sans",
        },
        hero={
            "heading": event.name,
            "subheading": event.description[:180],
            "bannerUrl": event.banner_url,
            "highlights": [],
        },
        sections=[
            {
                "id": str(uuid.uuid4()),
                "type": "about",
                "title": "About the Event",
                "enabled": True,
                "data": {"content": event.description, "highlights": []},
            },
            {
                "id": str(uuid.uuid4()),
                "type": "venue",
                "title": "Venue Details",
                "enabled": True,
                "data": {
                    "mode": event.mode,
                    "venue": event.venue,
                    "instructions": "",
                },
            },
            {
                "id": str(uuid.uuid4()),
                "type": "contact",
                "title": "Contact Information",
                "enabled": True,
                "data": {
                    "organizerName": event.organizer_name,
                    "email": event.contact_email,
                    "phone": event.contact_phone or "",
                },
            },
        ],
    )
    db.add(landing)

    starter_fields = [
        FormField(
            event_id=event.id,
            label="Full Name",
            field_key="full_name",
            field_type="short_text",
            placeholder="Enter your full name",
            required=True,
            display_order=0,
        ),
        FormField(
            event_id=event.id,
            label="Email Address",
            field_key="email",
            field_type="email",
            placeholder="you@example.com",
            required=True,
            display_order=1,
        ),
        FormField(
            event_id=event.id,
            label="Phone Number",
            field_key="phone",
            field_type="phone",
            placeholder="+91 98765 43210",
            required=False,
            display_order=2,
        ),
    ]
    db.add_all(starter_fields)

    starter_ticket = TicketCategory(
        event_id=event.id,
        name="General Admission",
        description="Standard free entry pass",
        quantity=100,
        registered_count=0,
        display_order=0,
    )
    db.add(starter_ticket)
