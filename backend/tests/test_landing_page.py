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
    db_file = tmp_path / "test_landing.db"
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


async def _create_org_and_event(client: AsyncClient, email: str) -> str:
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
            "name": "Design Systems Conf",
            "description": "Deep dive into component libraries and accessibility.",
            "category": "Conference",
            "event_date": str(date.today() + timedelta(days=20)),
            "start_time": "09:30",
            "end_time": "17:30",
            "mode": "OFFLINE",
            "venue": "Tech Park Auditorium",
            "organizer_name": "Design Guild",
            "contact_email": email,
        },
    )
    assert ev.status_code == 201
    return ev.json()["id"]


@pytest.mark.anyio
async def test_get_and_update_landing_page_config(isolated_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        event_id = await _create_org_and_event(client, "builder@example.com")

        get_res = await client.get(f"/api/org/events/{event_id}/landing-page")
        assert get_res.status_code == 200
        bundle = get_res.json()
        assert bundle["config"]["template_id"] == "modern"
        assert bundle["config"]["hero"]["heading"] == "Design Systems Conf"
        assert len(bundle["config"]["sections"]) == 3

        update_payload = {
            "template_id": "editorial",
            "theme": {
                "primaryColor": "#059669",
                "backgroundColor": "#faf7f2",
                "textColor": "#1e293b",
                "fontFamily": "serif",
            },
            "hero": {
                "heading": "Design Systems Conf 2027",
                "subheading": "Craft resilient, accessible UI at scale.",
                "bannerUrl": "/uploads/events/banner.png",
                "highlights": ["Free Entry", "8 Speakers", "Live Q&A"],
            },
            "sections": [
                {
                    "id": "sec-about",
                    "type": "about",
                    "title": "About the Event",
                    "enabled": True,
                    "data": {
                        "content": "Full-day conference for frontend engineers.",
                        "highlights": ["Workshop tracks", "Networking lunch"],
                    },
                },
                {
                    "id": "sec-schedule",
                    "type": "schedule",
                    "title": "Event Schedule",
                    "enabled": True,
                    "data": {
                        "items": [
                            {
                                "id": "sch-1",
                                "time": "10:00 AM",
                                "title": "Opening Keynote",
                                "description": "Design tokens in practice.",
                                "speaker": "Aarav Patel",
                            }
                        ]
                    },
                },
                {
                    "id": "sec-speakers",
                    "type": "speakers",
                    "title": "Speakers",
                    "enabled": True,
                    "data": {
                        "items": [
                            {
                                "id": "spk-1",
                                "name": "Aarav Patel",
                                "role": "Staff UI Engineer",
                                "bio": "Leads design infrastructure.",
                                "avatarUrl": None,
                            }
                        ]
                    },
                },
                {
                    "id": "sec-sponsors",
                    "type": "sponsors",
                    "title": "Sponsors",
                    "enabled": True,
                    "data": {
                        "items": [
                            {
                                "id": "spn-1",
                                "name": "DevCloud",
                                "tier": "Gold",
                                "logoUrl": None,
                                "website": "https://example.com",
                            }
                        ]
                    },
                },
                {
                    "id": "sec-venue",
                    "type": "venue",
                    "title": "Venue Details",
                    "enabled": True,
                    "data": {
                        "mode": "OFFLINE",
                        "venue": "Tech Park Auditorium",
                        "instructions": "Gate 2 entry with digital pass.",
                    },
                },
                {
                    "id": "sec-faqs",
                    "type": "faqs",
                    "title": "FAQs",
                    "enabled": True,
                    "data": {
                        "items": [
                            {
                                "id": "faq-1",
                                "question": "Is registration free?",
                                "answer": "Yes, all tickets are free.",
                            }
                        ]
                    },
                },
                {
                    "id": "sec-contact",
                    "type": "contact",
                    "title": "Contact Information",
                    "enabled": True,
                    "data": {
                        "organizerName": "Design Guild",
                        "email": "builder@example.com",
                        "phone": "9876543210",
                    },
                },
            ],
        }

        put_res = await client.put(
            f"/api/org/events/{event_id}/landing-page", json=update_payload
        )
        assert put_res.status_code == 200
        saved = put_res.json()["config"]
        assert saved["template_id"] == "editorial"
        assert saved["theme"]["primaryColor"] == "#059669"
        assert saved["theme"]["fontFamily"] == "serif"
        assert saved["hero"]["highlights"] == ["Free Entry", "8 Speakers", "Live Q&A"]
        assert len(saved["sections"]) == 7

        bad_color = await client.put(
            f"/api/org/events/{event_id}/landing-page",
            json={
                **update_payload,
                "theme": {**update_payload["theme"], "primaryColor": "red"},
            },
        )
        assert bad_color.status_code == 422


@pytest.mark.anyio
async def test_landing_page_cross_org_isolation(isolated_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client_a:
        event_id = await _create_org_and_event(client_a, "owner@example.com")

    async with AsyncClient(transport=transport, base_url="http://test") as client_b:
        await _create_org_and_event(client_b, "other@example.com")
        assert (
            await client_b.get(f"/api/org/events/{event_id}/landing-page")
        ).status_code == 404
        assert (
            await client_b.put(
                f"/api/org/events/{event_id}/landing-page",
                json={
                    "template_id": "modern",
                    "theme": {
                        "primaryColor": "#4f46e5",
                        "backgroundColor": "#ffffff",
                        "textColor": "#0f172a",
                        "fontFamily": "sans",
                    },
                    "hero": {"heading": "Hijacked", "subheading": "", "highlights": []},
                    "sections": [],
                },
            )
        ).status_code == 404


@pytest.mark.anyio
async def test_reorder_remove_and_readd_sections_persistence(isolated_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        event_id = await _create_org_and_event(client, "reorder@example.com")
        initial = (
            await client.get(f"/api/org/events/{event_id}/landing-page")
        ).json()["config"]

        # Remove middle section, reverse remaining, and add a new FAQs section
        remaining = [initial["sections"][2], initial["sections"][0]]
        remaining.append(
            {
                "id": "sec-faq-new",
                "type": "faqs",
                "title": "FAQs",
                "enabled": True,
                "data": {
                    "items": [
                        {
                            "id": "faq-1",
                            "question": "Can I bring a friend?",
                            "answer": "Yes, have them register separately.",
                        }
                    ]
                },
            }
        )

        put_res = await client.put(
            f"/api/org/events/{event_id}/landing-page",
            json={
                "template_id": initial["template_id"],
                "theme": initial["theme"],
                "hero": initial["hero"],
                "sections": remaining,
            },
        )
        assert put_res.status_code == 200
        saved_types = [s["type"] for s in put_res.json()["config"]["sections"]]
        assert saved_types == ["contact", "about", "faqs"]

        refetched = (
            await client.get(f"/api/org/events/{event_id}/landing-page")
        ).json()["config"]
        assert [s["type"] for s in refetched["sections"]] == [
            "contact",
            "about",
            "faqs",
        ]
