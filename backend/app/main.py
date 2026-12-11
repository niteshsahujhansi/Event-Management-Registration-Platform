import os
import sys
from pathlib import Path

# Ensure `backend/` is on sys.path and active working directory when running `main.py` directly.
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))
if __name__ == "__main__":
    os.chdir(BACKEND_ROOT)

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.services.storage import get_upload_root  # noqa: E402
from app.routers import (  # noqa: E402
    admin,
    auth,
    dashboard,
    event_management,
    events,
    form_fields,
    health,
    landing_pages,
    public_events,
    tickets,
    uploads,
)

settings = get_settings()

upload_root = get_upload_root()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(upload_root)), name="uploads")

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(uploads.router)
app.include_router(dashboard.router)
app.include_router(events.router)
app.include_router(landing_pages.router)
app.include_router(form_fields.router)
app.include_router(tickets.router)
app.include_router(public_events.router)
app.include_router(event_management.router)
app.include_router(admin.router)


@app.get("/")
def root():
    """Root info endpoint for platform health checks."""
    return {"name": settings.app_name, "status": "ok", "docs": "/docs"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.environment == "development",
    )
