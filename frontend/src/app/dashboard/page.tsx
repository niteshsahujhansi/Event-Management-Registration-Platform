"use client";

import { Building2, Mail, Phone, ShieldCheck } from "lucide-react";
import { useOrgAuth } from "@/components/auth-guard";
import { resolveMediaUrl } from "@/lib/auth";

export default function DashboardPage() {
  const { organization } = useOrgAuth();
  const logoSrc = resolveMediaUrl(organization.logo_url);

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-4">
          {logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoSrc}
              alt={`${organization.name} logo`}
              width={64}
              height={64}
              className="h-16 w-16 rounded-2xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Building2 aria-hidden="true" className="h-8 w-8" />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome, {organization.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {organization.description ||
                "Your organization workspace is authenticated and isolated."}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
          Authenticated Session
        </span>
      </section>

      <section
        aria-labelledby="org-profile-heading"
        className="grid gap-4 sm:grid-cols-2"
      >
        <h2 id="org-profile-heading" className="sr-only">
          Organization Details
        </h2>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
            <Mail aria-hidden="true" className="h-4 w-4 text-indigo-600" />
            Contact Email
          </div>
          <p className="mt-2 text-base font-semibold text-slate-900">
            {organization.email}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
            <Phone aria-hidden="true" className="h-4 w-4 text-indigo-600" />
            Contact Phone
          </div>
          <p className="mt-2 text-base font-semibold text-slate-900">
            {organization.phone}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          Events &amp; Analytics Coming in Chunk 03
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
          Your organization authentication, server-side tenant isolation, and
          image uploads are ready. Next chunk adds dashboard KPIs, upcoming/past
          events, and the event creation flow.
        </p>
      </section>
    </div>
  );
}
