from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_admin
from app.core.security import (
    clear_admin_auth_cookie,
    create_admin_access_token,
    set_admin_auth_cookie,
    verify_password,
)
from app.models.admin_user import AdminUser
from app.models.event import Event
from app.models.organization import Organization
from app.models.registration import Registration
from app.schemas.admin import (
    AdminAuthResponse,
    AdminEventItem,
    AdminLoginRequest,
    AdminOrganizationItem,
    AdminOverviewResponse,
    AdminPlatformStats,
    AdminUserResponse,
    EventTakedownRequest,
    OrgStatusUpdateRequest,
)
from app.schemas.auth import MessageResponse
from app.services.event_queries import get_event_metrics

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.post("/login", response_model=AdminAuthResponse)
def login_admin(
    payload: AdminLoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    """Authenticate a platform administrator and set an isolated admin cookie."""
    normalized_email = payload.email.strip().lower()
    admin = db.scalar(select(AdminUser).where(AdminUser.email == normalized_email))
    if admin is None or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin email or password.",
        )

    token = create_admin_access_token(admin.id)
    set_admin_auth_cookie(response, token)
    return AdminAuthResponse(admin=AdminUserResponse.model_validate(admin))


@router.post("/logout", response_model=MessageResponse)
def logout_admin(response: Response):
    """Clear the platform admin cookie."""
    clear_admin_auth_cookie(response)
    return MessageResponse(message="Admin logged out successfully")


@router.get("/me", response_model=AdminAuthResponse)
def get_admin_me(current_admin: AdminUser = Depends(get_current_admin)):
    """Return the currently authenticated platform admin."""
    return AdminAuthResponse(admin=AdminUserResponse.model_validate(current_admin))


@router.get("/overview", response_model=AdminOverviewResponse)
def get_admin_overview(
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Return platform-wide totals, organizations, and events for moderation."""
    orgs = list(
        db.scalars(select(Organization).order_by(Organization.created_at.desc())).all()
    )
    events = list(db.scalars(select(Event).order_by(Event.created_at.desc())).all())

    org_event_counts = {
        row[0]: int(row[1])
        for row in db.execute(
            select(Event.organization_id, func.count(Event.id)).group_by(
                Event.organization_id
            )
        ).all()
    }
    org_name_map = {org.id: org.name for org in orgs}

    reg_counts, _ = get_event_metrics([ev.id for ev in events], db)
    total_registrations = int(
        db.scalar(select(func.count(Registration.id))) or 0
    )

    stats = AdminPlatformStats(
        total_organizations=len(orgs),
        active_organizations=sum(1 for o in orgs if o.is_active),
        total_events=len(events),
        published_events=sum(
            1 for ev in events if ev.status == "PUBLISHED" and not ev.is_taken_down
        ),
        total_registrations=total_registrations,
    )

    org_items = [
        AdminOrganizationItem(
            id=org.id,
            name=org.name,
            email=org.email,
            phone=org.phone,
            is_active=org.is_active,
            event_count=org_event_counts.get(org.id, 0),
            created_at=org.created_at,
        )
        for org in orgs
    ]

    event_items = [
        AdminEventItem(
            id=ev.id,
            slug=ev.slug,
            name=ev.name,
            category=ev.category,
            event_date=ev.event_date,
            status=ev.status,
            is_taken_down=ev.is_taken_down,
            organization_id=ev.organization_id,
            organization_name=org_name_map.get(ev.organization_id, "Unknown"),
            registration_count=reg_counts.get(ev.id, 0),
            created_at=ev.created_at,
        )
        for ev in events
    ]

    return AdminOverviewResponse(
        stats=stats,
        organizations=org_items,
        events=event_items,
    )


@router.patch("/organizations/{org_id}/status", response_model=AdminOrganizationItem)
def toggle_organization_status(
    org_id: UUID,
    payload: OrgStatusUpdateRequest,
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Activate or deactivate an organization account."""
    org = db.scalar(select(Organization).where(Organization.id == org_id))
    if org is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found.",
        )

    org.is_active = payload.is_active
    db.commit()
    db.refresh(org)

    event_count = int(
        db.scalar(
            select(func.count(Event.id)).where(Event.organization_id == org.id)
        )
        or 0
    )
    return AdminOrganizationItem(
        id=org.id,
        name=org.name,
        email=org.email,
        phone=org.phone,
        is_active=org.is_active,
        event_count=event_count,
        created_at=org.created_at,
    )


@router.patch("/events/{event_id}/takedown", response_model=AdminEventItem)
def toggle_event_takedown(
    event_id: UUID,
    payload: EventTakedownRequest,
    _admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Take down or restore a reported/inappropriate event."""
    event = db.scalar(select(Event).where(Event.id == event_id))
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        )

    event.is_taken_down = payload.is_taken_down
    db.commit()
    db.refresh(event)

    org = db.scalar(select(Organization).where(Organization.id == event.organization_id))
    reg_counts, _ = get_event_metrics([event.id], db)
    return AdminEventItem(
        id=event.id,
        slug=event.slug,
        name=event.name,
        category=event.category,
        event_date=event.event_date,
        status=event.status,
        is_taken_down=event.is_taken_down,
        organization_id=event.organization_id,
        organization_name=org.name if org else "Unknown",
        registration_count=reg_counts.get(event.id, 0),
        created_at=event.created_at,
    )
