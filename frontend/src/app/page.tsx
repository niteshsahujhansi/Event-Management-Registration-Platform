import { Calendar, Layers, ShieldCheck, Ticket } from "lucide-react";
import { HealthStatusCard } from "@/components/health-status-card";

const CORE_CAPABILITIES = [
  {
    title: "No-Code Landing Page Builder",
    description:
      "Design customizable event pages with reorderable sections, theme styling, and live preview.",
    icon: Layers,
  },
  {
    title: "Dynamic Registration Forms",
    description:
      "Configure custom participant fields, options, and validation rules per event.",
    icon: Calendar,
  },
  {
    title: "Ticket Tiers & Capacity",
    description:
      "Manage free ticket categories, seat caps, registration windows, and live availability.",
    icon: Ticket,
  },
  {
    title: "Multi-Tenant Security",
    description:
      "Server-enforced organization isolation across events, attendees, and CSV exports.",
    icon: ShieldCheck,
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              EF
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              EventFlow
            </span>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            Chunk 01: Foundation
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 py-12">
        <section className="space-y-4">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Event Management &amp; Registration Platform
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-600">
            End-to-end platform powered by Next.js, FastAPI, and SQLAlchemy for
            organizations to create events, publish custom landing pages, and
            manage attendee registrations.
          </p>
        </section>

        <HealthStatusCard />

        <section aria-labelledby="capabilities-heading" className="space-y-4">
          <h2
            id="capabilities-heading"
            className="text-xl font-semibold text-slate-900"
          >
            Platform Architecture Highlights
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
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4 text-xs text-slate-500">
          <span>EventFlow — Next.js + FastAPI + SQLAlchemy</span>
          <span>Chunk 01 Verified Baseline</span>
        </div>
      </footer>
    </div>
  );
}
