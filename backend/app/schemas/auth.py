from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class OrgResponse(BaseModel):
    """Publicly safe organization representation (never exposes password_hash)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    email: EmailStr
    phone: str
    logo_url: str | None = None
    description: str | None = None
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    organization: OrgResponse


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class MessageResponse(BaseModel):
    message: str


class UploadResponse(BaseModel):
    url: str
