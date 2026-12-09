"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Calendar,
  ExternalLink,
  LogOut,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AdminGuard, useAdminAuth } from "@/components/admin/admin-guard";
import { ApiError } from "@/lib/api";
import {
  fetchAdminOverview,
  updateAdminEventTakedown,
  updateAdminOrgStatus,
  type AdminOverviewResponse,
} from "@/lib/admin";

function AdminConsoleContent() {
  const { admin, logout } = useAdminAuth();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAdminOverview()
      .then((res) => {
        if (!cancelled) {
          setOverview(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load admin overview."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleOrg = async (orgId: string, nextActive: boolean) => {
    setError(null);
    setBusyKey(`org-${orgId}`);
    try {
      const updated = await updateAdminOrgStatus(orgId, nextActive);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              organizations: prev.organizations.map((o) =>
                o.id === orgId ? updated : o
              ),
              stats: {
                ...prev.stats,
                active_organizations: prev.organizations.reduce(
                  (acc, o) =>
                    acc + ((o.id === orgId ? nextActive : o.is_active) ? 1 : 0),
                  0
                ),
              },
            }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to update organization status."
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleEvent = async (eventId: string, nextTakenDown: boolean) => {
    setError(null);
    setBusyKey(`ev-${eventId}`);
    try {
      const updated = await updateAdminEventTakedown(eventId, nextTakenDown);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              events: prev.events.map((ev) =>
                ev.id === eventId ? updated : ev
              ),
            }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to update event moderation status."
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold">
              <Shield aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight">
                EventFlow Platform Admin
              </p>
              <p className="text-xs text-slate-400">{admin.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs font-medium text-slate-300 hover:text-white"
            >
              Platform Home
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Platform Moderation &amp; Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor all registered organizations, active events, and total
            registrations across EventFlow.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : (
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                <span>Organizations</span>
                <Building2 aria-hidden="true" className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {overview?.stats.total_organizations ?? 0}
                <span className="ml-2 text-xs font-medium text-emerald-700">
                  ({overview?.stats.active_organizations ?? 0} active)
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                <span>Total Events</span>
                <Calendar aria-hidden="true" className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {overview?.stats.total_events ?? 0}
                <span className="ml-2 text-xs font-medium text-emerald-700">
                  ({overview?.stats.published_events ?? 0} live)
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                <span>Platform Registrations</span>
                <Users aria-hidden="true" className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {overview?.stats.total_registrations ?? 0}
              </p>
            </div>
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            Organizations ({overview?.organizations.length ?? 0})
          </h2>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="admin-orgs-caption"
            className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption id="admin-orgs-caption" className="sr-only">
                All organizations registered on EventFlow
              </caption>
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Organization
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Phone
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Events
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(overview?.organizations ?? []).map((org) => (
                  <tr key={org.id} className="hover:bg-slate-50/70">
                    <th scope="row" className="px-4 py-3 font-medium text-slate-900">
                      <div>{org.name}</div>
                      <div className="text-xs font-normal text-slate-500">
                        {org.email}
                      </div>
                    </th>
                    <td className="px-4 py-3 text-slate-700">{org.phone}</td>
                    <td className="px-4 py-3 text-slate-700">{org.event_count}</td>
                    <td className="px-4 py-3">
                      {org.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" />
                          Deactivated
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busyKey === `org-${org.id}`}
                        onClick={() =>
                          void handleToggleOrg(org.id, !org.is_active)
                        }
                        className={`inline-flex min-h-8 items-center rounded-lg px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                          org.is_active
                            ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {org.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            All Events ({overview?.events.length ?? 0})
          </h2>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="admin-events-caption"
            className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption id="admin-events-caption" className="sr-only">
                All events across organizations
              </caption>
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Event
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Organization
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Registrations
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Moderation
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(overview?.events ?? []).map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <th scope="row" className="px-4 py-3 font-medium text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{ev.name}</span>
                        {ev.status === "PUBLISHED" && !ev.is_taken_down && (
                          <Link
                            href={`/event/${ev.slug}`}
                            target="_blank"
                            aria-label={`Open ${ev.name}`}
                            className="text-indigo-600 hover:text-indigo-800"
                          >
                            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                      <div className="font-mono text-xs font-normal text-slate-500">
                        /event/{ev.slug}
                      </div>
                    </th>
                    <td className="px-4 py-3 text-slate-700">
                      {ev.organization_name}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {ev.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {ev.registration_count}
                    </td>
                    <td className="px-4 py-3">
                      {ev.is_taken_down ? (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          Taken Down
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          Visible
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busyKey === `ev-${ev.id}`}
                        onClick={() =>
                          void handleToggleEvent(ev.id, !ev.is_taken_down)
                        }
                        className={`inline-flex min-h-8 items-center rounded-lg px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                          ev.is_taken_down
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                        }`}
                      >
                        {ev.is_taken_down ? "Restore" : "Take Down"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminGuard>
      <AdminConsoleContent />
    </AdminGuard>
  );
}
