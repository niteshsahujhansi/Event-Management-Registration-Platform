"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import type { EventDetail, EventStatus } from "@/lib/events";
import {
  fetchEventTickets,
  saveEventTickets,
  updateEventStatus,
  type EventStatusAction,
  type TicketCategory,
} from "@/lib/tickets";

function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const offsetMs = dt.getTimezoneOffset() * 60_000;
  return new Date(dt.getTime() - offsetMs).toISOString().slice(0, 16);
}

function fromLocalInputValue(val: string): string | null {
  if (!val.trim()) return null;
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

const STATUS_STYLES: Record<EventStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  PUBLISHED: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-amber-100 text-amber-800",
  CANCELLED: "bg-rose-100 text-rose-800",
};

interface LocalTicketCategory {
  localId: string;
  id?: string;
  name: string;
  description: string;
  quantity: number;
  registered_count: number;
}

function mapCategory(cat: TicketCategory): LocalTicketCategory {
  return {
    localId: cat.id,
    id: cat.id,
    name: cat.name,
    description: cat.description ?? "",
    quantity: cat.quantity,
    registered_count: cat.registered_count,
  };
}

export function TicketsPublishPanel({
  eventId,
  onEventUpdated,
}: {
  eventId: string;
  onEventUpdated?: (updated: EventDetail) => void;
}) {
  const [status, setStatus] = useState<EventStatus>("DRAFT");
  const [slug, setSlug] = useState("");
  const [maxRegistrations, setMaxRegistrations] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [categories, setCategories] = useState<LocalTicketCategory[]>([]);
  const [totalRegistered, setTotalRegistered] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusBusy, setStatusBusy] = useState<EventStatusAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchEventTickets(eventId)
      .then((bundle) => {
        if (!cancelled) {
          setStatus(bundle.status);
          setSlug(bundle.slug);
          setMaxRegistrations(
            bundle.max_registrations != null ? String(bundle.max_registrations) : ""
          );
          setStartAt(toLocalInputValue(bundle.registration_start_at));
          setEndAt(toLocalInputValue(bundle.registration_end_at));
          setCategories(bundle.categories.map(mapCategory));
          setTotalRegistered(bundle.total_registered);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load ticket categories."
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
        <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const publicPath = `/event/${slug}`;
  const fullPublicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${publicPath}`
      : publicPath;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(fullPublicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy link automatically. Please copy it manually.");
    }
  };

  const addCategory = () => {
    setSuccessMsg(null);
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `cat-${Math.random().toString(36).slice(2, 10)}`;
    setCategories((prev) => [
      ...prev,
      {
        localId: id,
        name: prev.length === 0 ? "General" : `Pass Tier ${prev.length + 1}`,
        description: "",
        quantity: 50,
        registered_count: 0,
      },
    ]);
  };

  const moveCategory = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= categories.length) return;
    setCategories((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleSaveTickets = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (categories.length === 0) {
      setError("Add at least one ticket category.");
      return;
    }

    for (const cat of categories) {
      if (!cat.name.trim()) {
        setError("Every ticket category must have a name.");
        return;
      }
      if (!Number.isFinite(cat.quantity) || cat.quantity < 1) {
        setError(`Quantity for "${cat.name}" must be at least 1.`);
        return;
      }
    }

    const parsedMax = maxRegistrations.trim()
      ? Number(maxRegistrations.trim())
      : null;
    if (parsedMax !== null && (!Number.isInteger(parsedMax) || parsedMax < 1)) {
      setError("Maximum registration limit must be a positive whole number.");
      return;
    }

    setSaving(true);
    try {
      const updated = await saveEventTickets(eventId, {
        max_registrations: parsedMax,
        registration_start_at: fromLocalInputValue(startAt),
        registration_end_at: fromLocalInputValue(endAt),
        categories: categories.map((cat) => ({
          id: cat.id,
          name: cat.name.trim(),
          description: cat.description.trim() || null,
          quantity: cat.quantity,
        })),
      });
      setStatus(updated.status);
      setCategories(updated.categories.map(mapCategory));
      setTotalRegistered(updated.total_registered);
      setSuccessMsg("Ticket categories and registration settings saved.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to save ticket categories."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusAction = async (action: EventStatusAction) => {
    if (
      action === "cancel" &&
      !window.confirm(
        "Cancel this event? Its public page will become unavailable."
      )
    ) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setStatusBusy(action);
    try {
      const updatedEvent = await updateEventStatus(eventId, action);
      setStatus(updatedEvent.status);
      onEventUpdated?.(updatedEvent);
      setSuccessMsg(`Event status updated to ${updatedEvent.status}.`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to update event publishing status."
      );
    } finally {
      setStatusBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900">
                Publishing &amp; Public Link
              </h2>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                  STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700"
                }`}
              >
                {status}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              Publish your event to make the landing page and registration form
              accessible to everyone without signing in.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(status === "DRAFT" || status === "CLOSED" || status === "CANCELLED") && (
              <button
                type="button"
                disabled={statusBusy !== null}
                onClick={() => void handleStatusAction("publish")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {statusBusy === "publish" ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                ) : (
                  <Globe aria-hidden="true" className="h-4 w-4" />
                )}
                {status === "CLOSED" ? "Reopen Registrations" : "Publish Event"}
              </button>
            )}

            {status === "PUBLISHED" && (
              <>
                <button
                  type="button"
                  disabled={statusBusy !== null}
                  onClick={() => void handleStatusAction("close")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  <Lock aria-hidden="true" className="h-4 w-4" />
                  Close Registrations
                </button>
                <button
                  type="button"
                  disabled={statusBusy !== null}
                  onClick={() => void handleStatusAction("unpublish")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                >
                  Unpublish (Draft)
                </button>
              </>
            )}

            {status === "CLOSED" && (
              <button
                type="button"
                disabled={statusBusy !== null}
                onClick={() => void handleStatusAction("unpublish")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                Move to Draft
              </button>
            )}

            {status !== "CANCELLED" && (
              <button
                type="button"
                disabled={statusBusy !== null}
                onClick={() => void handleStatusAction("cancel")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60"
              >
                <XCircle aria-hidden="true" className="h-4 w-4" />
                Cancel Event
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <code className="min-w-0 flex-1 truncate text-sm text-slate-800">
            {fullPublicUrl}
          </code>
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                Copy Link
              </>
            )}
          </button>

          {(status === "PUBLISHED" || status === "CLOSED") && (
            <Link
              href={publicPath}
              target="_blank"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Open Public Page
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </section>

      <form
        method="POST"
        onSubmit={(e) => void handleSaveTickets(e)}
        className="space-y-6"
      >
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900">
            Registration Window &amp; Overall Capacity
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Registrations stop automatically once seats fill up or the closing
            date passes.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="max-reg-input"
                className="block text-sm font-medium text-slate-900"
              >
                Max registrations (optional)
              </label>
              <input
                id="max-reg-input"
                type="number"
                min={Math.max(1, totalRegistered)}
                value={maxRegistrations}
                onChange={(e) => setMaxRegistrations(e.target.value)}
                placeholder="Sum of all categories"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-start-input"
                className="block text-sm font-medium text-slate-900"
              >
                Registration opens (optional)
              </label>
              <input
                id="reg-start-input"
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-end-input"
                className="block text-sm font-medium text-slate-900"
              >
                Registration closes (optional)
              </label>
              <input
                id="reg-end-input"
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Free Ticket Categories
              </h2>
              <p className="text-sm text-slate-600">
                Create passes like General, Student Pass, or VIP to control who
                registers and seat limits.
              </p>
            </div>
            <button
              type="button"
              onClick={addCategory}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Add Ticket Category
            </button>
          </div>

          <ul className="mt-5 space-y-3">
            {categories.map((cat, idx) => (
              <li
                key={cat.localId}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                  <span className="text-xs font-semibold text-slate-500 uppercase">
                    Tier {idx + 1} · {cat.registered_count} / {cat.quantity}{" "}
                    registered
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveCategory(idx, -1)}
                      aria-label={`Move ${cat.name} up`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                    >
                      <ArrowUp aria-hidden="true" className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === categories.length - 1}
                      onClick={() => moveCategory(idx, 1)}
                      aria-label={`Move ${cat.name} down`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                    >
                      <ArrowDown aria-hidden="true" className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={
                        categories.length <= 1 || cat.registered_count > 0
                      }
                      onClick={() =>
                        setCategories((prev) =>
                          prev.filter((c) => c.localId !== cat.localId)
                        )
                      }
                      title={
                        cat.registered_count > 0
                          ? "Cannot delete a tier with existing registrations"
                          : "Remove ticket category"
                      }
                      aria-label={`Remove ${cat.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-12">
                  <div className="space-y-1 sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-700">
                      Category Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={cat.name}
                      onChange={(e) =>
                        setCategories((prev) =>
                          prev.map((c) =>
                            c.localId === cat.localId
                              ? { ...c, name: e.target.value }
                              : c
                          )
                        )
                      }
                      placeholder="e.g. Student Pass"
                      className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-5">
                    <label className="block text-xs font-medium text-slate-700">
                      Description (optional)
                    </label>
                    <input
                      type="text"
                      value={cat.description}
                      onChange={(e) =>
                        setCategories((prev) =>
                          prev.map((c) =>
                            c.localId === cat.localId
                              ? { ...c, description: e.target.value }
                              : c
                          )
                        )
                      }
                      placeholder="Who is this pass for?"
                      className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700">
                      Seats Quantity *
                    </label>
                    <input
                      type="number"
                      required
                      min={Math.max(1, cat.registered_count)}
                      value={cat.quantity}
                      onChange={(e) =>
                        setCategories((prev) =>
                          prev.map((c) =>
                            c.localId === cat.localId
                              ? {
                                  ...c,
                                  quantity: Math.max(
                                    1,
                                    Number(e.target.value) || 1
                                  ),
                                }
                              : c
                          )
                        )
                      }
                      className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Save aria-hidden="true" className="h-4 w-4" />
              )}
              {saving ? "Saving..." : "Save Tickets & Window"}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
