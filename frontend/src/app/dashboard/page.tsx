"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  Users,
  Video,
} from "lucide-react";
import { useOrgAuth } from "@/components/auth-guard";
import { ApiError } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/auth";
import {
  fetchDashboard,
  type DashboardResponse,
  type EventStatus,
  type EventSummary,
} from "@/lib/events";

const STATUS_BADGE: Record<EventStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  PUBLISHED: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-amber-100 text-amber-800",
  CANCELLED: "bg-rose-100 text-rose-800",
};

function EventCard({ event }: { event: EventSummary }) {
  const bannerSrc = resolveMediaUrl(event.banner_url);
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md">
      <div className="relative h-36 bg-slate-100">
        {bannerSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bannerSrc}
            alt={`${event.name} banner`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-indigo-50 to-slate-100">
            <Calendar aria-hidden="true" className="h-9 w-9 text-indigo-400" />
          </div>
        )}
        <span
          className={`absolute top-3 right-3 rounded-full px-2.5 py-1 text-xs font-semibold ${
            STATUS_BADGE[event.status] ?? "bg-slate-100 text-slate-700"
          }`}
        >
          {event.status}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase">
            {event.category}
          </p>
          <h3 className="text-lg font-semibold text-slate-900">{event.name}</h3>
        </div>

        <dl className="space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Date and time</dt>
            <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>
              {event.event_date} · {event.start_time}–{event.end_time}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Format and venue</dt>
            {event.mode === "ONLINE" ? (
              <Video
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-slate-400"
              />
            ) : (
              <MapPin
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-slate-400"
              />
            )}
            <dd className="truncate">
              {event.mode === "ONLINE" ? "Online · " : ""}
              {event.venue}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Registrations</dt>
            <Users aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>
              {event.registration_count} / {event.total_capacity} registered
            </dd>
          </div>
        </dl>

        <div className="mt-auto pt-2">
          <Link
            href={`/dashboard/events/${event.id}`}
            className="inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            Manage Event
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function DashboardPage() {
  const { organization } = useOrgAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");

  useEffect(() => {
    let cancelled = false;
    fetchDashboard()
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load dashboard data."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const displayedEvents =
    activeTab === "upcoming"
      ? (data?.upcoming_events ?? [])
      : (data?.past_events ?? []);

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {organization.name} Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your events, active landing pages, and incoming registrations.
          </p>
        </div>

        <Link
          href="/dashboard/events/new"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <CalendarPlus aria-hidden="true" className="h-4 w-4" />
          Create New Event
        </Link>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-3" aria-label="Loading metrics">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
            />
          ))}
        </div>
      ) : (
        <section aria-labelledby="kpi-heading" className="grid gap-4 sm:grid-cols-3">
          <h2 id="kpi-heading" className="sr-only">
            Key Organization Metrics
          </h2>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between text-sm font-medium text-slate-500">
              <span>Total Events Created</span>
              <Calendar aria-hidden="true" className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {data?.stats.total_events ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between text-sm font-medium text-slate-500">
              <span>Active Events</span>
              <CheckCircle2
                aria-hidden="true"
                className="h-4 w-4 text-emerald-600"
              />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {data?.stats.active_events ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between text-sm font-medium text-slate-500">
              <span>Total Registrations</span>
              <Users aria-hidden="true" className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {data?.stats.total_registrations ?? 0}
            </p>
          </div>
        </section>
      )}

      <section aria-labelledby="events-list-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="events-list-heading"
            className="text-xl font-semibold text-slate-900"
          >
            Your Events
          </h2>

          <div
            role="tablist"
            aria-label="Event timeframe filter"
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "upcoming"}
              onClick={() => setActiveTab("upcoming")}
              className={`min-h-9 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                activeTab === "upcoming"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Upcoming ({data?.upcoming_events.length ?? 0})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "past"}
              onClick={() => setActiveTab("past")}
              className={`min-h-9 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                activeTab === "past"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Past ({data?.past_events.length ?? 0})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : displayedEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h3 className="text-base font-semibold text-slate-900">
              {activeTab === "upcoming"
                ? "No upcoming events yet"
                : "No past events yet"}
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              {activeTab === "upcoming"
                ? "Create your first event to customize a landing page, configure tickets, and collect registrations."
                : "Completed events whose date has passed will appear here."}
            </p>
            {activeTab === "upcoming" && (
              <Link
                href="/dashboard/events/new"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <CalendarPlus aria-hidden="true" className="h-4 w-4" />
                Create your first event
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {displayedEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="recent-reg-heading" className="space-y-4">
        <h2
          id="recent-reg-heading"
          className="text-xl font-semibold text-slate-900"
        >
          Recent Registrations
        </h2>

        {!loading && (data?.recent_registrations.length ?? 0) === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              No registrations yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Recent participant sign-ups across your events will appear here.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="recent-reg-caption"
            className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption id="recent-reg-caption" className="sr-only">
                Recent participant registrations across organization events
              </caption>
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3.5">
                    Participant
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Event
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Ticket Tier
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Registration ID
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Registered At
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recent_registrations ?? []).map((reg) => (
                  <tr key={reg.id} className="hover:bg-slate-50/70">
                    <th scope="row" className="px-4 py-3.5 font-medium text-slate-900">
                      <div>{reg.participant_name}</div>
                      <div className="text-xs font-normal text-slate-500">
                        {reg.participant_email}
                      </div>
                    </th>
                    <td className="px-4 py-3.5 text-slate-700">
                      <Link
                        href={`/dashboard/events/${reg.event_id}`}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        {reg.event_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {reg.ticket_category_name}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                      {reg.registration_code}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {new Date(reg.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
