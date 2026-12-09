from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import bcrypt
import jwt
from fastapi import Response

from app.core.config import get_settings

ORG_COOKIE_NAME = "org_access_token"


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))


def create_org_access_token(org_id: UUID) -> str:
    """Create a signed HS256 JWT token scoped to an organization."""
    settings = get_settings()
    now = datetime.now(UTC)
    expire = now + timedelta(minutes=settings.jwt_expire_minutes)
    payload: dict[str, Any] = {
        "sub": str(org_id),
        "type": "org",
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_org_access_token(token: str) -> UUID | None:
    """Decode and validate an organization JWT token, returning the organization UUID."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        if payload.get("type") != "org":
            return None
        sub = payload.get("sub")
        if not isinstance(sub, str):
            return None
        return UUID(sub)
    except (jwt.PyJWTError, ValueError):
        return None


def set_org_auth_cookie(response: Response, token: str) -> None:
    """Attach the organization JWT as an HttpOnly cookie."""
    settings = get_settings()
    response.set_cookie(
        key=ORG_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.environment == "production",
        path="/",
        max_age=settings.jwt_expire_minutes * 60,
    )


def clear_org_auth_cookie(response: Response) -> None:
    """Remove the organization JWT cookie."""
    settings = get_settings()
    response.delete_cookie(
        key=ORG_COOKIE_NAME,
        httponly=True,
        samesite="lax",
        secure=settings.environment == "production",
        path="/",
    )
