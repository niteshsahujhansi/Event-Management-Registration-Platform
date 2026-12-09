import Link from "next/link";
import { Calendar, ExternalLink, Layers, ShieldCheck, Ticket } from "lucide-react";
import { HealthStatusCard } from "@/components/health-status-card";

const CORE_CAPABILITIES = [
  {
    title: "No-Code Landing Page Builder",
    description:
      "Design customizable event pages with 2 templates, 7 section types, drag-and-drop ordering, and live preview.",
    icon: Layers,
  },
  {
    title: "Dynamic Registration Forms",
    description:
      "Configure custom participant fields, options, and client/server validation rules per event.",
    icon: Calendar,
  },
  {
    title: "Ticket Tiers & QR Passes",
    description:
      "Manage free ticket categories, seat caps, registration windows, and downloadable QR passes.",
    icon: Ticket,
  },
  {
    title: "Multi-Tenant Security",
    description:
      "Server-enforced organization isolation across events, analytics, and formula-safe CSV exports.",
    icon: ShieldCheck,
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              EF
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              EventFlow
            </span>
          </div>

          <nav aria-label="Primary" className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex min-h-10 items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 py-12">
        <section className="space-y-5">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Event Management &amp; Registration Platform
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-600">
            End-to-end platform powered by Next.js, FastAPI, and SQLAlchemy for
            organizations to create events, build custom landing pages, collect
            registrations, and manage attendees from one dashboard.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Register Organization
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Open Dashboard
            </Link>
            <Link
              href="/event/techfest-2027"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-5 py-2.5 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
            >
              View Demo Event
              <ExternalLink aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <HealthStatusCard />

        <section aria-labelledby="capabilities-heading" className="space-y-4">
          <h2
            id="capabilities-heading"
            className="text-xl font-semibold text-slate-900"
          >
            Platform Highlights
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {CORE_CAPABILITIES.map(({ title, description, icon: Icon }) => (
              <li
                key={title}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="mb-3 inline-flex rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  {title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {description}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-slate-500">
          <span>EventFlow — Next.js + FastAPI + SQLAlchemy</span>
          <Link href="/admin/login" className="font-medium hover:text-slate-800">
            Platform Admin Portal
          </Link>
        </div>
      </footer>
    </div>
  );
}
