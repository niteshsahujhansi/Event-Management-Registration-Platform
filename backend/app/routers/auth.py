from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org
from app.core.security import (
    clear_org_auth_cookie,
    create_org_access_token,
    hash_password,
    set_org_auth_cookie,
    verify_password,
)
from app.models.organization import Organization
from app.schemas.auth import AuthResponse, LoginRequest, MessageResponse, OrgResponse
from app.services.storage import save_uploaded_image

router = APIRouter(prefix="/api/auth", tags=["auth"])
_email_adapter = TypeAdapter(EmailStr)


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def signup_organization(
    response: Response,
    name: str = Form(..., min_length=2, max_length=150),
    email: str = Form(...),
    phone: str = Form(..., min_length=6, max_length=30),
    password: str = Form(..., min_length=8, max_length=128),
    description: str | None = Form(default=None, max_length=2000),
    logo: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
):
    """Register a new organization account and sign it in via an HttpOnly JWT cookie."""
    try:
        normalized_email = str(_email_adapter.validate_python(email.strip().lower()))
    except ValidationError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Please provide a valid email address.",
        )

    cleaned_name = name.strip()
    cleaned_phone = phone.strip()
    if len(cleaned_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Organization name must be at least 2 characters.",
        )
    if len(cleaned_phone) < 6:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Please provide a valid phone number.",
        )

    existing = db.scalar(select(Organization).where(Organization.email == normalized_email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An organization with this email already exists.",
        )

    logo_url: str | None = None
    if logo is not None and logo.filename:
        logo_url = await save_uploaded_image(logo, "logos")

    org = Organization(
        name=cleaned_name,
        email=normalized_email,
        phone=cleaned_phone,
        password_hash=hash_password(password),
        logo_url=logo_url,
        description=description.strip() if description and description.strip() else None,
        is_active=True,
    )
    db.add(org)
    db.commit()
    db.refresh(org)

    token = create_org_access_token(org.id)
    set_org_auth_cookie(response, token)
    return AuthResponse(organization=OrgResponse.model_validate(org))


@router.post("/login", response_model=AuthResponse)
def login_organization(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    """Authenticate an organization and set its HttpOnly JWT cookie."""
    normalized_email = payload.email.strip().lower()
    org = db.scalar(select(Organization).where(Organization.email == normalized_email))

    if org is None or not verify_password(payload.password, org.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not org.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Organization account has been deactivated.",
        )

    token = create_org_access_token(org.id)
    set_org_auth_cookie(response, token)
    return AuthResponse(organization=OrgResponse.model_validate(org))


@router.post("/logout", response_model=MessageResponse)
def logout_organization(response: Response):
    """Clear the organization authentication cookie."""
    clear_org_auth_cookie(response)
    return MessageResponse(message="Logged out successfully")


@router.get("/me", response_model=AuthResponse)
def get_me(current_org: Organization = Depends(get_current_org)):
    """Return the currently authenticated organization profile."""
    return AuthResponse(organization=OrgResponse.model_validate(current_org))
