import csv
import io
from datetime import date, timedelta
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_mgmt.db"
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
        yield
    finally:
        app.dependency_overrides.clear()
        get_settings.cache_clear()
        engine.dispose()


async def _seed_event_with_registrations(client: AsyncClient) -> tuple[str, str, str]:
    await client.post(
        "/api/auth/signup",
        data={
            "name": "Mgmt Org",
            "email": "mgmt@example.com",
            "phone": "9876543210",
            "password": "StrongPassword123",
        },
    )
    ev = await client.post(
        "/api/org/events",
        json={
            "name": "Cloud Summit",
            "slug": "cloud-summit",
            "description": "Cloud architecture conference for engineers.",
            "category": "Conference",
            "event_date": str(date.today() + timedelta(days=14)),
            "start_time": "09:00",
            "end_time": "17:00",
            "mode": "OFFLINE",
            "venue": "Hall A",
            "organizer_name": "Mgmt Org",
            "contact_email": "mgmt@example.com",
        },
    )
    event_id = ev.json()["id"]

    await client.put(
        f"/api/org/events/{event_id}/form",
        json={
            "fields": [
                {"label": "Full Name", "field_type": "short_text", "required": True},
                {"label": "Email", "field_type": "email", "required": True},
                {"label": "Phone", "field_type": "phone", "required": False},
                {"label": "Organization", "field_type": "short_text", "required": False},
            ]
        },
    )
    tickets = (
        await client.put(
            f"/api/org/events/{event_id}/tickets",
            json={
                "categories": [
                    {"name": "General", "quantity": 10},
                    {"name": "VIP", "quantity": 5},
                ]
            },
        )
    ).json()["categories"]

    await client.patch(
        f"/api/org/events/{event_id}/status", json={"action": "publish"}
    )

    gen_id = tickets[0]["id"]
    vip_id = tickets[1]["id"]

    # Register two participants (one with commas & formula-like string to verify CSV safety)
    await client.post(
        "/api/public/events/cloud-summit/register",
        json={
            "ticket_category_id": gen_id,
            "answers": {
                "full_name": "Priya Nair",
                "email": "priya@example.com",
                "phone": "9876500001",
                "organization": "Acme, Inc.",
            },
        },
    )
    await client.post(
        "/api/public/events/cloud-summit/register",
        json={
            "ticket_category_id": vip_id,
            "answers": {
                "full_name": "Rohan Das",
                "email": "rohan@example.com",
                "phone": "9876500002",
                "organization": "=CMD()",
            },
        },
    )

    return event_id, gen_id, vip_id


@pytest.mark.anyio
async def test_analytics_search_filter_csv_export_and_delete(isolated_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        event_id, _, vip_id = await _seed_event_with_registrations(client)

        analytics = await client.get(f"/api/org/events/{event_id}/analytics")
        assert analytics.status_code == 200
        a_data = analytics.json()
        assert a_data["total_registrations"] == 2
        assert a_data["total_capacity"] == 15
        assert a_data["seats_remaining"] == 13
        assert len(a_data["registrations_over_time"]) == 1
        assert a_data["registrations_over_time"][0]["count"] == 2

        # Search by phone
        phone_search = await client.get(
            f"/api/org/events/{event_id}/registrations", params={"search": "00001"}
        )
        assert phone_search.status_code == 200
        assert phone_search.json()["total"] == 1
        assert phone_search.json()["items"][0]["participant_name"] == "Priya Nair"

        # Filter by VIP ticket category + date_from=today
        today_str = str(date.today())
        vip_filter = await client.get(
            f"/api/org/events/{event_id}/registrations",
            params={"ticket_category_id": vip_id, "date_from": today_str},
        )
        assert vip_filter.status_code == 200
        assert vip_filter.json()["total"] == 1
        assert vip_filter.json()["items"][0]["participant_name"] == "Rohan Das"

        # CSV Export includes dynamic Organization column + protects against formula injection
        csv_res = await client.get(
            f"/api/org/events/{event_id}/registrations/export"
        )
        assert csv_res.status_code == 200
        assert "text/csv" in csv_res.headers["content-type"]

        decoded = csv_res.content.decode("utf-8-sig")
        parsed_rows = list(csv.reader(io.StringIO(decoded)))
        assert parsed_rows[0][:6] == [
            "Registration ID",
            "Participant Name",
            "Email",
            "Phone",
            "Ticket Category",
            "Registered At (UTC)",
        ]
        assert "Organization" in parsed_rows[0]
        org_idx = parsed_rows[0].index("Organization")
        exported_orgs = {r[1]: r[org_idx] for r in parsed_rows[1:]}
        assert exported_orgs["Priya Nair"] == "Acme, Inc."
        assert exported_orgs["Rohan Das"] == "'=CMD()"

        # Delete event works cleanly even with existing registrations
        del_res = await client.delete(f"/api/org/events/{event_id}")
        assert del_res.status_code == 204
        assert (await client.get(f"/api/org/events/{event_id}")).status_code == 404


@pytest.mark.anyio
async def test_management_endpoints_cross_org_isolation(isolated_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client_a:
        event_id, _, _ = await _seed_event_with_registrations(client_a)

    async with AsyncClient(transport=transport, base_url="http://test") as client_b:
        await client_b.post(
            "/api/auth/signup",
            data={
                "name": "Other Org",
                "email": "other@example.com",
                "phone": "9999999999",
                "password": "StrongPassword123",
            },
        )
        assert (
            await client_b.get(f"/api/org/events/{event_id}/analytics")
        ).status_code == 404
        assert (
            await client_b.get(f"/api/org/events/{event_id}/registrations")
        ).status_code == 404
        assert (
            await client_b.get(f"/api/org/events/{event_id}/registrations/export")
        ).status_code == 404
        assert (
            await client_b.delete(f"/api/org/events/{event_id}")
        ).status_code == 404
