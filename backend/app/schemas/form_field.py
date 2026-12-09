import re
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

FieldType = Literal[
    "short_text",
    "long_text",
    "email",
    "phone",
    "number",
    "dropdown",
    "radio",
    "checkbox",
    "date",
    "file",
]

CHOICE_FIELD_TYPES: set[str] = {"dropdown", "radio", "checkbox"}
TEXT_FIELD_TYPES: set[str] = {"short_text", "long_text"}
KEY_CLEAN_PATTERN = re.compile(r"[^a-z0-9]+")


class ValidationRules(BaseModel):
    minLength: int | None = Field(default=None, ge=0, le=5000)
    maxLength: int | None = Field(default=None, ge=1, le=5000)
    min: float | None = None
    max: float | None = None

    @model_validator(mode="after")
    def check_bounds(self) -> "ValidationRules":
        if (
            self.minLength is not None
            and self.maxLength is not None
            and self.maxLength < self.minLength
        ):
            raise ValueError("maxLength must be greater than or equal to minLength.")
        if self.min is not None and self.max is not None and self.max < self.min:
            raise ValueError("max must be greater than or equal to min.")
        return self


class FormFieldInput(BaseModel):
    id: UUID | None = None
    label: str = Field(min_length=1, max_length=150)
    field_key: str | None = Field(default=None, max_length=100)
    field_type: FieldType
    placeholder: str | None = Field(default=None, max_length=200)
    required: bool = False
    options: list[str] | None = None
    validation_rules: ValidationRules | None = None

    @field_validator("label", mode="before")
    @classmethod
    def clean_label(cls, v: str) -> str:
        return str(v).strip()

    @field_validator("placeholder", "field_key", mode="before")
    @classmethod
    def clean_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = str(v).strip()
        return cleaned if cleaned else None

    @model_validator(mode="after")
    def validate_options_and_rules(self) -> "FormFieldInput":
        if self.field_type in CHOICE_FIELD_TYPES:
            cleaned_options = [
                opt.strip() for opt in (self.options or []) if opt and opt.strip()
            ]
            if not cleaned_options:
                raise ValueError(
                    f'Field "{self.label}" ({self.field_type}) must include at least one option.'
                )
            self.options = cleaned_options
        else:
            self.options = None

        if self.validation_rules is not None:
            if self.field_type not in TEXT_FIELD_TYPES:
                self.validation_rules.minLength = None
                self.validation_rules.maxLength = None
            if self.field_type != "number":
                self.validation_rules.min = None
                self.validation_rules.max = None

            if (
                self.validation_rules.minLength is None
                and self.validation_rules.maxLength is None
                and self.validation_rules.min is None
                and self.validation_rules.max is None
            ):
                self.validation_rules = None

        return self


class FormUpdateRequest(BaseModel):
    fields: list[FormFieldInput] = Field(default_factory=list, max_length=50)


class FormFieldResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_id: UUID
    label: str
    field_key: str
    field_type: FieldType
    placeholder: str | None = None
    required: bool
    options: list[str] | None = None
    validation_rules: ValidationRules | None = None
    display_order: int


class EventFormResponse(BaseModel):
    event_id: UUID
    fields: list[FormFieldResponse]


def slugify_field_key(raw: str) -> str:
    cleaned = KEY_CLEAN_PATTERN.sub("_", raw.lower()).strip("_")
    return cleaned[:90] or "field"
