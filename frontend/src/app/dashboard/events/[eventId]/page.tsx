"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  Layout,
  Settings,
  Ticket,
  Users,
} from "lucide-react";
import { EventForm } from "@/components/event-form";
import { FormBuilder } from "@/components/forms/form-builder";
import { LandingBuilderStudio } from "@/components/landing/landing-builder-studio";
import { TicketsPublishPanel } from "@/components/tickets/tickets-publish-panel";
import { ApiError } from "@/lib/api";
import { fetchEventDetail, type EventDetail } from "@/lib/events";

type StudioTab = "details" | "overview" | "landing" | "form" | "tickets";

const STUDIO_TABS: {
  id: StudioTab;
  label: string;
  icon: typeof Settings;
  chunkNote?: string;
}[] = [
  { id: "overview", label: "Overview & Participants", icon: Users, chunkNote: "Chunk 09" },
  { id: "details", label: "Event Details", icon: Settings },
  { id: "landing", label: "Landing Page", icon: Layout, chunkNote: "Chunks 04–05" },
  { id: "form", label: "Registration Form", icon: FileText, chunkNote: "Chunk 06" },
  { id: "tickets", label: "Tickets & Publish", icon: Ticket, chunkNote: "Chunk 07" },
];

export default function EventStudioPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>("details");

  useEffect(() => {
    let cancelled = false;
    fetchEventDetail(eventId)
      .then((res) => {
        if (!cancelled) {
          setEvent(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Could not load event details."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-56 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Event not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          {error || "This event does not exist or belongs to another organization."}
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Dashboard
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {event.name}
            </h1>
            <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-800">
              {event.status}
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Calendar aria-hidden="true" className="h-4 w-4 text-slate-400" />
              {event.event_date} ({event.start_time}–{event.end_time})
            </span>
            <span>·</span>
            <span className="font-mono text-xs text-slate-700">
              /event/{event.slug}
            </span>
          </p>
        </div>

        {(event.status === "PUBLISHED" || event.status === "CLOSED") && (
          <Link
            href={`/event/${event.slug}`}
            target="_blank"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            View Public Page
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </Link>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Event management sections"
        className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2"
      >
        {STUDIO_TABS.map(({ id, label, icon: Icon }) => {
          const selected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(id)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                selected
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>

      {activeTab === "details" ? (
        <EventForm
          mode="edit"
          initialEvent={event}
          onUpdated={(updated) => setEvent(updated)}
        />
      ) : activeTab === "landing" ? (
        <LandingBuilderStudio eventId={event.id} />
      ) : activeTab === "form" ? (
        <FormBuilder eventId={event.id} />
      ) : activeTab === "tickets" ? (
        <TicketsPublishPanel
          eventId={event.id}
          onEventUpdated={(updated) => setEvent(updated)}
        />
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            {STUDIO_TABS.find((t) => t.id === activeTab)?.label}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            This module is scheduled for{" "}
            <span className="font-semibold text-indigo-600">
              {STUDIO_TABS.find((t) => t.id === activeTab)?.chunkNote}
            </span>
            . Default starter configuration has already been initialized in the
            database for this event.
          </p>
        </section>
      )}
    </div>
  );
}
