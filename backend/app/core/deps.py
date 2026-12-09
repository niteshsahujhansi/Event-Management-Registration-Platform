from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    ADMIN_COOKIE_NAME,
    ORG_COOKIE_NAME,
    decode_admin_access_token,
    decode_org_access_token,
)
from app.models.admin_user import AdminUser
from app.models.event import Event
from app.models.organization import Organization


def _extract_token(request: Request, cookie_name: str) -> str | None:
    cookie_token = request.cookies.get(cookie_name)
    if cookie_token:
        return cookie_token

    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        return auth_header.removeprefix("Bearer ").strip()
    return None


def get_current_org(
    request: Request,
    db: Session = Depends(get_db),
) -> Organization:
    """Resolve and verify the currently authenticated organization on the server."""
    token = _extract_token(request, ORG_COOKIE_NAME)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    org_id = decode_org_access_token(token)
    if org_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
        )

    org = db.scalar(select(Organization).where(Organization.id == org_id))
    if org is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Organization account not found",
        )

    if not org.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Organization account has been deactivated",
        )

    return org


def get_current_admin(
    request: Request,
    db: Session = Depends(get_db),
) -> AdminUser:
    """Resolve and verify the currently authenticated platform owner admin."""
    token = _extract_token(request, ADMIN_COOKIE_NAME)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authentication required",
        )

    admin_id = decode_admin_access_token(token)
    if admin_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired admin session",
        )

    admin = db.scalar(select(AdminUser).where(AdminUser.id == admin_id))
    if admin is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin account not found",
        )

    return admin


def get_owned_event(
    event_id: UUID,
    org: Organization,
    db: Session,
) -> Event:
    """Fetch an event strictly scoped to the authenticated organization."""
    event = db.scalar(
        select(Event).where(Event.id == event_id, Event.organization_id == org.id)
    )
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )
    return event
