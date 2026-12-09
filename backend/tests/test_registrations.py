from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app
from app.routers import public_events as public_events_router


@pytest.fixture()
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_reg.db"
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
        yield
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()
        engine.dispose()


async def _setup_published_event(
    client: AsyncClient,
    slug: str,
    categories: list[dict],
    max_registrations: int | None = None,
) -> tuple[str, list[dict]]:
    await client.post(
        "/api/auth/signup",
        data={
            "name": "Reg Org",
            "email": f"{slug}@example.com",
            "phone": "9876543210",
            "password": "StrongPassword123",
        },
    )
    ev = await client.post(
        "/api/org/events",
        json={
            "name": f"Summit {slug}",
            "slug": slug,
            "description": "Public developer summit with hands-on tracks.",
            "category": "Conference",
            "event_date": str(date.today() + timedelta(days=20)),
            "start_time": "09:00",
            "end_time": "17:00",
            "mode": "OFFLINE",
            "venue": "Main Hall",
            "organizer_name": "Reg Org",
            "contact_email": f"{slug}@example.com",
        },
    )
    assert ev.status_code == 201
    event_id = ev.json()["id"]

    tickets = await client.put(
        f"/api/org/events/{event_id}/tickets",
        json={
            "max_registrations": max_registrations,
            "categories": categories,
        },
    )
    assert tickets.status_code == 200

    pub = await client.patch(
        f"/api/org/events/{event_id}/status", json={"action": "publish"}
    )
    assert pub.status_code == 200

    return event_id, tickets.json()["categories"]


@pytest.mark.anyio
async def test_public_registration_confirmation_and_email_dispatch(
    isolated_env, monkeypatch: pytest.MonkeyPatch
):
    sent_emails = []
    monkeypatch.setattr(
        public_events_router,
        "send_registration_confirmation_email",
        lambda payload: sent_emails.append(payload),
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        event_id, cats = await _setup_published_event(
            client,
            "pyconf-2027",
            [{"name": "Student Pass", "quantity": 5}],
        )
        cat_id = cats[0]["id"]

        # Add a custom college field
        await client.put(
            f"/api/org/events/{event_id}/form",
            json={
                "fields": [
                    {"label": "Full Name", "field_type": "short_text", "required": True},
                    {"label": "Email Address", "field_type": "email", "required": True},
                    {"label": "College", "field_type": "short_text", "required": True},
                ]
            },
        )

    async with AsyncClient(transport=transport, base_url="http://test") as anon:
        # Invalid submission should fail 422 without consuming a seat
        bad = await anon.post(
            "/api/public/events/pyconf-2027/register",
            json={
                "ticket_category_id": cat_id,
                "answers": {"full_name": "Aarav", "email_address": "bad-email"},
            },
        )
        assert bad.status_code == 422
        assert "email_address" in bad.json()["detail"]["field_errors"]
        assert "college" in bad.json()["detail"]["field_errors"]

        # Valid submission
        good = await anon.post(
            "/api/public/events/pyconf-2027/register",
            json={
                "ticket_category_id": cat_id,
                "answers": {
                    "full_name": "Aarav Mehta",
                    "email_address": "Aarav@Example.com",
                    "college": "IIT Bombay",
                },
            },
        )
        assert good.status_code == 201
        conf = good.json()
        assert conf["registration_code"].startswith("EVT-")
        assert conf["ticket_category_name"] == "Student Pass"
        assert conf["participant_name"] == "Aarav Mehta"
        assert conf["participant_email"] == "aarav@example.com"
        assert len(sent_emails) == 1
        assert sent_emails[0].registration_code == conf["registration_code"]

        # Confirmation lookup works publicly
        fetched = await anon.get(
            f"/api/public/events/pyconf-2027/registrations/{conf['registration_code']}"
        )
        assert fetched.status_code == 200
        assert fetched.json()["participant_name"] == "Aarav Mehta"

        # Seat count decremented on public event payload
        pub_event = (await anon.get("/api/public/events/pyconf-2027")).json()
        assert pub_event["total_remaining_seats"] == 4
        assert pub_event["ticket_categories"][0]["remaining_seats"] == 4


@pytest.mark.anyio
async def test_seat_limits_and_max_registrations_enforced(isolated_env):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        _, cats = await _setup_published_event(
            client,
            "cap-test",
            [
                {"name": "Tier A", "quantity": 1},
                {"name": "Tier B", "quantity": 5},
            ],
            max_registrations=2,
        )
        tier_a_id = cats[0]["id"]
        tier_b_id = cats[1]["id"]

    async with AsyncClient(transport=transport, base_url="http://test") as anon:
        # 1st fills Tier A
        r1 = await anon.post(
            "/api/public/events/cap-test/register",
            json={
                "ticket_category_id": tier_a_id,
                "answers": {"full_name": "User 1", "email": "u1@example.com"},
            },
        )
        assert r1.status_code == 201

        # 2nd on Tier A fails 409 sold out
        r2 = await anon.post(
            "/api/public/events/cap-test/register",
            json={
                "ticket_category_id": tier_a_id,
                "answers": {"full_name": "User 2", "email": "u2@example.com"},
            },
        )
        assert r2.status_code == 409

        # 2nd total on Tier B succeeds (reaches max_registrations=2)
        r3 = await anon.post(
            "/api/public/events/cap-test/register",
            json={
                "ticket_category_id": tier_b_id,
                "answers": {"full_name": "User 2", "email": "u2@example.com"},
            },
        )
        assert r3.status_code == 201

        # 3rd total on Tier B blocked by event max_registrations=2
        r4 = await anon.post(
            "/api/public/events/cap-test/register",
            json={
                "ticket_category_id": tier_b_id,
                "answers": {"full_name": "User 3", "email": "u3@example.com"},
            },
        )
        assert r4.status_code == 409


@pytest.mark.anyio
async def test_closed_and_expired_events_reject_registration_and_gated_upload(isolated_env):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        event_id, cats = await _setup_published_event(
            client,
            "gated-event",
            [{"name": "General", "quantity": 10}],
        )
        cat_id = cats[0]["id"]

        # Without a file field, public upload returns 400
        no_file_field = await client.post(
            "/api/public/events/gated-event/upload",
            files={"file": ("doc.pdf", b"%PDF-1.4\n%%EOF", "application/pdf")},
        )
        assert no_file_field.status_code == 400

        # Add a file field -> PDF upload succeeds
        await client.put(
            f"/api/org/events/{event_id}/form",
            json={
                "fields": [
                    {"label": "Full Name", "field_type": "short_text", "required": True},
                    {"label": "Email", "field_type": "email", "required": True},
                    {"label": "Resume", "field_type": "file", "required": False},
                ]
            },
        )
        ok_upload = await client.post(
            "/api/public/events/gated-event/upload",
            files={"file": ("resume.pdf", b"%PDF-1.4\n%%EOF", "application/pdf")},
        )
        assert ok_upload.status_code == 201
        assert ok_upload.json()["url"].startswith("/uploads/attachments/")

        # Expire registration window
        past = datetime.now(UTC) - timedelta(hours=1)
        await client.put(
            f"/api/org/events/{event_id}/tickets",
            json={
                "registration_end_at": past.isoformat(),
                "categories": [{"id": cat_id, "name": "General", "quantity": 10}],
            },
        )
        expired_reg = await client.post(
            "/api/public/events/gated-event/register",
            json={
                "ticket_category_id": cat_id,
                "answers": {"full_name": "Late User", "email": "late@example.com"},
            },
        )
        assert expired_reg.status_code == 409
