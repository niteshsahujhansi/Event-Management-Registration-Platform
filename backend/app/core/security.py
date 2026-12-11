from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import bcrypt
import jwt
from fastapi import Response

from app.core.config import get_settings

ORG_COOKIE_NAME = "org_access_token"
ADMIN_COOKIE_NAME = "admin_access_token"


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))


def _create_access_token(subject_id: UUID, token_type: str) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    expire = now + timedelta(minutes=settings.jwt_expire_minutes)
    payload: dict[str, Any] = {
        "sub": str(subject_id),
        "type": token_type,
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def _decode_access_token(token: str, expected_type: str) -> UUID | None:
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        if payload.get("type") != expected_type:
            return None
        sub = payload.get("sub")
        if not isinstance(sub, str):
            return None
        return UUID(sub)
    except (jwt.PyJWTError, ValueError):
        return None


def _set_auth_cookie(response: Response, cookie_name: str, token: str) -> None:
    settings = get_settings()
    is_prod = settings.environment == "production"
    response.set_cookie(
        key=cookie_name,
        value=token,
        httponly=True,
        samesite="none" if is_prod else "lax",
        secure=is_prod,
        path="/",
        max_age=settings.jwt_expire_minutes * 60,
    )


def _clear_auth_cookie(response: Response, cookie_name: str) -> None:
    settings = get_settings()
    is_prod = settings.environment == "production"
    response.delete_cookie(
        key=cookie_name,
        httponly=True,
        samesite="none" if is_prod else "lax",
        secure=is_prod,
        path="/",
    )


def create_org_access_token(org_id: UUID) -> str:
    """Create a signed HS256 JWT token scoped to an organization."""
    return _create_access_token(org_id, "org")


def decode_org_access_token(token: str) -> UUID | None:
    """Decode and validate an organization JWT token."""
    return _decode_access_token(token, "org")


def set_org_auth_cookie(response: Response, token: str) -> None:
    """Attach the organization JWT as an HttpOnly cookie."""
    _set_auth_cookie(response, ORG_COOKIE_NAME, token)


def clear_org_auth_cookie(response: Response) -> None:
    """Remove the organization JWT cookie."""
    _clear_auth_cookie(response, ORG_COOKIE_NAME)


def create_admin_access_token(admin_id: UUID) -> str:
    """Create a signed HS256 JWT token scoped to a platform admin."""
    return _create_access_token(admin_id, "admin")


def decode_admin_access_token(token: str) -> UUID | None:
    """Decode and validate a platform admin JWT token."""
    return _decode_access_token(token, "admin")


def set_admin_auth_cookie(response: Response, token: str) -> None:
    """Attach the platform admin JWT as an HttpOnly cookie."""
    _set_auth_cookie(response, ADMIN_COOKIE_NAME, token)


def clear_admin_auth_cookie(response: Response) -> None:
    """Remove the platform admin JWT cookie."""
    _clear_auth_cookie(response, ADMIN_COOKIE_NAME)
