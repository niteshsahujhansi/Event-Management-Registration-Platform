# EventFlow — Event Management & Registration Platform

A full-stack multi-tenant Event Management & Registration Platform built for the **Addon Shareware Private Limited** take-home assignment. Organizations can sign up, create events, design custom landing pages with a no-code builder, configure dynamic registration forms and free ticket tiers, publish public event links, collect registrations with confirmation emails & QR passes, and manage attendees from an analytics dashboard.

---

## Demo Walkthrough Video

- **Watch Demo:** [EventFlow End-to-End Demo Walkthrough (Google Drive)](https://drive.google.com/file/d/1VGGO8XkeVlihTubW3Aa_3VkyHqquQNbK/view?usp=sharing)

Walks through organization sign-up, creating an event, customizing the landing page builder, configuring the registration form & ticket tiers, publishing the event, registering as a visitor (confirmation & QR pass), and reviewing/exporting participants in the organizer dashboard.

---

## 1. Tech Stack & Rationale

| Layer | Choice | Why This Choice |
| :--- | :--- | :--- |
| **Frontend** | **Next.js 16 (App Router) + TypeScript + Tailwind CSS** | Clean component architecture, native dynamic routes (`/event/[slug]`, `/confirmation/[registrationCode]`), responsive layouts, and strong type safety. |
| **Backend** | **FastAPI (Python) + Pydantic v2 + Uvicorn** | Explicit REST API with automatic OpenAPI docs (`/docs`), strict schema validation, background email tasks, and clean dependency injection (`get_current_org`, `get_current_admin`). |
| **ORM & Migrations** | **SQLAlchemy 2.0 + Alembic** | Relational integrity across organizations, events, form fields, ticket categories, and registrations, plus atomic SQL `UPDATE` seat reservation and versioned migrations. |
| **Database** | **PostgreSQL (or SQLite for zero-setup local dev)** | PostgreSQL provides ACID transactions and production scalability; SQLAlchemy models use cross-compatible types (`Uuid`, `JSON`) so local development works out-of-the-box with SQLite or PostgreSQL via `DATABASE_URL`. |
| **Authentication** | **bcrypt + HS256 JWT in `HttpOnly` cookies** | Transparent, self-contained session auth separating Organization (`org_access_token`) and Platform Admin (`admin_access_token`) tokens. |
| **Email** | **Resend API / SMTP (Nodemailer-equivalent via `smtplib`) / Console Dev Preview** | Configurable via `EMAIL_PROVIDER` (`console`, `smtp`, or `resend`) so local testing works without external credentials while production sends real emails. |
| **UI Enhancements** | `@dnd-kit`, `qrcode`, `recharts`, `lucide-react` | Powers drag-and-drop landing page section reordering, downloadable PNG QR tickets, and registrations-over-time charts. |

---

## 2. Database Schema & ER Diagram

```mermaid
erDiagram
    organizations ||--o{ events : "owns"
    events ||--|| landing_page_configs : "has"
    events ||--o{ form_fields : "defines"
    events ||--o{ ticket_categories : "offers"
    events ||--o{ registrations : "collects"
    ticket_categories ||--o{ registrations : "assigns"

    organizations {
        uuid id PK
        string name
        string email UK
        string phone
        string password_hash
        string logo_url
        text description
        boolean is_active
        datetime created_at
    }

    events {
        uuid id PK
        uuid organization_id FK
        string slug UK
        string name
        text description
        string category
        date event_date
        string start_time
        string end_time
        string mode
        string venue
        string status
        boolean is_taken_down
        int max_registrations
        datetime registration_start_at
        datetime registration_end_at
    }

    landing_page_configs {
        uuid id PK
        uuid event_id UK
        string template_id
        json theme
        json hero
        json sections
    }

    form_fields {
        uuid id PK
        uuid event_id FK
        string label
        string field_key
        string field_type
        boolean required
        json options
        json validation_rules
        int display_order
    }

    ticket_categories {
        uuid id PK
        uuid event_id FK
        string name
        string description
        int quantity
        int registered_count
        int display_order
    }

    registrations {
        uuid id PK
        string registration_code UK
        uuid event_id FK
        uuid ticket_category_id FK
        string participant_name
        string participant_email
        string participant_phone
        json answers
        datetime created_at
    }

    admin_users {
        uuid id PK
        string name
        string email UK
        string password_hash
        datetime created_at
    }
```

---

## 3. Local Setup Steps

### Prerequisites
- **Node.js** `20+` and **npm**
- **Python** `3.12+` and **uv** (`https://docs.astral.sh/uv/`)
- *(Optional)* PostgreSQL instance (or use default SQLite `sqlite:///./dev.db` for local dev)

### 3.1 Backend Setup (`backend/`)
```bash
cd backend
cp .env.example .env
# For quick local start without PostgreSQL, set DATABASE_URL=sqlite:///./dev.db in backend/.env
# Or keep postgresql+psycopg://... pointed at your PostgreSQL database.

uv sync
uv run alembic upgrade head
uv run python -m app.seed
uv run python app/main.py
# (or: uv run uvicorn app.main:app --reload --port 8000)
```
- API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`

### 3.2 Frontend Setup (`frontend/`)
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
- App URL: `http://localhost:3000`

### 3.3 Running Automated Tests
```bash
cd backend
uv run pytest -v
```
```bash
cd frontend
npm run lint
npm run build
```

---

## 4. Environment Variables (`.env.example`)

- **`backend/.env.example`**:
  - `DATABASE_URL` — PostgreSQL (`postgresql+psycopg://...`) or SQLite (`sqlite:///./dev.db`)
  - `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `JWT_EXPIRE_MINUTES`
  - `CORS_ORIGINS` — Frontend origin (e.g. `http://localhost:3000`)
  - `UPLOAD_DIR` — Local directory for uploaded logos, banners, and attachments (`uploads`)
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — Optional Cloudinary credentials for persistent cloud file storage in production
  - `FRONTEND_URL` — Used to construct confirmation links in emails
  - `EMAIL_PROVIDER` (`console` | `smtp` | `resend`), `EMAIL_FROM`, `SMTP_*`, `RESEND_API_KEY`
- **`frontend/.env.example`**:
  - `NEXT_PUBLIC_API_URL` — FastAPI base URL (`http://localhost:8000`)

---

## 5. Test Credentials (Created by `python -m app.seed`)

| Role | Login URL | Email | Password |
| :--- | :--- | :--- | :--- |
| **Organization Account** | `http://localhost:3000/login` | `demo@eventflow.dev` | `DemoOrg@123` |
| **Platform Admin (Bonus)** | `http://localhost:3000/admin/login` | `admin@eventflow.dev` | `AdminPass@123` |
| **Seeded Public Event** | `http://localhost:3000/event/techfest-2027` | *(Public — no login)* | — |

---

## 6. Features Completed, Skipped & Known Issues

### Core Modules Completed
1. **Organization Registration & Auth:** Sign-up with logo upload, bcrypt hashing, HttpOnly JWT cookie login/logout, and strict server-side tenant isolation (`get_current_org` + `get_owned_event`).
2. **Organization Dashboard:** KPI cards (`total_events`, `active_events`, `total_registrations`), Upcoming/Past event tabs, Recent Registrations table, and quick Create Event action.
3. **Event Creation & Editing:** 2-step wizard (basic details, format, contact info, editable URL slug, banner & logo uploads, plus bonus gallery & promo video fields).
4. **Landing Page Builder:** Split-screen builder with theme/color/font customization, hero editor, all 7 section editors (`About`, `Schedule`, `Speakers`, `Sponsors`, `Venue`, `FAQs`, `Contact`), add/remove/hide/reorder controls, Desktop/Tablet/Mobile preview, and `/dashboard/events/[eventId]/preview`.
5. **Dynamic Registration Form Builder:** Quick field presets, all 9 core field types (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`), custom options editor, mandatory/optional toggles, live validation preview, and parity server-side validation.
6. **Ticket Categories & Capacity:** Multi-tier free tickets, per-category quantities, event-wide `max_registrations` cap, registration open/close dates, live remaining seat display, and automatic shutoff on sold-out/expired/closed states.
7. **Publishing & Public Link:** Readable `/event/[slug]` URLs, copy link, publish/unpublish/close/cancel lifecycle controls.
8. **Participant Registration:** Atomic conditional seat reservation, unique `EVT-XXXXXXXX` IDs, confirmation page `/event/[slug]/confirmation/[registrationCode]`, and background confirmation email delivery.
9. **Event Management Dashboard:** Per-event stats, category breakdown, participant table with search (name/email/phone/code) and filters (ticket category & date range), full-details modal, RFC-4180 formula-safe CSV export, and event deletion.
10. **UI/UX:** Responsive mobile/tablet/desktop layouts, loading skeletons, empty states, and accessible forms/tables/dialogs.

### Bonus Features Completed
- **Admin Panel (`/admin/login`, `/admin`):** Separate admin auth, platform totals, activate/deactivate organizations, take down/restore events.
- **Multiple Landing Page Templates:** `Modern Conference` and `Minimal Editorial`.
- **Drag-and-Drop Landing Page Reordering:** `@dnd-kit` drag-and-drop alongside accessible Up/Down buttons.
- **Custom Validation Rules & File Upload Field:** `minLength`/`maxLength`/`min`/`max` rules and gated public `file` upload field (`JPEG`/`PNG`/`WebP`/`PDF`).
- **Downloadable QR Code Ticket Pass:** Scannable QR ticket with PNG download and Print support.
- **Registrations-Over-Time Chart:** Recharts trend visualization on the Event Overview tab.
- **Automated Backend Test Suite:** `25` pytest tests covering auth, isolation, builders, capacity concurrency, CSV escaping, and admin moderation.

### Skipped / Deferred & Known Notes
- **File Storage Mode:** Uses Cloudinary automatically when `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are configured (recommended for Vercel/serverless production); otherwise falls back to local disk storage (`UPLOAD_DIR`) for zero-setup local testing.
- **Email Delivery in Default Local Mode:** Defaults to `EMAIL_PROVIDER=console` so local testing works without SMTP/Resend secrets; configure `EMAIL_PROVIDER=smtp` or `resend` in `.env` for live inbox delivery.

---

## 7. Assumptions Made

1. **All registrations are free:** Ticket categories control eligibility and seat quotas without payment processing.
2. **Dynamic form identity extraction:** When a participant submits custom fields, `participant_name`, `participant_email`, and `participant_phone` are extracted deterministically from matching `full_name`/`name` keys and `email`/`phone` field types so search, confirmation emails, and recent-registrations feeds remain consistent even when organizers customize labels.
3. **Answer snapshots:** Submitted participant answers store `{ field_id, field_key, label, field_type, value }` snapshots at registration time so later edits or removals of form fields do not corrupt historical participant views or CSV exports.
4. **Ticket category deletion guard:** Categories with `registered_count > 0` cannot be deleted or shrunk below their current `registered_count` to preserve registration integrity.
