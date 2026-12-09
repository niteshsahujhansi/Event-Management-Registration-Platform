import { apiFetch } from "@/lib/api";
import type { FormFieldConfig, FormValues } from "@/lib/form-fields";
import type { LandingPageConfig } from "@/lib/landing-page";

export type RegistrationState =
  | "OPEN"
  | "NOT_STARTED"
  | "ENDED"
  | "SOLD_OUT"
  | "CLOSED"
  | "UNAVAILABLE";

export interface PublicOrganizationInfo {
  name: string;
  logo_url: string | null;
  description: string | null;
}

export interface PublicEventInfo {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  event_date: string;
  start_time: string;
  end_time: string;
  mode: "ONLINE" | "OFFLINE";
  venue: string;
  organizer_name: string;
  contact_email: string;
  contact_phone: string | null;
  banner_url: string | null;
  logo_url: string | null;
  gallery_urls: string[];
  promo_video_url: string | null;
  status: string;
  max_registrations: number | null;
  registration_start_at: string | null;
  registration_end_at: string | null;
  total_capacity: number;
  registration_count: number;
}

export interface PublicTicketCategory {
  id: string;
  name: string;
  description: string | null;
  quantity: number;
  registered_count: number;
  remaining_seats: number;
  is_sold_out: boolean;
  display_order: number;
}

export interface PublicEventBundle {
  event: PublicEventInfo;
  organization: PublicOrganizationInfo;
  config: LandingPageConfig;
  form_fields: FormFieldConfig[];
  ticket_categories: PublicTicketCategory[];
  registration_open: boolean;
  registration_state: RegistrationState;
  registration_message: string;
  total_remaining_seats: number;
}

export interface AnswerSnapshotItem {
  field_id: string;
  field_key: string;
  label: string;
  field_type: string;
  value: string | string[] | number;
}

export interface ConfirmationEventSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
  event_date: string;
  start_time: string;
  end_time: string;
  mode: "ONLINE" | "OFFLINE";
  venue: string;
  organizer_name: string;
  contact_email: string;
  banner_url: string | null;
  logo_url: string | null;
}

export interface RegistrationConfirmation {
  id: string;
  registration_code: string;
  ticket_category_id: string;
  ticket_category_name: string;
  participant_name: string;
  participant_email: string;
  participant_phone: string | null;
  answers: AnswerSnapshotItem[];
  created_at: string;
  event: ConfirmationEventSummary;
}

export function fetchPublicEvent(slug: string): Promise<PublicEventBundle> {
  return apiFetch<PublicEventBundle>(
    `/api/public/events/${encodeURIComponent(slug)}`,
    { cache: "no-store" }
  );
}

export function submitPublicRegistration(
  slug: string,
  payload: {
    ticket_category_id: string;
    answers: FormValues;
    fallback_email?: string;
  }
): Promise<RegistrationConfirmation> {
  return apiFetch<RegistrationConfirmation>(
    `/api/public/events/${encodeURIComponent(slug)}/register`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function fetchRegistrationConfirmation(
  slug: string,
  registrationCode: string
): Promise<RegistrationConfirmation> {
  return apiFetch<RegistrationConfirmation>(
    `/api/public/events/${encodeURIComponent(slug)}/registrations/${encodeURIComponent(
      registrationCode
    )}`,
    { cache: "no-store" }
  );
}

export async function uploadPublicAttachment(
  slug: string,
  file: File
): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await apiFetch<{ url: string }>(
    `/api/public/events/${encodeURIComponent(slug)}/upload`,
    {
      method: "POST",
      body: formData,
    }
  );
  return res.url;
}
