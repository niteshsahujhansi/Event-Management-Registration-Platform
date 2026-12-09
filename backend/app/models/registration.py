import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, DateTime, ForeignKey, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.event import Event
    from app.models.ticket_category import TicketCategory


class Registration(Base):
    """Participant registration record with snapshot of submitted dynamic answers."""

    __tablename__ = "registrations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    registration_code: Mapped[str] = mapped_column(
        String(30), unique=True, index=True, nullable=False
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("events.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    ticket_category_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("ticket_categories.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    participant_name: Mapped[str] = mapped_column(String(150), index=True, nullable=False)
    participant_email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    participant_phone: Mapped[str | None] = mapped_column(String(30), index=True, nullable=True)
    answers: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True, nullable=False
    )

    event: Mapped["Event"] = relationship("Event", back_populates="registrations")
    ticket_category: Mapped["TicketCategory"] = relationship(
        "TicketCategory", back_populates="registrations"
    )
