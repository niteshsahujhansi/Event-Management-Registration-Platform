import re
from datetime import date
from typing import Any

from pydantic import EmailStr, TypeAdapter, ValidationError

from app.models.form_field import FormField

_email_adapter = TypeAdapter(EmailStr)
_PHONE_ALLOWED_RE = re.compile(r"^\+?[0-9\s\-()]{7,20}$")


def _is_empty(value: Any) -> bool:
    if value is None:
        return True
    if isinstance(value, str):
        return not value.strip()
    if isinstance(value, list):
        return len(value) == 0
    return False


def validate_registration_answers(
    fields: list[FormField],
    raw_answers: dict[str, Any],
) -> tuple[list[dict[str, Any]], dict[str, str]]:
    """Validate submitted registration answers against DB FormField definitions.

    Returns (normalized_answer_snapshots, field_errors_by_key).
    """
    normalized: list[dict[str, Any]] = []
    errors: dict[str, str] = {}

    for field in fields:
        key = field.field_key
        raw_val = raw_answers.get(key)
        rules = field.validation_rules or {}

        if _is_empty(raw_val):
            if field.required:
                errors[key] = f"{field.label} is required."
            else:
                normalized.append(
                    {
                        "field_id": str(field.id),
                        "field_key": key,
                        "label": field.label,
                        "field_type": field.field_type,
                        "value": [] if field.field_type == "checkbox" else "",
                    }
                )
            continue

        cleaned_value: Any = raw_val

        if field.field_type in ("short_text", "long_text"):
            text_val = str(raw_val).strip()
            min_len = rules.get("minLength")
            max_len = rules.get("maxLength")
            if min_len is not None and len(text_val) < int(min_len):
                errors[key] = f"{field.label} must be at least {min_len} characters."
                continue
            if max_len is not None and len(text_val) > int(max_len):
                errors[key] = f"{field.label} must be at most {max_len} characters."
                continue
            cleaned_value = text_val

        elif field.field_type == "email":
            email_val = str(raw_val).strip().lower()
            try:
                cleaned_value = str(_email_adapter.validate_python(email_val))
            except ValidationError:
                errors[key] = f"{field.label} must be a valid email address."
                continue

        elif field.field_type == "phone":
            phone_val = str(raw_val).strip()
            digits_only = re.sub(r"\D", "", phone_val)
            if not _PHONE_ALLOWED_RE.match(phone_val) or not (7 <= len(digits_only) <= 15):
                errors[key] = f"{field.label} must be a valid phone number."
                continue
            cleaned_value = phone_val

        elif field.field_type == "number":
            try:
                num_val = float(raw_val)
            except (TypeError, ValueError):
                errors[key] = f"{field.label} must be a valid number."
                continue
            min_num = rules.get("min")
            max_num = rules.get("max")
            if min_num is not None and num_val < float(min_num):
                errors[key] = f"{field.label} must be at least {min_num}."
                continue
            if max_num is not None and num_val > float(max_num):
                errors[key] = f"{field.label} must be at most {max_num}."
                continue
            cleaned_value = int(num_val) if num_val.is_integer() else num_val

        elif field.field_type in ("dropdown", "radio"):
            choice_val = str(raw_val).strip()
            allowed = set(field.options or [])
            if choice_val not in allowed:
                errors[key] = f"Please choose a valid option for {field.label}."
                continue
            cleaned_value = choice_val

        elif field.field_type == "checkbox":
            if isinstance(raw_val, str):
                selected = [raw_val.strip()] if raw_val.strip() else []
            elif isinstance(raw_val, list):
                selected = [str(item).strip() for item in raw_val if str(item).strip()]
            else:
                errors[key] = f"Invalid selection format for {field.label}."
                continue
            allowed = set(field.options or [])
            if any(item not in allowed for item in selected):
                errors[key] = f"Invalid option selected for {field.label}."
                continue
            if field.required and not selected:
                errors[key] = f"Please select at least one option for {field.label}."
                continue
            cleaned_value = selected

        elif field.field_type == "date":
            date_val = str(raw_val).strip()
            try:
                date.fromisoformat(date_val)
            except ValueError:
                errors[key] = f"{field.label} must be a valid date (YYYY-MM-DD)."
                continue
            cleaned_value = date_val

        elif field.field_type == "file":
            file_val = str(raw_val).strip()
            if not (file_val.startswith("/uploads/") or file_val.startswith("http://") or file_val.startswith("https://")):
                errors[key] = f"{field.label} must be an uploaded file reference."
                continue
            cleaned_value = file_val

        normalized.append(
            {
                "field_id": str(field.id),
                "field_key": key,
                "label": field.label,
                "field_type": field.field_type,
                "value": cleaned_value,
            }
        )

    return normalized, errors
