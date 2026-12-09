import html
import logging
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class RegistrationEmailPayload:
    to_email: str
    participant_name: str
    event_name: str
    event_slug: str
    event_date: str
    start_time: str
    end_time: str
    venue: str
    mode: str
    ticket_category_name: str
    registration_code: str


def _build_email_bodies(payload: RegistrationEmailPayload) -> tuple[str, str, str]:
    settings = get_settings()
    confirmation_url = (
        f"{settings.frontend_url.rstrip('/')}/event/{payload.event_slug}"
        f"/confirmation/{payload.registration_code}"
    )
    subject = f"Registration Confirmed: {payload.event_name} ({payload.registration_code})"

    text_body = (
        f"Hi {payload.participant_name},\n\n"
        f"Your registration for {payload.event_name} is confirmed!\n\n"
        f"Registration ID: {payload.registration_code}\n"
        f"Ticket Category: {payload.ticket_category_name} (Free)\n"
        f"Date: {payload.event_date} ({payload.start_time} - {payload.end_time})\n"
        f"Format: {payload.mode}\n"
        f"Venue / Platform: {payload.venue}\n\n"
        f"View your confirmation & ticket pass:\n{confirmation_url}\n\n"
        f"See you at the event!\n"
    )

    esc = html.escape
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
      <h2 style="color: #4f46e5;">You're registered for {esc(payload.event_name)}!</h2>
      <p>Hi {esc(payload.participant_name)},</p>
      <p>Thank you for registering. Here are your pass details:</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Registration ID:</strong> {esc(payload.registration_code)}</p>
        <p style="margin: 4px 0;"><strong>Ticket Category:</strong> {esc(payload.ticket_category_name)} (Free)</p>
        <p style="margin: 4px 0;"><strong>Date &amp; Time:</strong> {esc(payload.event_date)} · {esc(payload.start_time)}–{esc(payload.end_time)}</p>
        <p style="margin: 4px 0;"><strong>Location ({esc(payload.mode)}):</strong> {esc(payload.venue)}</p>
      </div>
      <p>
        <a href="{esc(confirmation_url)}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600;">
          View Confirmation &amp; Ticket Pass
        </a>
      </p>
    </div>
    """
    return subject, text_body, html_body


def send_registration_confirmation_email(payload: RegistrationEmailPayload) -> None:
    """Send registration confirmation via configured provider (console, smtp, or resend)."""
    if not payload.to_email:
        logger.warning(
            "Skipping confirmation email for %s: no email address present.",
            payload.registration_code,
        )
        return

    settings = get_settings()
    subject, text_body, html_body = _build_email_bodies(payload)
    provider = settings.email_provider.lower().strip()

    try:
        if provider == "resend" and settings.resend_api_key:
            response = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.resend_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.email_from,
                    "to": [payload.to_email],
                    "subject": subject,
                    "text": text_body,
                    "html": html_body,
                },
                timeout=10.0,
            )
            response.raise_for_status()
            return

        if provider == "smtp" and settings.smtp_host:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.email_from
            msg["To"] = payload.to_email
            msg.set_content(text_body)
            msg.add_alternative(html_body, subtype="html")

            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
                server.starttls()
                if settings.smtp_user and settings.smtp_password:
                    server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
            return

        # Default dev fallback: log email safely without failing registration
        logger.info(
            "[DEV EMAIL PREVIEW] To=%s | Subject=%s | Code=%s",
            payload.to_email,
            subject,
            payload.registration_code,
        )
    except Exception:
        logger.exception(
            "Failed to deliver confirmation email for registration %s",
            payload.registration_code,
        )
