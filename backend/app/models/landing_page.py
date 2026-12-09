import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, DateTime, ForeignKey, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.event import Event


class LandingPageConfig(Base):
    """Customizable no-code landing page layout, theme, and ordered sections for an event."""

    __tablename__ = "landing_page_configs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("events.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    template_id: Mapped[str] = mapped_column(String(50), default="modern", nullable=False)
    theme: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    hero: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    sections: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    event: Mapped["Event"] = relationship("Event", back_populates="landing_page_config")
