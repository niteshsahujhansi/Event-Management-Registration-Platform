import uuid
from pathlib import Path
from typing import Literal

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

UploadFolder = Literal["logos", "events", "speakers"]


def _matches_image_signature(data: bytes, content_type: str) -> bool:
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


async def save_uploaded_image(file: UploadFile, folder: UploadFolder) -> str:
    """Validate an uploaded image (MIME, magic bytes, size <= 5 MB) and persist it locally."""
    content_type = (file.content_type or "").lower().strip()
    ext = ALLOWED_IMAGE_TYPES.get(content_type)
    if ext is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Please upload a JPEG, PNG, or WebP image.",
        )

    chunks: list[bytes] = []
    total_size = 0
    chunk_size = 64 * 1024

    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > MAX_IMAGE_SIZE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Image file is too large. Maximum allowed size is 5 MB.",
            )
        chunks.append(chunk)

    data = b"".join(chunks)
    if not data or not _matches_image_signature(data, content_type):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file.",
        )

    settings = get_settings()
    target_dir = Path(settings.upload_dir) / folder
    target_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid.uuid4().hex}{ext}"
    target_path = target_dir / filename
    target_path.write_bytes(data)

    return f"/uploads/{folder}/{filename}"
