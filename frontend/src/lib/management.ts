import { apiFetch } from "@/lib/api";
import type { AnswerSnapshotItem } from "@/lib/public-events";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface CategoryBreakdownItem {
  id: string;
  name: string;
  quantity: number;
  registered_count: number;
  remaining_seats: number;
}

export interface DailyRegistrationCount {
  date: string;
  count: number;
}

export interface EventAnalytics {
  event_id: string;
  total_registrations: number;
  total_capacity: number;
  seats_remaining: number;
  category_breakdown: CategoryBreakdownItem[];
  registrations_over_time: DailyRegistrationCount[];
}

export interface ParticipantListItem {
  id: string;
  registration_code: string;
  ticket_category_id: string;
  ticket_category_name: string;
  participant_name: string;
  participant_email: string;
  participant_phone: string | null;
  answers: AnswerSnapshotItem[];
  created_at: string;
}

export interface ParticipantListResponse {
  total: number;
  page: number;
  page_size: number;
  items: ParticipantListItem[];
}

export interface RegistrationQueryParams {
  search?: string;
  ticket_category_id?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

function buildQueryString(params: RegistrationQueryParams): string {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.ticket_category_id)
    qs.set("ticket_category_id", params.ticket_category_id);
  if (params.date_from) qs.set("date_from", params.date_from);
  if (params.date_to) qs.set("date_to", params.date_to);
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export function fetchEventAnalytics(eventId: string): Promise<EventAnalytics> {
  return apiFetch<EventAnalytics>(`/api/org/events/${eventId}/analytics`, {
    cache: "no-store",
  });
}

export function fetchEventRegistrations(
  eventId: string,
  params: RegistrationQueryParams = {}
): Promise<ParticipantListResponse> {
  return apiFetch<ParticipantListResponse>(
    `/api/org/events/${eventId}/registrations${buildQueryString(params)}`,
    { cache: "no-store" }
  );
}

export async function downloadParticipantsCsv(
  eventId: string,
  eventSlug: string,
  params: RegistrationQueryParams = {}
): Promise<void> {
  const qs = buildQueryString({
    search: params.search,
    ticket_category_id: params.ticket_category_id,
    date_from: params.date_from,
    date_to: params.date_to,
  });
  const res = await fetch(
    `${API_BASE_URL}/api/org/events/${eventId}/registrations/export${qs}`,
    {
      method: "GET",
      credentials: "include",
    }
  );
  if (!res.ok) {
    throw new Error("Failed to export participant CSV.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${eventSlug}-participants.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function deleteEventById(eventId: string): Promise<void> {
  return apiFetch<void>(`/api/org/events/${eventId}`, {
    method: "DELETE",
  });
}
