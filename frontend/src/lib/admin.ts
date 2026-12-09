import { apiFetch } from "@/lib/api";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface AdminAuthResponse {
  admin: AdminUser;
}

export interface AdminPlatformStats {
  total_organizations: number;
  active_organizations: number;
  total_events: number;
  published_events: number;
  total_registrations: number;
}

export interface AdminOrganizationItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  is_active: boolean;
  event_count: number;
  created_at: string;
}

export interface AdminEventItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  event_date: string;
  status: string;
  is_taken_down: boolean;
  organization_id: string;
  organization_name: string;
  registration_count: number;
  created_at: string;
}

export interface AdminOverviewResponse {
  stats: AdminPlatformStats;
  organizations: AdminOrganizationItem[];
  events: AdminEventItem[];
}

export function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<AdminAuthResponse> {
  return apiFetch<AdminAuthResponse>("/api/admin/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function logoutAdmin(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/api/admin/logout", {
    method: "POST",
  });
}

export function getAdminMe(): Promise<AdminAuthResponse> {
  return apiFetch<AdminAuthResponse>("/api/admin/me", {
    cache: "no-store",
  });
}

export function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  return apiFetch<AdminOverviewResponse>("/api/admin/overview", {
    cache: "no-store",
  });
}

export function updateAdminOrgStatus(
  orgId: string,
  is_active: boolean
): Promise<AdminOrganizationItem> {
  return apiFetch<AdminOrganizationItem>(
    `/api/admin/organizations/${orgId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ is_active }),
    }
  );
}

export function updateAdminEventTakedown(
  eventId: string,
  is_taken_down: boolean
): Promise<AdminEventItem> {
  return apiFetch<AdminEventItem>(`/api/admin/events/${eventId}/takedown`, {
    method: "PATCH",
    body: JSON.stringify({ is_taken_down }),
  });
}
