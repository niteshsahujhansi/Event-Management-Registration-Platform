import secrets
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.form_field import FormField
from app.models.organization import Organization
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.schemas.registration import (
    AnswerSnapshotItem,
    ConfirmationEventSummary,
    PublicRegisterRequest,
    RegistrationConfirmationResponse,
)
from app.services.availability import evaluate_event_availability
from app.services.email import RegistrationEmailPayload
from app.services.form_validation import validate_registration_answers


def _extract_participant_identity(
    answers: list[dict[str, Any]],
    fallback_email: str | None = None,
) -> tuple[str, str, str | None]:
    name = ""
    email = ""
    phone: str | None = None

    for item in answers:
        key = str(item.get("field_key", ""))
        ftype = str(item.get("field_type", ""))
        val = item.get("value")
        str_val = str(val).strip() if val is not None else ""
        if not str_val:
            continue

        if not name and (
            key in ("full_name", "name") or key.startswith("full_name_")
        ):
            name = str_val
        if not email and ftype == "email":
            email = str_val.lower()
        if not phone and ftype == "phone":
            phone = str_val

    if not name:
        for item in answers:
            if item.get("field_type") == "short_text" and str(item.get("value", "")).strip():
                name = str(item["value"]).strip()
                break

    if not name:
        name = "Participant"
    if not email and fallback_email:
        email = fallback_email.strip().lower()

    return name[:150], email[:255], phone[:30] if phone else None


def _generate_unique_registration_code(db: Session) -> str:
    for _ in range(10):
        candidate = f"EVT-{secrets.token_hex(4).upper()}"
        exists = db.scalar(
            select(Registration.id).where(Registration.registration_code == candidate)
        )
        if exists is None:
            return candidate
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Could not generate unique registration ID.",
    )


def register_participant(
    slug: str,
    payload: PublicRegisterRequest,
    db: Session,
) -> tuple[RegistrationConfirmationResponse, RegistrationEmailPayload]:
    """Validate answers, reserve seat atomically, and persist registration."""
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

    categories = list(
        db.scalars(
            select(TicketCategory)
            .where(TicketCategory.event_id == event.id)
            .order_by(TicketCategory.display_order.asc())
        ).all()
    )
    availability = evaluate_event_availability(event, categories)
    if not availability.registration_open:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=availability.registration_message,
        )

    chosen_category = next(
        (c for c in categories if c.id == payload.ticket_category_id), None
    )
    if chosen_category is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid ticket category selected for this event.",
        )

    fields = list(
        db.scalars(
            select(FormField)
            .where(FormField.event_id == event.id)
            .order_by(FormField.display_order.asc())
        ).all()
    )
    normalized_answers, field_errors = validate_registration_answers(
        fields, payload.answers
    )
    if field_errors:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "message": "Please correct the highlighted fields.",
                "field_errors": field_errors,
            },
        )

    participant_name, participant_email, participant_phone = _extract_participant_identity(
        normalized_answers,
        str(payload.fallback_email) if payload.fallback_email else None,
    )

    # Atomic conditional increment guarantees category capacity cannot be oversold
    reserve_stmt = (
        update(TicketCategory)
        .where(
            TicketCategory.id == chosen_category.id,
            TicketCategory.event_id == event.id,
            TicketCategory.registered_count < TicketCategory.quantity,
        )
        .values(registered_count=TicketCategory.registered_count + 1)
    )
    update_result = db.execute(reserve_stmt)
    if update_result.rowcount == 0:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'"{chosen_category.name}" is sold out.',
        )

    if event.max_registrations is not None:
        total_registered = db.scalar(
            select(func.coalesce(func.sum(TicketCategory.registered_count), 0)).where(
                TicketCategory.event_id == event.id
            )
        )
        if int(total_registered or 0) > event.max_registrations:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This event has reached its maximum registration capacity.",
            )

    reg_code = _generate_unique_registration_code(db)
    registration = Registration(
        registration_code=reg_code,
        event_id=event.id,
        ticket_category_id=chosen_category.id,
        participant_name=participant_name,
        participant_email=participant_email,
        participant_phone=participant_phone,
        answers=normalized_answers,
    )
    db.add(registration)
    db.commit()
    db.refresh(registration)

    confirmation = RegistrationConfirmationResponse(
        id=registration.id,
        registration_code=registration.registration_code,
        ticket_category_id=chosen_category.id,
        ticket_category_name=chosen_category.name,
        participant_name=registration.participant_name,
        participant_email=registration.participant_email,
        participant_phone=registration.participant_phone,
        answers=[AnswerSnapshotItem(**item) for item in normalized_answers],
        created_at=registration.created_at,
        event=ConfirmationEventSummary(
            id=event.id,
            slug=event.slug,
            name=event.name,
            category=event.category,
            event_date=event.event_date,
            start_time=event.start_time,
            end_time=event.end_time,
            mode=event.mode,
            venue=event.venue,
            organizer_name=event.organizer_name,
            contact_email=event.contact_email,
            banner_url=event.banner_url,
            logo_url=event.logo_url,
        ),
    )

    email_payload = RegistrationEmailPayload(
        to_email=participant_email,
        participant_name=participant_name,
        event_name=event.name,
        event_slug=event.slug,
        event_date=str(event.event_date),
        start_time=event.start_time,
        end_time=event.end_time,
        venue=event.venue,
        mode=event.mode,
        ticket_category_name=chosen_category.name,
        registration_code=registration.registration_code,
    )

    return confirmation, email_payload
