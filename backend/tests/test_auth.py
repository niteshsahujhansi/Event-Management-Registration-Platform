from pathlib import Path

import pytest
from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.core.deps import get_owned_event
from app.main import app
from app.models.event import Event
from app.models.organization import Organization

# Minimal valid 1x1 PNG file bytes
VALID_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
    b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)


@pytest.fixture()
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_auth.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    get_settings.cache_clear()

    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestingSessionLocal, upload_dir
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()
        engine.dispose()


@pytest.mark.anyio
async def test_signup_with_logo_and_me(isolated_env):
    TestingSessionLocal, upload_dir = isolated_env
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post(
            "/api/auth/signup",
            data={
                "name": "Tech Society",
                "email": "Org@Example.com",
                "phone": "+919876543210",
                "password": "StrongPassword123",
                "description": "Campus tech club",
            },
            files={"logo": ("logo.png", VALID_PNG_BYTES, "image/png")},
        )
        assert res.status_code == 201
        body = res.json()
        org_data = body["organization"]
        assert org_data["name"] == "Tech Society"
        assert org_data["email"] == "org@example.com"
        assert "password_hash" not in org_data
        assert org_data["logo_url"].startswith("/uploads/logos/")
        saved_logo = upload_dir / "logos" / Path(org_data["logo_url"]).name
        assert saved_logo.exists()

        # Cookie should authenticate /api/auth/me automatically
        me_res = await client.get("/api/auth/me")
        assert me_res.status_code == 200
        assert me_res.json()["organization"]["email"] == "org@example.com"

    with TestingSessionLocal() as db:
        db_org = db.scalar(select(Organization).where(Organization.email == "org@example.com"))
        assert db_org is not None
        assert db_org.password_hash != "StrongPassword123"
        assert db_org.password_hash.startswith("$2")


@pytest.mark.anyio
async def test_duplicate_email_signup_returns_409(isolated_env):
    transport = ASGITransport(app=app)
    payload = {
        "name": "Org One",
        "email": "dup@example.com",
        "phone": "9876543210",
        "password": "Password1234",
    }

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        first = await client.post("/api/auth/signup", data=payload)
        assert first.status_code == 201

        second = await client.post("/api/auth/signup", data=payload)
        assert second.status_code == 409


@pytest.mark.anyio
async def test_login_logout_and_invalid_credentials(isolated_env):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/api/auth/signup",
            data={
                "name": "Login Org",
                "email": "login@example.com",
                "phone": "9876543210",
                "password": "Password1234",
            },
        )
        await client.post("/api/auth/logout")

        unauth = await client.get("/api/auth/me")
        assert unauth.status_code == 401

        bad_login = await client.post(
            "/api/auth/login",
            json={"email": "login@example.com", "password": "WrongPassword"},
        )
        assert bad_login.status_code == 401

        good_login = await client.post(
            "/api/auth/login",
            json={"email": "login@example.com", "password": "Password1234"},
        )
        assert good_login.status_code == 200
        assert (await client.get("/api/auth/me")).status_code == 200


@pytest.mark.anyio
async def test_inactive_organization_is_blocked(isolated_env):
    TestingSessionLocal, _ = isolated_env
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/api/auth/signup",
            data={
                "name": "Inactive Org",
                "email": "inactive@example.com",
                "phone": "9876543210",
                "password": "Password1234",
            },
        )

        with TestingSessionLocal() as db:
            org = db.scalar(select(Organization).where(Organization.email == "inactive@example.com"))
            assert org is not None
            org.is_active = False
            db.commit()

        me_res = await client.get("/api/auth/me")
        assert me_res.status_code == 403

        login_res = await client.post(
            "/api/auth/login",
            json={"email": "inactive@example.com", "password": "Password1234"},
        )
        assert login_res.status_code == 403


@pytest.mark.anyio
async def test_authenticated_image_upload_validation(isolated_env):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        unauth = await client.post(
            "/api/uploads/image",
            data={"folder": "events"},
            files={"file": ("banner.png", VALID_PNG_BYTES, "image/png")},
        )
        assert unauth.status_code == 401

        await client.post(
            "/api/auth/signup",
            data={
                "name": "Upload Org",
                "email": "upload@example.com",
                "phone": "9876543210",
                "password": "Password1234",
            },
        )

        bad_type = await client.post(
            "/api/uploads/image",
            data={"folder": "events"},
            files={"file": ("notes.txt", b"hello world", "text/plain")},
        )
        assert bad_type.status_code == 400

        spoofed_png = await client.post(
            "/api/uploads/image",
            data={"folder": "events"},
            files={"file": ("fake.png", b"not actually a png", "image/png")},
        )
        assert spoofed_png.status_code == 400

        valid_upload = await client.post(
            "/api/uploads/image",
            data={"folder": "events"},
            files={"file": ("banner.png", VALID_PNG_BYTES, "image/png")},
        )
        assert valid_upload.status_code == 201
        assert valid_upload.json()["url"].startswith("/uploads/events/")


def test_get_owned_event_enforces_tenant_isolation(isolated_env):
    from datetime import date

    TestingSessionLocal, _ = isolated_env
    with TestingSessionLocal() as db:
        org_a = Organization(
            name="Org A",
            email="orga@example.com",
            phone="1111111111",
            password_hash="hashed",
        )
        org_b = Organization(
            name="Org B",
            email="orgb@example.com",
            phone="2222222222",
            password_hash="hashed",
        )
        db.add_all([org_a, org_b])
        db.flush()

        event = Event(
            organization_id=org_a.id,
            slug="org-a-event",
            name="Org A Event",
            description="Private event",
            category="Tech",
            event_date=date(2027, 1, 15),
            start_time="10:00",
            end_time="17:00",
            mode="OFFLINE",
            venue="Main Hall",
            organizer_name="Org A",
            contact_email="orga@example.com",
        )
        db.add(event)
        db.commit()

        owned = get_owned_event(event.id, org_a, db)
        assert owned.id == event.id

        with pytest.raises(HTTPException) as exc_info:
            get_owned_event(event.id, org_b, db)
        assert exc_info.value.status_code == 404


@pytest.mark.anyio
async def test_cloudinary_upload_when_configured(isolated_env, monkeypatch: pytest.MonkeyPatch):
    import cloudinary.uploader

    captured_calls = []

    def fake_upload(file_obj, **kwargs):
        captured_calls.append(kwargs)
        return {"secure_url": "https://res.cloudinary.com/demo/image/upload/v1/eventflow/events/abc.png"}

    monkeypatch.setenv("CLOUDINARY_CLOUD_NAME", "demo-cloud")
    monkeypatch.setenv("CLOUDINARY_API_KEY", "123456")
    monkeypatch.setenv("CLOUDINARY_API_SECRET", "secret")
    get_settings.cache_clear()
    monkeypatch.setattr(cloudinary.uploader, "upload", fake_upload)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/api/auth/signup",
            data={
                "name": "Cloud Org",
                "email": "cloud@example.com",
                "phone": "9876543210",
                "password": "Password1234",
            },
        )
        res = await client.post(
            "/api/uploads/image",
            data={"folder": "events"},
            files={"file": ("banner.png", VALID_PNG_BYTES, "image/png")},
        )
        assert res.status_code == 201
        assert res.json()["url"] == "https://res.cloudinary.com/demo/image/upload/v1/eventflow/events/abc.png"
        assert len(captured_calls) == 1
        assert captured_calls[0]["folder"] == "eventflow/events"
        assert captured_calls[0]["cloud_name"] == "demo-cloud"
