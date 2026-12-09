import uuid
from datetime import date, datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, Boolean, Date, DateTime, ForeignKey, Integer, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.form_field import FormField
    from app.models.landing_page import LandingPageConfig
    from app.models.organization import Organization
    from app.models.registration import Registration
    from app.models.ticket_category import TicketCategory


class Event(Base):
    """Event created and published by an organization."""

    __tablename__ = "events"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    event_date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[str] = mapped_column(String(20), nullable=False)
    end_time: Mapped[str] = mapped_column(String(20), nullable=False)
    mode: Mapped[str] = mapped_column(String(20), default="OFFLINE", nullable=False)
    venue: Mapped[str] = mapped_column(String(300), nullable=False)
    organizer_name: Mapped[str] = mapped_column(String(150), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(255), nullable=False)
    contact_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    banner_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    gallery_urls: Mapped[list[Any]] = mapped_column(JSON, default=list, nullable=False)
    promo_video_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="DRAFT", index=True, nullable=False)
    is_taken_down: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    max_registrations: Mapped[int | None] = mapped_column(Integer, nullable=True)
    registration_start_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    registration_end_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    organization: Mapped["Organization"] = relationship("Organization", back_populates="events")
    landing_page_config: Mapped["LandingPageConfig | None"] = relationship(
        "LandingPageConfig",
        back_populates="event",
        uselist=False,
        cascade="all, delete-orphan",
    )
    form_fields: Mapped[list["FormField"]] = relationship(
        "FormField",
        back_populates="event",
        order_by="FormField.display_order",
        cascade="all, delete-orphan",
    )
    ticket_categories: Mapped[list["TicketCategory"]] = relationship(
        "TicketCategory",
        back_populates="event",
        order_by="TicketCategory.display_order",
        cascade="all, delete-orphan",
    )
    registrations: Mapped[list["Registration"]] = relationship(
        "Registration",
        back_populates="event",
        cascade="all, delete-orphan",
    )
