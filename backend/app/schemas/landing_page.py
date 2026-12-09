import re
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.event import EventDetailResponse

HEX_COLOR_PATTERN = re.compile(r"^#[0-9a-fA-F]{6}$")

TemplateId = Literal["modern", "editorial"]
FontFamily = Literal["sans", "serif", "mono"]
SectionType = Literal[
    "about",
    "schedule",
    "speakers",
    "sponsors",
    "venue",
    "faqs",
    "contact",
]


class LandingTheme(BaseModel):
    primaryColor: str = "#4f46e5"
    backgroundColor: str = "#ffffff"
    textColor: str = "#0f172a"
    fontFamily: FontFamily = "sans"

    @field_validator("primaryColor", "backgroundColor", "textColor")
    @classmethod
    def validate_hex(cls, v: str) -> str:
        cleaned = v.strip()
        if not HEX_COLOR_PATTERN.match(cleaned):
            raise ValueError("Color must be a 6-digit hex value like #4f46e5.")
        return cleaned.lower()


class LandingHero(BaseModel):
    heading: str = Field(min_length=1, max_length=200)
    subheading: str = Field(default="", max_length=500)
    bannerUrl: str | None = Field(default=None, max_length=500)
    highlights: list[str] = Field(default_factory=list, max_length=6)

    @field_validator("heading", "subheading", mode="before")
    @classmethod
    def strip_text(cls, v: Any) -> str:
        return str(v).strip() if v is not None else ""

    @field_validator("highlights")
    @classmethod
    def validate_highlights(cls, items: list[str]) -> list[str]:
        cleaned = [item.strip() for item in items if item and item.strip()]
        for item in cleaned:
            if len(item) > 80:
                raise ValueError("Each highlight pill must be 80 characters or fewer.")
        return cleaned[:6]


class AboutSectionData(BaseModel):
    content: str = Field(default="", max_length=8000)
    highlights: list[str] = Field(default_factory=list, max_length=12)


class ScheduleItem(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    time: str = Field(default="", max_length=80)
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)
    speaker: str = Field(default="", max_length=150)


class ScheduleSectionData(BaseModel):
    items: list[ScheduleItem] = Field(default_factory=list)


class SpeakerItem(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=150)
    role: str = Field(default="", max_length=150)
    bio: str = Field(default="", max_length=1000)
    avatarUrl: str | None = Field(default=None, max_length=500)


class SpeakersSectionData(BaseModel):
    items: list[SpeakerItem] = Field(default_factory=list)


class SponsorItem(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=150)
    tier: str = Field(default="Partner", max_length=80)
    logoUrl: str | None = Field(default=None, max_length=500)
    website: str | None = Field(default=None, max_length=500)


class SponsorsSectionData(BaseModel):
    items: list[SponsorItem] = Field(default_factory=list)


class VenueSectionData(BaseModel):
    mode: str = Field(default="OFFLINE", max_length=30)
    venue: str = Field(default="", max_length=300)
    instructions: str = Field(default="", max_length=2000)
    mapUrl: str | None = Field(default=None, max_length=500)


class FaqItem(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    question: str = Field(min_length=1, max_length=300)
    answer: str = Field(min_length=1, max_length=2000)


class FaqsSectionData(BaseModel):
    items: list[FaqItem] = Field(default_factory=list)


class ContactSectionData(BaseModel):
    organizerName: str = Field(default="", max_length=150)
    email: str = Field(default="", max_length=255)
    phone: str = Field(default="", max_length=40)
    website: str | None = Field(default=None, max_length=500)


_SECTION_DATA_MODELS: dict[str, type[BaseModel]] = {
    "about": AboutSectionData,
    "schedule": ScheduleSectionData,
    "speakers": SpeakersSectionData,
    "sponsors": SponsorsSectionData,
    "venue": VenueSectionData,
    "faqs": FaqsSectionData,
    "contact": ContactSectionData,
}


class LandingSection(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    type: SectionType
    title: str = Field(min_length=1, max_length=100)
    enabled: bool = True
    data: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_section_data(self) -> "LandingSection":
        model_cls = _SECTION_DATA_MODELS[self.type]
        validated = model_cls.model_validate(self.data)
        self.data = validated.model_dump()
        self.title = self.title.strip()
        return self


class LandingPageConfigUpdate(BaseModel):
    template_id: TemplateId = "modern"
    theme: LandingTheme = Field(default_factory=LandingTheme)
    hero: LandingHero
    sections: list[LandingSection] = Field(default_factory=list)


class LandingPageConfigResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_id: UUID
    template_id: TemplateId
    theme: LandingTheme
    hero: LandingHero
    sections: list[LandingSection]
    updated_at: datetime


class LandingPageBundleResponse(BaseModel):
    event: EventDetailResponse
    config: LandingPageConfigResponse
