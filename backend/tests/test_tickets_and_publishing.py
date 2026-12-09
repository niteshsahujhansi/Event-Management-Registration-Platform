from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from uuid import UUID

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app
from app.models.ticket_category import TicketCategory


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_tickets.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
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
        yield TestingSessionLocal
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()
        engine.dispose()


async def _create_org_and_event(client: AsyncClient, email: str, slug: str) -> str:
    signup = await client.post(
        "/api/auth/signup",
        data={
            "name": f"Org {email}",
            "email": email,
            "phone": "9876543210",
            "password": "StrongPassword123",
        },
    )
    assert signup.status_code == 201

    ev = await client.post(
        "/api/org/events",
        json={
            "name": f"Event {slug}",
            "slug": slug,
            "description": "Full day engineering summit and hands-on tracks.",
            "category": "Conference",
            "event_date": str(date.today() + timedelta(days=25)),
            "start_time": "09:00",
            "end_time": "17:00",
            "mode": "OFFLINE",
            "venue": "Main Auditorium",
            "organizer_name": "Tech Guild",
            "contact_email": email,
        },
    )
    assert ev.status_code == 201
    return ev.json()["id"]


@pytest.mark.anyio
async def test_ticket_categories_capacity_guards_and_publishing(isolated_db):
    TestingSessionLocal = isolated_db
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        event_id = await _create_org_and_event(
            client, "tickets@example.com", "techfest-2027"
        )

        # Draft event is unavailable publicly
        draft_public = await client.get("/api/public/events/techfest-2027")
        assert draft_public.status_code == 404

        now = datetime.now(UTC)
        put_res = await client.put(
            f"/api/org/events/{event_id}/tickets",
            json={
                "max_registrations": 80,
                "registration_start_at": (now - timedelta(hours=1)).isoformat(),
                "registration_end_at": (now + timedelta(days=5)).isoformat(),
                "categories": [
                    {"name": "General", "description": "Open pass", "quantity": 50},
                    {"name": "Student Pass", "description": "Valid ID", "quantity": 40},
                    {"name": "VIP", "description": "Front row", "quantity": 10},
                ],
            },
        )
        assert put_res.status_code == 200
        ticket_data = put_res.json()
        assert len(ticket_data["categories"]) == 3
        assert ticket_data["total_capacity"] == 80  # capped by max_registrations

        general_id = ticket_data["categories"][0]["id"]

        # Simulate 5 existing registrations on General
        with TestingSessionLocal() as db:
            cat = db.scalar(
                select(TicketCategory).where(TicketCategory.id == UUID(general_id))
            )
            assert cat is not None
            cat.registered_count = 5
            db.commit()

        # Cannot shrink General quantity below 5
        shrink_err = await client.put(
            f"/api/org/events/{event_id}/tickets",
            json={
                "max_registrations": 80,
                "categories": [
                    {"id": general_id, "name": "General", "quantity": 3},
                ],
            },
        )
        assert shrink_err.status_code == 409

        # Cannot delete General since registered_count > 0
        delete_err = await client.put(
            f"/api/org/events/{event_id}/tickets",
            json={
                "max_registrations": 80,
                "categories": [
                    {"name": "Only VIP", "quantity": 10},
                ],
            },
        )
        assert delete_err.status_code == 409

        # Publish event -> accessible publicly without login
        pub_res = await client.patch(
            f"/api/org/events/{event_id}/status",
            json={"action": "publish"},
        )
        assert pub_res.status_code == 200
        assert pub_res.json()["status"] == "PUBLISHED"

    # Unauthenticated client fetches public event
    async with AsyncClient(transport=transport, base_url="http://test") as anon_client:
        public_res = await anon_client.get("/api/public/events/techfest-2027")
        assert public_res.status_code == 200
        body = public_res.json()
        assert body["registration_open"] is True
        assert body["registration_state"] == "OPEN"
        assert body["total_remaining_seats"] == 75
        assert body["ticket_categories"][0]["remaining_seats"] == 45
        assert len(body["form_fields"]) == 3

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/api/auth/login",
            json={"email": "tickets@example.com", "password": "StrongPassword123"},
        )
        close_res = await client.patch(
            f"/api/org/events/{event_id}/status",
            json={"action": "close"},
        )
        assert close_res.status_code == 200
        assert close_res.json()["status"] == "CLOSED"

        closed_pub = await client.get("/api/public/events/techfest-2027")
        assert closed_pub.status_code == 200
        assert closed_pub.json()["registration_open"] is False
        assert closed_pub.json()["registration_state"] == "CLOSED"

        unpub_res = await client.patch(
            f"/api/org/events/{event_id}/status",
            json={"action": "unpublish"},
        )
        assert unpub_res.status_code == 200
        assert (await client.get("/api/public/events/techfest-2027")).status_code == 404


