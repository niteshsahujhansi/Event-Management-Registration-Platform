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
from app.models.form_field import FormField
from app.services.form_validation import validate_registration_answers


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_forms.db"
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
            "name": "Hackathon 2027",
            "description": "24-hour student and developer innovation hackathon.",
            "category": "Hackathon",
            "event_date": str(date.today() + timedelta(days=30)),
            "start_time": "09:00",
            "end_time": "18:00",
            "mode": "OFFLINE",
            "venue": "Innovation Lab",
            "organizer_name": "Tech Club",
            "contact_email": email,
        },
    )
    assert ev.status_code == 201
    return ev.json()["id"]


@pytest.mark.anyio
async def test_form_builder_crud_all_field_types_and_validation(isolated_db):
    TestingSessionLocal = isolated_db
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        event_id = await _create_org_and_event(client, "forms@example.com")

        starter = await client.get(f"/api/org/events/{event_id}/form")
        assert starter.status_code == 200
        assert [f["field_key"] for f in starter.json()["fields"]] == [
            "full_name",
            "email",
            "phone",
        ]

        # Reject dropdown without options
        bad_put = await client.put(
            f"/api/org/events/{event_id}/form",
            json={
                "fields": [
                    {
                        "label": "Track",
                        "field_type": "dropdown",
                        "required": True,
                        "options": [],
                    }
                ]
            },
        )
        assert bad_put.status_code == 422

        # Save all 9 core field types + file + duplicate label key deduplication
        full_payload = {
            "fields": [
                {
                    "label": "Full Name",
                    "field_type": "short_text",
                    "required": True,
                    "validation_rules": {"minLength": 2, "maxLength": 60},
                },
                {"label": "Email", "field_type": "email", "required": True},
                {"label": "Phone", "field_type": "phone", "required": True},
                {
                    "label": "Age",
                    "field_type": "number",
                    "required": True,
                    "validation_rules": {"min": 16, "max": 99},
                },
                {
                    "label": "Year of Study",
                    "field_type": "dropdown",
                    "required": True,
                    "options": ["1st Year", "2nd Year", "3rd Year", "4th Year"],
                },
                {
                    "label": "T-Shirt Size",
                    "field_type": "radio",
                    "required": True,
                    "options": ["S", "M", "L", "XL"],
                },
                {
                    "label": "Tracks",
                    "field_type": "checkbox",
                    "required": True,
                    "options": ["AI", "Web", "Cloud"],
                },
                {"label": "Birth Date", "field_type": "date", "required": False},
                {"label": "Bio", "field_type": "long_text", "required": False},
                {"label": "Company", "field_type": "short_text", "required": False},
                {"label": "Company", "field_type": "short_text", "required": False},
                {"label": "Resume", "field_type": "file", "required": False},
            ]
        }

        put_res = await client.put(
            f"/api/org/events/{event_id}/form", json=full_payload
        )
        assert put_res.status_code == 200
        saved_fields = put_res.json()["fields"]
        assert len(saved_fields) == 12
        keys = [f["field_key"] for f in saved_fields]
        assert "company" in keys and "company_2" in keys

    with TestingSessionLocal() as db:
        db_fields = list(
            db.scalars(
                select(FormField)
                .where(FormField.event_id == UUID(event_id))
                .order_by(FormField.display_order.asc())
            ).all()
        )

        # Valid submission
        snapshots, errors = validate_registration_answers(
            db_fields,
            {
                "full_name": "Ananya Verma",
                "email": "ANANYA@Example.com",
                "phone": "+91 98765-43210",
                "age": "21",
                "year_of_study": "3rd Year",
                "t_shirt_size": "M",
                "tracks": ["AI", "Web"],
                "birth_date": "2005-04-12",
                "resume": "/uploads/events/resume.pdf",
            },
        )
        assert errors == {}
        assert any(
            s["field_key"] == "email" and s["value"] == "ananya@example.com"
            for s in snapshots
        )
        assert any(s["field_key"] == "age" and s["value"] == 21 for s in snapshots)

        # Invalid submission catches all error types
        _, bad_errors = validate_registration_answers(
            db_fields,
            {
                "full_name": "A",
                "email": "not-an-email",
                "phone": "123",
                "age": 12,
                "year_of_study": "PhD",
                "t_shirt_size": "XXXL",
                "tracks": [],
                "birth_date": "invalid-date",
            },
        )
        assert set(bad_errors.keys()) == {
            "full_name",
            "email",
            "phone",
            "age",
            "year_of_study",
            "t_shirt_size",
            "tracks",
            "birth_date",
        }


@pytest.mark.anyio
async def test_form_builder_cross_org_isolation(isolated_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client_a:
        event_id = await _create_org_and_event(client_a, "owner@example.com")

    async with AsyncClient(transport=transport, base_url="http://test") as client_b:
        await _create_org_and_event(client_b, "other@example.com")
        assert (
            await client_b.get(f"/api/org/events/{event_id}/form")
        ).status_code == 404
        assert (
            await client_b.put(
                f"/api/org/events/{event_id}/form", json={"fields": []}
            )
        ).status_code == 404
