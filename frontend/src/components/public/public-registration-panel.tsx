"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Lock, Ticket } from "lucide-react";
import { DynamicRegistrationForm } from "@/components/forms/dynamic-registration-form";
import { ApiError } from "@/lib/api";
import type { FormValues } from "@/lib/form-fields";
import {
  submitPublicRegistration,
  uploadPublicAttachment,
  type PublicEventBundle,
} from "@/lib/public-events";

export function PublicRegistrationPanel({
  bundle,
}: {
  bundle: PublicEventBundle;
}) {
  const router = useRouter();
  const {
    event,
    ticket_categories,
    form_fields,
    registration_open,
    registration_message,
    total_remaining_seats,
    config,
  } = bundle;

  const firstAvailable = ticket_categories.find((c) => !c.is_sold_out)?.id ?? "";
  const [selectedTicketId, setSelectedTicketId] = useState<string>(firstAvailable);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<
    Record<string, string>
  >({});

  const primaryColor = config.theme.primaryColor || "#4f46e5";

  const handleRegister = async (answers: FormValues) => {
    if (!selectedTicketId) {
      setSubmitError("Please select an available ticket category.");
      return;
    }

    setSubmitError(null);
    setServerFieldErrors({});
    setSubmitting(true);

    try {
      const confirmation = await submitPublicRegistration(event.slug, {
        ticket_category_id: selectedTicketId,
        answers,
      });
      router.push(
        `/event/${encodeURIComponent(event.slug)}/confirmation/${encodeURIComponent(
          confirmation.registration_code
        )}`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        const detail = err.detail as
          | { detail?: string | { message?: string; field_errors?: Record<string, string> } }
          | undefined;
        const inner = detail?.detail;
        if (typeof inner === "object" && inner !== null) {
          setSubmitError(inner.message ?? err.message);
          setServerFieldErrors(inner.field_errors ?? {});
        } else {
          setSubmitError(typeof inner === "string" ? inner : err.message);
        }
      } else {
        setSubmitError("Unable to complete registration. Please try again.");
      }
      setSubmitting(false);
    }
  };

  return (
    <aside
      aria-labelledby="public-registration-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Ticket
            aria-hidden="true"
            className="h-5 w-5"
            style={{ color: primaryColor }}
          />
          <h2 id="public-registration-heading" className="text-lg font-bold">
            Event Registration
          </h2>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            registration_open
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {registration_open
            ? `${total_remaining_seats} seats left`
            : "Closed"}
        </span>
      </div>

      {!registration_open ? (
        <div className="mt-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <Lock aria-hidden="true" className="h-4 w-4 text-amber-700" />
            Registration Unavailable
          </div>
          <p>{registration_message}</p>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-slate-900">
              1. Choose Ticket Category
            </legend>
            <div className="space-y-2">
              {ticket_categories.map((cat) => {
                const isSelected = selectedTicketId === cat.id;
                return (
                  <label
                    key={cat.id}
                    className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                      cat.is_sold_out
                        ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60"
                        : isSelected
                          ? "border-indigo-600 bg-indigo-50/50"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="ticket_category_id"
                        value={cat.id}
                        disabled={cat.is_sold_out}
                        checked={isSelected}
                        onChange={() => setSelectedTicketId(cat.id)}
                        className="mt-0.5 h-4 w-4 accent-indigo-600"
                      />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {cat.name}
                        </p>
                        {cat.description && (
                          <p className="text-xs text-slate-600">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className="text-xs font-bold"
                        style={{ color: primaryColor }}
                      >
                        Free
                      </p>
                      <p className="text-[11px] font-medium text-slate-500">
                        {cat.is_sold_out
                          ? "Sold out"
                          : `${cat.remaining_seats} left`}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              {submitError}
            </div>
          )}

          {!selectedTicketId ? (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
              Please select an available ticket category above.
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                2. Participant Details
              </h3>
              <DynamicRegistrationForm
                fields={form_fields}
                mode="live"
                primaryColor={primaryColor}
                submitLabel="Complete Free Registration"
                submitting={submitting}
                serverErrors={serverFieldErrors}
                onUploadFile={(file) => uploadPublicAttachment(event.slug, file)}
                onSubmit={handleRegister}
              />
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
