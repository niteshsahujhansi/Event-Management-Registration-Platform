"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Video,
} from "lucide-react";
import { TicketQrPass } from "@/components/public/ticket-qr-pass";
import {
  fetchRegistrationConfirmation,
  type RegistrationConfirmation,
} from "@/lib/public-events";

function ConfirmationSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-12">
      <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
      <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
    </div>
  );
}

function ConfirmationContent() {
  const params = useParams<{ slug: string; registrationCode: string }>();
  const slug = params.slug;
  const registrationCode = params.registrationCode;

  const [confirmation, setConfirmation] =
    useState<RegistrationConfirmation | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchRegistrationConfirmation(slug, registrationCode)
      .then((res) => {
        if (!cancelled) {
          setConfirmation(res);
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
  }, [slug, registrationCode]);

  if (loading) return <ConfirmationSkeleton />;

  if (notFound || !confirmation) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            Confirmation not found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            We couldn&apos;t find a registration matching that ID.
          </p>
          <Link
            href={`/event/${encodeURIComponent(slug)}`}
            className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to Event Page
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2
              aria-hidden="true"
              className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600"
            />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Registration Confirmed!
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                You&apos;re all set for{" "}
                <span className="font-semibold text-slate-900">
                  {confirmation.event.name}
                </span>
                .
              </p>
            </div>
          </div>

          {confirmation.participant_email && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
              <Mail aria-hidden="true" className="h-4 w-4 shrink-0" />
              Confirmation details sent to {confirmation.participant_email}
            </div>
          )}

          <div className="mt-6">
            <TicketQrPass confirmation={confirmation} />
          </div>

          <section className="mt-6 space-y-3 border-t border-slate-100 pt-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Event Schedule &amp; Venue
            </h2>
            <dl className="grid gap-2.5 text-sm text-slate-700 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Calendar aria-hidden="true" className="h-4 w-4 text-slate-400" />
                <dd>{confirmation.event.event_date}</dd>
              </div>
              <div className="flex items-center gap-2">
                <Clock aria-hidden="true" className="h-4 w-4 text-slate-400" />
                <dd>
                  {confirmation.event.start_time}–{confirmation.event.end_time}
                </dd>
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                {confirmation.event.mode === "ONLINE" ? (
                  <Video aria-hidden="true" className="h-4 w-4 text-slate-400" />
                ) : (
                  <MapPin aria-hidden="true" className="h-4 w-4 text-slate-400" />
                )}
                <dd>
                  {confirmation.event.mode === "ONLINE" ? "Online · " : ""}
                  {confirmation.event.venue}
                </dd>
              </div>
            </dl>
          </section>

          {confirmation.answers.length > 0 && (
            <section className="mt-6 space-y-3 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Submitted Registration Details
              </h2>
              <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm sm:grid-cols-2">
                {confirmation.answers.map((ans) => (
                  <div key={ans.field_id}>
                    <dt className="text-xs font-medium text-slate-500">
                      {ans.label}
                    </dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {Array.isArray(ans.value)
                        ? ans.value.join(", ") || "—"
                        : String(ans.value || "—")}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 print:hidden">
            <Link
              href={`/event/${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Back to Event Page
            </Link>
            <span className="text-xs text-slate-500">
              Registered on{" "}
              {new Date(confirmation.created_at).toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<ConfirmationSkeleton />}>
      <ConfirmationContent />
    </Suspense>
  );
}
