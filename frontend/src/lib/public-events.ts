import { apiFetch } from "@/lib/api";
import type { FormFieldConfig } from "@/lib/form-fields";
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

export function fetchPublicEvent(slug: string): Promise<PublicEventBundle> {
  return apiFetch<PublicEventBundle>(`/api/public/events/${encodeURIComponent(slug)}`, {
    cache: "no-store",
  });
}
