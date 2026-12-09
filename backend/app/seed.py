from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.admin_user import AdminUser
from app.models.event import Event
from app.models.form_field import FormField
from app.models.landing_page import LandingPageConfig
from app.models.organization import Organization
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory


def seed_demo_data(db: Session) -> None:
    """Idempotently seed demo admin, demo organization, showcase event, and registrations."""
    admin = db.scalar(
        select(AdminUser).where(AdminUser.email == "admin@eventflow.dev")
    )
    if admin is None:
        admin = AdminUser(
            name="Platform Owner",
            email="admin@eventflow.dev",
            password_hash=hash_password("AdminPass@123"),
        )
        db.add(admin)

    org = db.scalar(
        select(Organization).where(Organization.email == "demo@eventflow.dev")
    )
    if org is None:
        org = Organization(
            name="TechPulse Community",
            email="demo@eventflow.dev",
            phone="+91 98765 43210",
            password_hash=hash_password("DemoOrg@123"),
            description="Developer conferences, hackathons, and hands-on engineering workshops.",
            is_active=True,
        )
        db.add(org)
        db.flush()

    event = db.scalar(select(Event).where(Event.slug == "techfest-2027"))
    if event is None:
        now = datetime.now(UTC)
        event = Event(
            organization_id=org.id,
            slug="techfest-2027",
            name="TechFest Summit 2027",
            description=(
                "A full-day gathering for builders, students, and software engineers "
                "featuring keynotes, live architecture workshops, and networking."
            ),
            category="Conference",
            event_date=date.today() + timedelta(days=30),
            start_time="09:30",
            end_time="17:30",
            mode="OFFLINE",
            venue="Innovation Convention Center, Bengaluru",
            organizer_name="TechPulse Community",
            contact_email="demo@eventflow.dev",
            contact_phone="+91 98765 43210",
            status="PUBLISHED",
            max_registrations=250,
            registration_start_at=now - timedelta(days=1),
            registration_end_at=now + timedelta(days=29),
        )
        db.add(event)
        db.flush()

        db.add(
            LandingPageConfig(
                event_id=event.id,
                template_id="modern",
                theme={
                    "primaryColor": "#4f46e5",
                    "backgroundColor": "#ffffff",
                    "textColor": "#0f172a",
                    "fontFamily": "sans",
                },
                hero={
                    "heading": "TechFest Summit 2027",
                    "subheading": "One full day of engineering talks, hands-on workshops, and community networking.",
                    "bannerUrl": None,
                    "highlights": ["Free Entry", "6 Speakers", "E-Certificate"],
                },
                sections=[
                    {
                        "id": "seed-about",
                        "type": "about",
                        "title": "About the Event",
                        "enabled": True,
                        "data": {
                            "content": (
                                "Join 250+ engineers, students, and product builders for practical sessions "
                                "on full-stack web architecture, AI systems, and developer tooling."
                            ),
                            "highlights": [
                                "Hands-on FastAPI & Next.js track",
                                "Interactive speaker Q&A",
                                "Lunch & refreshments included",
                                "Digital pass with QR check-in",
                            ],
                        },
                    },
                    {
                        "id": "seed-schedule",
                        "type": "schedule",
                        "title": "Event Schedule",
                        "enabled": True,
                        "data": {
                            "items": [
                                {
                                    "id": "sch-1",
                                    "time": "09:30 AM",
                                    "title": "Check-in & Morning Coffee",
                                    "speaker": "Organizing Team",
                                    "description": "Badge pickup via QR code and networking.",
                                },
                                {
                                    "id": "sch-2",
                                    "time": "10:30 AM",
                                    "title": "Keynote: Designing Resilient Web Platforms",
                                    "speaker": "Aarav Mehta",
                                    "description": "Lessons from scaling APIs and real-time dashboards.",
                                },
                                {
                                    "id": "sch-3",
                                    "time": "02:00 PM",
                                    "title": "Workshop: Full-Stack TypeScript + Python",
                                    "speaker": "Neha Kulkarni",
                                    "description": "End-to-end validation, auth, and transactional workflows.",
                                },
                            ]
                        },
                    },
                    {
                        "id": "seed-speakers",
                        "type": "speakers",
                        "title": "Speakers & Guests",
                        "enabled": True,
                        "data": {
                            "items": [
                                {
                                    "id": "spk-1",
                                    "name": "Aarav Mehta",
                                    "role": "Principal Engineer, CloudScale",
                                    "bio": "Architects distributed backend services and developer platforms.",
                                    "avatarUrl": None,
                                },
                                {
                                    "id": "spk-2",
                                    "name": "Neha Kulkarni",
                                    "role": "Staff Frontend Engineer",
                                    "bio": "Design systems lead focused on web accessibility and performance.",
                                    "avatarUrl": None,
                                },
                            ]
                        },
                    },
                    {
                        "id": "seed-sponsors",
                        "type": "sponsors",
                        "title": "Sponsors & Partners",
                        "enabled": True,
                        "data": {
                            "items": [
                                {
                                    "id": "spn-1",
                                    "name": "DevCloud India",
                                    "tier": "Gold Sponsor",
                                    "logoUrl": None,
                                    "website": "https://example.com",
                                }
                            ]
                        },
                    },
                    {
                        "id": "seed-venue",
                        "type": "venue",
                        "title": "Venue Details",
                        "enabled": True,
                        "data": {
                            "mode": "OFFLINE",
                            "venue": "Innovation Convention Center, Bengaluru",
                            "instructions": "Enter via Gate 2 with your QR ticket pass.",
                            "mapUrl": None,
                        },
                    },
                    {
                        "id": "seed-faqs",
                        "type": "faqs",
                        "title": "Frequently Asked Questions",
                        "enabled": True,
                        "data": {
                            "items": [
                                {
                                    "id": "faq-1",
                                    "question": "Is registration completely free?",
                                    "answer": "Yes, all ticket categories are 100% free.",
                                },
                                {
                                    "id": "faq-2",
                                    "question": "Do I need to bring a laptop?",
                                    "answer": "Recommended for the afternoon hands-on workshop.",
                                },
                            ]
                        },
                    },
                    {
                        "id": "seed-contact",
                        "type": "contact",
                        "title": "Contact Information",
                        "enabled": True,
                        "data": {
                            "organizerName": "TechPulse Community",
                            "email": "demo@eventflow.dev",
                            "phone": "+91 98765 43210",
                            "website": None,
                        },
                    },
                ],
            )
        )

        f_name = FormField(
            event_id=event.id,
            label="Full Name",
            field_key="full_name",
            field_type="short_text",
            placeholder="Enter your full name",
            required=True,
            display_order=0,
        )
        f_email = FormField(
            event_id=event.id,
            label="Email Address",
            field_key="email",
            field_type="email",
            placeholder="you@example.com",
            required=True,
            display_order=1,
        )
        f_phone = FormField(
            event_id=event.id,
            label="Phone Number",
            field_key="phone",
            field_type="phone",
            placeholder="+91 98765 43210",
            required=True,
            display_order=2,
        )
        f_college = FormField(
            event_id=event.id,
            label="College / Company",
            field_key="college_company",
            field_type="short_text",
            placeholder="Your organization or college",
            required=True,
            display_order=3,
        )
        f_year = FormField(
            event_id=event.id,
            label="Experience Level",
            field_key="experience_level",
            field_type="dropdown",
            required=True,
            options=["Student", "0-2 Years", "3-5 Years", "5+ Years"],
            display_order=4,
        )
        db.add_all([f_name, f_email, f_phone, f_college, f_year])
        db.flush()

        t_general = TicketCategory(
            event_id=event.id,
            name="General",
            description="Open community admission",
            quantity=150,
            registered_count=1,
            display_order=0,
        )
        t_student = TicketCategory(
            event_id=event.id,
            name="Student Pass",
            description="For college & university students",
            quantity=80,
            registered_count=1,
            display_order=1,
        )
        t_vip = TicketCategory(
            event_id=event.id,
            name="VIP",
            description="Priority seating and speaker lounge",
            quantity=20,
            registered_count=0,
            display_order=2,
        )
        db.add_all([t_general, t_student, t_vip])
        db.flush()

        db.add_all(
            [
                Registration(
                    registration_code="EVT-DEMO0001",
                    event_id=event.id,
                    ticket_category_id=t_general.id,
                    participant_name="Riya Sharma",
                    participant_email="riya.sharma@example.com",
                    participant_phone="+91 98111 22334",
                    answers=[
                        {
                            "field_id": str(f_name.id),
                            "field_key": "full_name",
                            "label": "Full Name",
                            "field_type": "short_text",
                            "value": "Riya Sharma",
                        },
                        {
                            "field_id": str(f_email.id),
                            "field_key": "email",
                            "label": "Email Address",
                            "field_type": "email",
                            "value": "riya.sharma@example.com",
                        },
                        {
                            "field_id": str(f_phone.id),
                            "field_key": "phone",
                            "label": "Phone Number",
                            "field_type": "phone",
                            "value": "+91 98111 22334",
                        },
                        {
                            "field_id": str(f_college.id),
                            "field_key": "college_company",
                            "label": "College / Company",
                            "field_type": "short_text",
                            "value": "Acme Software",
                        },
                        {
                            "field_id": str(f_year.id),
                            "field_key": "experience_level",
                            "label": "Experience Level",
                            "field_type": "dropdown",
                            "value": "0-2 Years",
                        },
                    ],
                ),
                Registration(
                    registration_code="EVT-DEMO0002",
                    event_id=event.id,
                    ticket_category_id=t_student.id,
                    participant_name="Karthik Rao",
                    participant_email="karthik.rao@example.com",
                    participant_phone="+91 98222 33445",
                    answers=[
                        {
                            "field_id": str(f_name.id),
                            "field_key": "full_name",
                            "label": "Full Name",
                            "field_type": "short_text",
                            "value": "Karthik Rao",
                        },
                        {
                            "field_id": str(f_email.id),
                            "field_key": "email",
                            "label": "Email Address",
                            "field_type": "email",
                            "value": "karthik.rao@example.com",
                        },
                        {
                            "field_id": str(f_phone.id),
                            "field_key": "phone",
                            "label": "Phone Number",
                            "field_type": "phone",
                            "value": "+91 98222 33445",
                        },
                        {
                            "field_id": str(f_college.id),
                            "field_key": "college_company",
                            "label": "College / Company",
                            "field_type": "short_text",
                            "value": "RV College of Engineering",
                        },
                        {
                            "field_id": str(f_year.id),
                            "field_key": "experience_level",
                            "label": "Experience Level",
                            "field_type": "dropdown",
                            "value": "Student",
                        },
                    ],
                ),
            ]
        )

    db.commit()


if __name__ == "__main__":
    with SessionLocal() as session:
        seed_demo_data(session)
    print("Seed completed successfully.")
