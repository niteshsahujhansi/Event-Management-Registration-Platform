from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class AdminUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    email: EmailStr
    created_at: datetime


class AdminAuthResponse(BaseModel):
    admin: AdminUserResponse


class AdminPlatformStats(BaseModel):
    total_organizations: int
    active_organizations: int
    total_events: int
    published_events: int
    total_registrations: int


class AdminOrganizationItem(BaseModel):
    id: UUID
    name: str
    email: str
    phone: str
    is_active: bool
    event_count: int
    created_at: datetime


class AdminEventItem(BaseModel):
    id: UUID
    slug: str
    name: str
    category: str
    event_date: date
    status: str
    is_taken_down: bool
    organization_id: UUID
    organization_name: str
    registration_count: int
    created_at: datetime


class AdminOverviewResponse(BaseModel):
    stats: AdminPlatformStats
    organizations: list[AdminOrganizationItem]
    events: list[AdminEventItem]


class OrgStatusUpdateRequest(BaseModel):
    is_active: bool


class EventTakedownRequest(BaseModel):
    is_taken_down: bool
