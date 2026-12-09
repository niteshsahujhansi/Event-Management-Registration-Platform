from datetime import date, timedelta
from pathlib import Path
from uuid import UUID

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app
from app.models.event import Event
from app.models.form_field import FormField
from app.models.landing_page import LandingPageConfig
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_events.db"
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


async def _signup_org(client: AsyncClient, name: str, email: str):
    res = await client.post(
        "/api/auth/signup",
        data={
            "name": name,
            "email": email,
            "phone": "9876543210",
            "password": "StrongPassword123",
        },
    )
    assert res.status_code == 201
    return res.json()["organization"]


@pytest.mark.anyio
async def test_create_event_initializes_defaults_and_unique_slugs(isolated_db):
    TestingSessionLocal = isolated_db
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await _signup_org(client, "Alpha Org", "alpha@example.com")

        payload = {
            "name": "TechFest 2027",
            "description": "Annual campus technology conference and hackathon.",
            "category": "Conference",
            "event_date": str(date.today() + timedelta(days=15)),
            "start_time": "09:00",
            "end_time": "17:00",
            "mode": "OFFLINE",
            "venue": "Main Auditorium",
            "organizer_name": "Alpha Org",
            "contact_email": "hello@alpha.org",
            "contact_phone": "+919876543210",
        }

        first = await client.post("/api/org/events", json=payload)
        assert first.status_code == 201
        ev1 = first.json()
        assert ev1["slug"] == "techfest-2027"
        assert ev1["status"] == "DRAFT"
        assert ev1["total_capacity"] == 100

        # Auto-generated duplicate name should receive -2 suffix
        second = await client.post("/api/org/events", json=payload)
        assert second.status_code == 201
        assert second.json()["slug"] == "techfest-2027-2"

        # Explicit conflicting custom slug returns 409
        conflict = await client.post(
            "/api/org/events",
            json={**payload, "slug": "techfest-2027"},
        )
        assert conflict.status_code == 409

    with TestingSessionLocal() as db:
        ev1_id = UUID(ev1["id"])
        landing = db.scalar(
            select(LandingPageConfig).where(LandingPageConfig.event_id == ev1_id)
        )
        assert landing is not None
        assert landing.template_id == "modern"
        assert len(landing.sections) == 3

        fields = list(
            db.scalars(select(FormField).where(FormField.event_id == ev1_id)).all()
        )
        assert [f.field_key for f in fields] == ["full_name", "email", "phone"]

        tickets = list(
            db.scalars(select(TicketCategory).where(TicketCategory.event_id == ev1_id)).all()
        )
        assert len(tickets) == 1
        assert tickets[0].name == "General Admission"
        assert tickets[0].quantity == 100


@pytest.mark.anyio
async def test_dashboard_stats_upcoming_past_and_recent_registrations(isolated_db):
    TestingSessionLocal = isolated_db
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await _signup_org(client, "Dashboard Org", "dash@example.com")

        upcoming_res = await client.post(
            "/api/org/events",
            json={
                "name": "Upcoming Summit",
                "description": "Future developer summit in the city.",
                "category": "Conference",
                "event_date": str(date.today() + timedelta(days=10)),
                "start_time": "10:00",
                "end_time": "16:00",
                "mode": "ONLINE",
                "venue": "Zoom Live",
                "organizer_name": "Dashboard Org",
                "contact_email": "dash@example.com",
            },
        )
        assert upcoming_res.status_code == 201
        upcoming_id = UUID(upcoming_res.json()["id"])

        past_res = await client.post(
            "/api/org/events",
            json={
                "name": "Past Meetup",
                "description": "Completed community engineering meetup.",
                "category": "Meetup",
                "event_date": str(date.today() - timedelta(days=10)),
                "start_time": "18:00",
                "end_time": "20:00",
                "mode": "OFFLINE",
                "venue": "Hub 1",
                "organizer_name": "Dashboard Org",
                "contact_email": "dash@example.com",
            },
        )
        assert past_res.status_code == 201

    with TestingSessionLocal() as db:
        ev = db.scalar(select(Event).where(Event.id == upcoming_id))
        assert ev is not None
        ev.status = "PUBLISHED"
        ticket = db.scalar(
            select(TicketCategory).where(TicketCategory.event_id == upcoming_id)
        )
        assert ticket is not None
        db.add(
            Registration(
                registration_code="EVT-100001",
                event_id=upcoming_id,
                ticket_category_id=ticket.id,
                participant_name="Riya Sharma",
                participant_email="riya@example.com",
                participant_phone="9998887776",
                answers=[],
            )
        )
        db.commit()

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/api/auth/login",
            json={"email": "dash@example.com", "password": "StrongPassword123"},
        )
        dash = await client.get("/api/org/dashboard")
        assert dash.status_code == 200
        data = dash.json()
        assert data["stats"] == {
            "total_events": 2,
            "active_events": 1,
            "total_registrations": 1,
        }
        assert len(data["upcoming_events"]) == 1
        assert data["upcoming_events"][0]["name"] == "Upcoming Summit"
        assert len(data["past_events"]) == 1
        assert data["past_events"][0]["name"] == "Past Meetup"
        assert len(data["recent_registrations"]) == 1
        assert data["recent_registrations"][0]["registration_code"] == "EVT-100001"


@pytest.mark.anyio
async def test_update_event_and_cross_org_isolation(isolated_db):
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client_a:
        await _signup_org(client_a, "Org A", "orga@example.com")
        created = await client_a.post(
            "/api/org/events",
            json={
                "name": "Org A Workshop",
                "description": "Hands-on backend workshop with FastAPI.",
                "category": "Workshop",
                "event_date": str(date.today() + timedelta(days=5)),
                "start_time": "10:00",
                "end_time": "13:00",
                "mode": "OFFLINE",
                "venue": "Room 301",
                "organizer_name": "Org A",
                "contact_email": "orga@example.com",
            },
        )
        assert created.status_code == 201
        event_id = created.json()["id"]

        updated = await client_a.patch(
            f"/api/org/events/{event_id}",
            json={"name": "Org A Workshop Pro", "end_time": "15:00"},
        )
        assert updated.status_code == 200
        assert updated.json()["name"] == "Org A Workshop Pro"
        assert updated.json()["end_time"] == "15:00"

        bad_time = await client_a.patch(
            f"/api/org/events/{event_id}",
            json={"start_time": "16:00", "end_time": "14:00"},
        )
        assert bad_time.status_code == 422

    async with AsyncClient(transport=transport, base_url="http://test") as client_b:
        await _signup_org(client_b, "Org B", "orgb@example.com")
        assert (await client_b.get(f"/api/org/events/{event_id}")).status_code == 404
        assert (
            await client_b.patch(
                f"/api/org/events/{event_id}", json={"name": "Hijacked"}
            )
        ).status_code == 404
        dash_b = await client_b.get("/api/org/dashboard")
        assert dash_b.status_code == 200
        assert dash_b.json()["stats"]["total_events"] == 0
