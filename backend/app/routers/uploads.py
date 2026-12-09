from fastapi import APIRouter, Depends, File, Form, UploadFile, status

from app.core.deps import get_current_org
from app.models.organization import Organization
from app.schemas.auth import UploadResponse
from app.services.storage import UploadFolder, save_uploaded_image

router = APIRouter(prefix="/api/uploads", tags=["uploads"])


@router.post("/image", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: UploadFile = File(...),
    folder: UploadFolder = Form(default="events"),
    _current_org: Organization = Depends(get_current_org),
):
    """Upload an image asset for an authenticated organization."""
    url = await save_uploaded_image(file, folder)
    return UploadResponse(url=url)
