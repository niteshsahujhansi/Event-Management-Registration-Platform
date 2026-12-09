import { apiFetch } from "@/lib/api";
import type { EventDetail, EventStatus } from "@/lib/events";

export interface TicketCategory {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  quantity: number;
  registered_count: number;
  display_order: number;
}

export interface EventTicketsBundle {
  event_id: string;
  slug: string;
  status: EventStatus;
  max_registrations: number | null;
  registration_start_at: string | null;
  registration_end_at: string | null;
  total_registered: number;
  total_capacity: number;
  categories: TicketCategory[];
}

export interface TicketCategoryInput {
  id?: string;
  name: string;
  description?: string | null;
  quantity: number;
}

export interface TicketsUpdatePayload {
  max_registrations?: number | null;
  registration_start_at?: string | null;
  registration_end_at?: string | null;
  categories: TicketCategoryInput[];
}

export type EventStatusAction = "publish" | "unpublish" | "close" | "cancel";

export function fetchEventTickets(
  eventId: string
): Promise<EventTicketsBundle> {
  return apiFetch<EventTicketsBundle>(`/api/org/events/${eventId}/tickets`, {
    cache: "no-store",
  });
}

export function saveEventTickets(
  eventId: string,
  payload: TicketsUpdatePayload
): Promise<EventTicketsBundle> {
  return apiFetch<EventTicketsBundle>(`/api/org/events/${eventId}/tickets`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function updateEventStatus(
  eventId: string,
  action: EventStatusAction
): Promise<EventDetail> {
  return apiFetch<EventDetail>(`/api/org/events/${eventId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ action }),
  });
}