@pytest.mark.anyio
async def test_registration_window_and_sold_out_states(isolated_db):
    TestingSessionLocal = isolated_db
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        event_id = await _create_org_and_event(
            client, "window@example.com", "window-event"
        )
        await client.patch(
            f"/api/org/events/{event_id}/status", json={"action": "publish"}
        )

        now = datetime.now(UTC)

        # Future start date -> NOT_STARTED
        await client.put(
            f"/api/org/events/{event_id}/tickets",
            json={
                "registration_start_at": (now + timedelta(days=2)).isoformat(),
                "registration_end_at": (now + timedelta(days=5)).isoformat(),
                "categories": [{"name": "General", "quantity": 10}],
            },
        )
        not_started = (await client.get("/api/public/events/window-event")).json()
        assert not_started["registration_open"] is False
        assert not_started["registration_state"] == "NOT_STARTED"

        # Past end date -> ENDED
        await client.put(
            f"/api/org/events/{event_id}/tickets",
            json={
                "registration_start_at": (now - timedelta(days=5)).isoformat(),
                "registration_end_at": (now - timedelta(hours=1)).isoformat(),
                "categories": [{"name": "General", "quantity": 10}],
            },
        )
        ended = (await client.get("/api/public/events/window-event")).json()
        assert ended["registration_open"] is False
        assert ended["registration_state"] == "ENDED"

        # Valid window, sold out -> SOLD_OUT
        tickets = (
            await client.put(
                f"/api/org/events/{event_id}/tickets",
                json={
                    "registration_start_at": (now - timedelta(hours=1)).isoformat(),
                    "registration_end_at": (now + timedelta(days=2)).isoformat(),
                    "categories": [{"name": "General", "quantity": 2}],
                },
            )
        ).json()
        cat_id = UUID(tickets["categories"][0]["id"])
        with TestingSessionLocal() as db:
            cat = db.scalar(select(TicketCategory).where(TicketCategory.id == cat_id))
            assert cat is not None
            cat.registered_count = 2
            db.commit()

        sold_out = (await client.get("/api/public/events/window-event")).json()
        assert sold_out["registration_open"] is False
        assert sold_out["registration_state"] == "SOLD_OUT"
        assert sold_out["total_remaining_seats"] == 0


@pytest.mark.anyio
async def test_tickets_and_status_cross_org_isolation(isolated_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client_a:
        event_id = await _create_org_and_event(
            client_a, "owner@example.com", "owner-slug"
        )

    async with AsyncClient(transport=transport, base_url="http://test") as client_b:
        await _create_org_and_event(client_b, "other@example.com", "other-slug")
        assert (
            await client_b.get(f"/api/org/events/{event_id}/tickets")
        ).status_code == 404
        assert (
            await client_b.put(
                f"/api/org/events/{event_id}/tickets",
                json={"categories": [{"name": "Hijack", "quantity": 5}]},
            )
        ).status_code == 404
        assert (
            await client_b.patch(
                f"/api/org/events/{event_id}/status",
                json={"action": "publish"},
            )
        ).status_code == 404
