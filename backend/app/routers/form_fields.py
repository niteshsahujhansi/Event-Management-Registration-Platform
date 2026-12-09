import uuid
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_owned_event
from app.models.form_field import FormField
from app.models.organization import Organization
from app.schemas.form_field import (
    EventFormResponse,
    FormFieldResponse,
    FormUpdateRequest,
    slugify_field_key,
)

router = APIRouter(prefix="/api/org/events/{event_id}/form", tags=["form-builder"])


def _get_ordered_fields(event_id: UUID, db: Session) -> list[FormField]:
    return list(
        db.scalars(
            select(FormField)
            .where(FormField.event_id == event_id)
            .order_by(FormField.display_order.asc())
        ).all()
    )


@router.get("", response_model=EventFormResponse)
def get_event_form(
    event_id: UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Fetch the dynamic registration form fields for an owned event."""
    event = get_owned_event(event_id, current_org, db)
    fields = _get_ordered_fields(event.id, db)
    return EventFormResponse(
        event_id=event.id,
        fields=[FormFieldResponse.model_validate(f) for f in fields],
    )


@router.put("", response_model=EventFormResponse)
def update_event_form(
    event_id: UUID,
    payload: FormUpdateRequest,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Replace and reorder the dynamic registration form fields for an owned event."""
    event = get_owned_event(event_id, current_org, db)
    existing_fields = {f.id: f for f in _get_ordered_fields(event.id, db)}

    used_keys: set[str] = set()
    kept_ids: set[UUID] = set()

    for index, item in enumerate(payload.fields):
        base_key = slugify_field_key(item.field_key or item.label)
        candidate_key = base_key
        suffix = 2
        while candidate_key in used_keys:
            candidate_key = f"{base_key[:82]}_{suffix}"
            suffix += 1
        used_keys.add(candidate_key)

        rules_dict = (
            item.validation_rules.model_dump(exclude_none=True)
            if item.validation_rules is not None
            else None
        )

        if item.id is not None and item.id in existing_fields:
            field_row = existing_fields[item.id]
            field_row.label = item.label
            field_row.field_key = candidate_key
            field_row.field_type = item.field_type
            field_row.placeholder = item.placeholder
            field_row.required = item.required
            field_row.options = item.options
            field_row.validation_rules = rules_dict
            field_row.display_order = index
            kept_ids.add(field_row.id)
        else:
            new_id = item.id if item.id is not None else uuid.uuid4()
            field_row = FormField(
                id=new_id,
                event_id=event.id,
                label=item.label,
                field_key=candidate_key,
                field_type=item.field_type,
                placeholder=item.placeholder,
                required=item.required,
                options=item.options,
                validation_rules=rules_dict,
                display_order=index,
            )
            db.add(field_row)
            kept_ids.add(new_id)

    for old_id, old_field in existing_fields.items():
        if old_id not in kept_ids:
            db.delete(old_field)

    db.commit()
    updated_fields = _get_ordered_fields(event.id, db)
    return EventFormResponse(
        event_id=event.id,
        fields=[FormFieldResponse.model_validate(f) for f in updated_fields],
    )
