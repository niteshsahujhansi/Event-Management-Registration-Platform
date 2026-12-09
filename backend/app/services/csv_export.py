import csv
import io
from collections.abc import Iterator
from typing import Any

from app.models.form_field import FormField
from app.models.registration import Registration

FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe_csv_cell(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, list):
        text = "; ".join(str(item) for item in value if str(item).strip())
    else:
        text = str(value)

    if text and text[0] in FORMULA_PREFIXES:
        return f"'{text}"
    return text


def generate_participants_csv(
    rows: list[tuple[Registration, str]],
    fields: list[FormField],
) -> Iterator[bytes]:
    """Stream RFC-4180 CSV rows with dynamic form columns and formula-injection defense."""
    dynamic_columns: list[tuple[str, str]] = []
    seen_keys: set[str] = set()

    for field in fields:
        if field.field_key not in seen_keys:
            seen_keys.add(field.field_key)
            dynamic_columns.append((field.field_key, field.label))

    # Preserve historical dynamic columns from answer snapshots even if fields were removed later
    for reg, _ in rows:
        for ans in reg.answers or []:
            key = str(ans.get("field_key", "")).strip()
            label = str(ans.get("label", key)).strip()
            if key and key not in seen_keys:
                seen_keys.add(key)
                dynamic_columns.append((key, label))

    headers = [
        "Registration ID",
        "Participant Name",
        "Email",
        "Phone",
        "Ticket Category",
        "Registered At (UTC)",
        *[label for _, label in dynamic_columns],
    ]

    buffer = io.StringIO()
    writer = csv.writer(buffer, quoting=csv.QUOTE_MINIMAL)

    # UTF-8 BOM helps Excel open UTF-8 characters cleanly
    yield b"\xef\xbb\xbf"
    writer.writerow([_safe_csv_cell(h) for h in headers])
    yield buffer.getvalue().encode("utf-8")
    buffer.seek(0)
    buffer.truncate(0)

    for reg, ticket_name in rows:
        answer_map = {
            str(ans.get("field_key", "")): ans.get("value", "")
            for ans in (reg.answers or [])
        }
        registered_str = (
            reg.created_at.strftime("%Y-%m-%d %H:%M:%S")
            if reg.created_at is not None
            else ""
        )
        row_values = [
            reg.registration_code,
            reg.participant_name,
            reg.participant_email,
            reg.participant_phone or "",
            ticket_name,
            registered_str,
            *[answer_map.get(key, "") for key, _ in dynamic_columns],
        ]
        writer.writerow([_safe_csv_cell(v) for v in row_values])
        yield buffer.getvalue().encode("utf-8")
        buffer.seek(0)
        buffer.truncate(0)
