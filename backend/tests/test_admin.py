from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app
from app.models.admin_user import AdminUser
from app.models.event import Event
from app.models.organization import Organization
from app.models.registration import Registration
from app.seed import seed_demo_data


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_admin.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    get_settings.cache_clear()

    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestingSessionLocal() as db:
        seed_demo_data(db)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestingSessionLocal
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()
        engine.dispose()


def test_seed_is_idempotent(isolated_db):
    TestingSessionLocal = isolated_db
    with TestingSessionLocal() as db:
        seed_demo_data(db)
        assert db.scalar(select(func.count(AdminUser.id))) == 1
        assert db.scalar(select(func.count(Organization.id))) == 1
        assert db.scalar(select(func.count(Event.id))) == 1
        assert db.scalar(select(func.count(Registration.id))) == 2


@pytest.mark.anyio
async def test_admin_auth_token_isolation_and_moderation(isolated_db):
    transport = ASGITransport(app=app)

    # Org session cannot access admin routes
    async with AsyncClient(transport=transport, base_url="http://test") as org_client:
        login_org = await org_client.post(
            "/api/auth/login",
            json={"email": "demo@eventflow.dev", "password": "DemoOrg@123"},
        )
        assert login_org.status_code == 200
        assert (await org_client.get("/api/admin/overview")).status_code == 401

    async with AsyncClient(transport=transport, base_url="http://test") as admin_client:
        bad_admin = await admin_client.post(
            "/api/admin/login",
            json={"email": "admin@eventflow.dev", "password": "WrongPassword"},
        )
        assert bad_admin.status_code == 401

        ok_admin = await admin_client.post(
            "/api/admin/login",
            json={"email": "admin@eventflow.dev", "password": "AdminPass@123"},
        )
        assert ok_admin.status_code == 200

        # Admin cookie cannot access org endpoints
        assert (await admin_client.get("/api/org/dashboard")).status_code == 401

        overview = await admin_client.get("/api/admin/overview")
        assert overview.status_code == 200
        ov = overview.json()
        assert ov["stats"]["total_organizations"] == 1
        assert ov["stats"]["total_events"] == 1
        assert ov["stats"]["total_registrations"] == 2

        org_id = ov["organizations"][0]["id"]
        event_id = ov["events"][0]["id"]

        # Take down event -> public endpoint returns 404
        td = await admin_client.patch(
            f"/api/admin/events/{event_id}/takedown",
            json={"is_taken_down": True},
        )
        assert td.status_code == 200
        assert td.json()["is_taken_down"] is True
        assert (await admin_client.get("/api/public/events/techfest-2027")).status_code == 404

        # Restore event -> public endpoint returns 200 again
        restore = await admin_client.patch(
            f"/api/admin/events/{event_id}/takedown",
            json={"is_taken_down": False},
        )
        assert restore.status_code == 200
        assert (await admin_client.get("/api/public/events/techfest-2027")).status_code == 200

        # Deactivate organization -> hides public events and blocks org login
        deact = await admin_client.patch(
            f"/api/admin/organizations/{org_id}/status",
            json={"is_active": False},
        )
        assert deact.status_code == 200
        assert (await admin_client.get("/api/public/events/techfest-2027")).status_code == 404

        blocked_login = await admin_client.post(
            "/api/auth/login",
            json={"email": "demo@eventflow.dev", "password": "DemoOrg@123"},
        )
        assert blocked_login.status_code == 403

        # Reactivate organization
        react = await admin_client.patch(
            f"/api/admin/organizations/{org_id}/status",
            json={"is_active": True},
        )
        assert react.status_code == 200
        assert (await admin_client.get("/api/public/events/techfest-2027")).status_code == 200
