import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EventForm } from "@/components/event-form";

export default function NewEventPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Create a New Event
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Set up your event details and media. Next, you can customize its
          landing page, registration form, and ticket tiers.
        </p>
      </div>

      <EventForm mode="create" />
    </div>
  );
}
