from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import get_settings
from app.routers import (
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

upload_root = Path(settings.upload_dir)
upload_root.mkdir(parents=True, exist_ok=True)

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
