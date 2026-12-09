"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import { EventLandingRenderer } from "@/components/landing/event-landing-renderer";
import { ApiError } from "@/lib/api";
import {
  fetchLandingPageBundle,
  type LandingPageBundle,
} from "@/lib/landing-page";

export default function EventPreviewPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;

  const [bundle, setBundle] = useState<LandingPageBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchLandingPageBundle(eventId)
      .then((res) => {
        if (!cancelled) {
          setBundle(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Unable to load landing page preview."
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
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">
          Preview unavailable
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {error || "This event could not be loaded."}
        </p>
        <Link
          href={`/dashboard/events/${eventId}`}
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to Event Studio
        </Link>
      </div>
    );
  }

  return (
    <div className="-mx-4 -my-8 sm:-mx-6">
      <div className="sticky top-[61px] z-10 flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950 sm:px-6">
        <span className="inline-flex items-center gap-2">
          <Eye aria-hidden="true" className="h-4 w-4 text-amber-700" />
          Preview Mode — Showing saved landing page before publishing
        </span>
        <Link
          href={`/dashboard/events/${eventId}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-950"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to Studio
        </Link>
      </div>

      <EventLandingRenderer
        event={bundle.event}
        config={bundle.config}
        mode="preview"
      />
    </div>
  );
}
