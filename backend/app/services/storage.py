import asyncio
import io
import os
import tempfile
import uuid
from pathlib import Path
from typing import Literal

import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
ALLOWED_ATTACHMENT_TYPES: dict[str, str] = {
    **ALLOWED_IMAGE_TYPES,
    "application/pdf": ".pdf",
}

UploadFolder = Literal["logos", "events", "speakers", "attachments"]


def _matches_file_signature(data: bytes, content_type: str) -> bool:
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    if content_type == "application/pdf":
        return data.startswith(b"%PDF-")
    return False


async def _read_validated_file(
    file: UploadFile, allowed_types: dict[str, str], label: str
) -> tuple[bytes, str]:
    content_type = (file.content_type or "").lower().strip()
    ext = allowed_types.get(content_type)
    if ext is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported {label} format.",
        )

    chunks: list[bytes] = []
    total_size = 0
    chunk_size = 64 * 1024

    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > MAX_FILE_SIZE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{label.capitalize()} file is too large. Maximum allowed size is 5 MB.",
            )
        chunks.append(chunk)

    data = b"".join(chunks)
    if not data or not _matches_file_signature(data, content_type):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid or corrupted {label} file.",
        )

    return data, ext


def get_upload_root() -> Path:
    """Return a writable upload root, falling back to /tmp on read-only serverless hosts."""
    settings = get_settings()
    configured = Path(settings.upload_dir)
    if os.environ.get("VERCEL") and not configured.is_absolute():
        configured = Path(tempfile.gettempdir()) / settings.upload_dir
    try:
        configured.mkdir(parents=True, exist_ok=True)
        return configured
    except OSError:
        fallback = Path(tempfile.gettempdir()) / "uploads"
        fallback.mkdir(parents=True, exist_ok=True)
        return fallback


def _upload_to_cloudinary(data: bytes, folder: UploadFolder, ext: str) -> str:
    settings = get_settings()
    resource_type = "raw" if ext == ".pdf" else "image"
    public_id = uuid.uuid4().hex
    result = cloudinary.uploader.upload(
        io.BytesIO(data),
        folder=f"eventflow/{folder}",
        public_id=public_id,
        resource_type=resource_type,
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        api_secret=settings.cloudinary_api_secret,
        secure=True,
    )
    secure_url = result.get("secure_url")
    if not isinstance(secure_url, str) or not secure_url:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="File storage service failed to return a media URL.",
        )
    return secure_url


async def _persist_bytes(data: bytes, folder: UploadFolder, ext: str) -> str:
    settings = get_settings()
    if settings.cloudinary_enabled:
        return await asyncio.to_thread(_upload_to_cloudinary, data, folder, ext)

    target_dir = get_upload_root() / folder
    target_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    (target_dir / filename).write_bytes(data)
    return f"/uploads/{folder}/{filename}"


async def save_uploaded_image(file: UploadFile, folder: UploadFolder) -> str:
    """Validate an uploaded image (MIME, signature, size <= 5 MB) and persist it."""
    data, ext = await _read_validated_file(file, ALLOWED_IMAGE_TYPES, "image")
    return await _persist_bytes(data, folder, ext)


async def save_public_attachment(file: UploadFile) -> str:
    """Validate a public form attachment (JPEG, PNG, WebP, or PDF <= 5 MB)."""
    data, ext = await _read_validated_file(file, ALLOWED_ATTACHMENT_TYPES, "attachment")
    return await _persist_bytes(data, "attachments", ext)
