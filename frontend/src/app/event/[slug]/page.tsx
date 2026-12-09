"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarX2 } from "lucide-react";
import { EventLandingRenderer } from "@/components/landing/event-landing-renderer";
import { PublicRegistrationPanel } from "@/components/public/public-registration-panel";
import { resolveMediaUrl } from "@/lib/auth";
import {
  fetchPublicEvent,
  type PublicEventBundle,
} from "@/lib/public-events";

function PublicEventSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 px-6 py-12">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-2xl bg-slate-200 lg:col-span-2" />
          <div className="h-80 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      </div>
    </div>
  );
}

function PublicEventContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [bundle, setBundle] = useState<PublicEventBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchPublicEvent(slug)
      .then((data) => {
        if (!cancelled) {
          setBundle(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotFound(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return <PublicEventSkeleton />;
  }

  if (notFound || !bundle) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <CalendarX2 aria-hidden="true" className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Event not available
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This event link may be unpublished, cancelled, or incorrect.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Go to EventFlow Home
          </Link>
        </div>
      </main>
    );
  }

  const orgLogo = resolveMediaUrl(bundle.organization.logo_url);

  return (
    <div className="flex min-h-screen flex-col">
      <nav
        aria-label="Event Host"
        className="border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {orgLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={orgLogo}
                alt={`${bundle.organization.name} logo`}
                className="h-7 w-7 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                {bundle.organization.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className="text-sm font-semibold text-slate-800">
              Hosted by {bundle.organization.name}
            </span>
          </div>

          <Link
            href="/"
            className="text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            Powered by EventFlow
          </Link>
        </div>
      </nav>

      <main className="flex-1">
        <EventLandingRenderer
          event={bundle.event}
          config={bundle.config}
          mode="live"
          registrationSlot={<PublicRegistrationPanel bundle={bundle} />}
        />
      </main>
    </div>
  );
}

export default function PublicEventPage() {
  return (
    <Suspense fallback={<PublicEventSkeleton />}>
      <PublicEventContent />
    </Suspense>
  );
}
