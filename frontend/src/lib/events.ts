import { apiFetch } from "@/lib/api";

export type EventMode = "ONLINE" | "OFFLINE";
export type EventStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "CANCELLED";

export interface EventSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
  event_date: string;
  start_time: string;
  end_time: string;
  mode: EventMode;
  venue: string;
  status: EventStatus;
  banner_url: string | null;
  logo_url: string | null;
  registration_count: number;
  total_capacity: number;
  created_at: string;
}

export interface EventDetail extends EventSummary {
  organization_id: string;
  description: string;
  organizer_name: string;
  contact_email: string;
  contact_phone: string | null;
  gallery_urls: string[];
  promo_video_url: string | null;
  max_registrations: number | null;
  registration_start_at: string | null;
  registration_end_at: string | null;
  updated_at: string;
}

export interface EventPayload {
  name: string;
  slug?: string | null;
  description: string;
  category: string;
  event_date: string;
  start_time: string;
  end_time: string;
  mode: EventMode;
  venue: string;
  organizer_name: string;
  contact_email: string;
  contact_phone?: string | null;
  banner_url?: string | null;
  logo_url?: string | null;
  gallery_urls?: string[];
  promo_video_url?: string | null;
}

export interface DashboardStats {
  total_events: number;
  active_events: number;
  total_registrations: number;
}

export interface RecentRegistrationItem {
  id: string;
  registration_code: string;
  participant_name: string;
  participant_email: string;
  event_id: string;
  event_name: string;
  ticket_category_name: string;
  created_at: string;
}

export interface DashboardResponse {
  stats: DashboardStats;
  upcoming_events: EventSummary[];
  past_events: EventSummary[];
  recent_registrations: RecentRegistrationItem[];
}

export function fetchDashboard(): Promise<DashboardResponse> {
  return apiFetch<DashboardResponse>("/api/org/dashboard", {
    cache: "no-store",
  });
}

export function listEvents(): Promise<EventSummary[]> {
  return apiFetch<EventSummary[]>("/api/org/events", { cache: "no-store" });
}

export function createEvent(payload: EventPayload): Promise<EventDetail> {
  return apiFetch<EventDetail>("/api/org/events", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchEventDetail(eventId: string): Promise<EventDetail> {
  return apiFetch<EventDetail>(`/api/org/events/${eventId}`, {
    cache: "no-store",
  });
}

export function updateEvent(
  eventId: string,
  payload: Partial<EventPayload>
): Promise<EventDetail> {
  return apiFetch<EventDetail>(`/api/org/events/${eventId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function uploadImage(
  file: File,
  folder: "logos" | "events" | "speakers"
): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const res = await apiFetch<{ url: string }>("/api/uploads/image", {
    method: "POST",
    body: formData,
  });
  return res.url;
}
