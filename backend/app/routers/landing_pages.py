from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_owned_event
from app.models.event import Event
from app.models.landing_page import LandingPageConfig
from app.models.organization import Organization
from app.schemas.landing_page import (
    LandingPageBundleResponse,
    LandingPageConfigResponse,
    LandingPageConfigUpdate,
)
from app.services.event_defaults import initialize_event_defaults
from app.services.event_queries import to_event_detail

router = APIRouter(prefix="/api/org/events/{event_id}/landing-page", tags=["landing-page"])


def _get_or_create_landing_config(event: Event, db: Session) -> LandingPageConfig:
    config = db.scalar(
        select(LandingPageConfig).where(LandingPageConfig.event_id == event.id)
    )
    if config is None:
        initialize_event_defaults(event, db)
        db.commit()
        config = db.scalar(
            select(LandingPageConfig).where(LandingPageConfig.event_id == event.id)
        )
        assert config is not None
    return config


@router.get("", response_model=LandingPageBundleResponse)
def get_landing_page_config(
    event_id: UUID,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Fetch the landing page builder configuration and event metadata."""
    event = get_owned_event(event_id, current_org, db)
    config = _get_or_create_landing_config(event, db)
    return LandingPageBundleResponse(
        event=to_event_detail(event, db),
        config=LandingPageConfigResponse.model_validate(config),
    )


@router.put("", response_model=LandingPageBundleResponse)
def update_landing_page_config(
    event_id: UUID,
    payload: LandingPageConfigUpdate,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
):
    """Save template, theme, hero, and ordered sections for an owned event."""
    event = get_owned_event(event_id, current_org, db)
    config = _get_or_create_landing_config(event, db)

    config.template_id = payload.template_id
    config.theme = payload.theme.model_dump()
    config.hero = payload.hero.model_dump()
    config.sections = [section.model_dump() for section in payload.sections]

    db.commit()
    db.refresh(config)

    return LandingPageBundleResponse(
        event=to_event_detail(event, db),
        config=LandingPageConfigResponse.model_validate(config),
    )
