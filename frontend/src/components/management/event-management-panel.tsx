"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Download,
  Eye,
  Globe,
  Loader2,
  Lock,
  Search,
  Ticket,
  Trash2,
  Users,
} from "lucide-react";
import { ParticipantDetailDialog } from "@/components/management/participant-detail-dialog";
import { RegistrationsChart } from "@/components/management/registrations-chart";
import { ApiError } from "@/lib/api";
import type { EventDetail } from "@/lib/events";
import {
  deleteEventById,
  downloadParticipantsCsv,
  fetchEventAnalytics,
  fetchEventRegistrations,
  type EventAnalytics,
  type ParticipantListItem,
  type ParticipantListResponse,
} from "@/lib/management";
import { updateEventStatus, type EventStatusAction } from "@/lib/tickets";

export function EventManagementPanel({
  event,
  onEventUpdated,
}: {
  event: EventDetail;
  onEventUpdated: (updated: EventDetail) => void;
}) {
  const router = useRouter();
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  const [analytics, setAnalytics] = useState<EventAnalytics | null>(null);
  const [participants, setParticipants] =
    useState<ParticipantListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [ticketCategoryId, setTicketCategoryId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [selectedParticipant, setSelectedParticipant] =
    useState<ParticipantListItem | null>(null);
  const [exporting, setExporting] = useState(false);
  const [statusBusy, setStatusBusy] = useState<EventStatusAction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadRegistrations = useCallback(
    async (
      targetPage: number,
      filters: {
        search: string;
        ticketCategoryId: string;
        dateFrom: string;
        dateTo: string;
      }
    ) => {
      setListLoading(true);
      try {
        const res = await fetchEventRegistrations(event.id, {
          search: filters.search,
          ticket_category_id: filters.ticketCategoryId || undefined,
          date_from: filters.dateFrom || undefined,
          date_to: filters.dateTo || undefined,
          page: targetPage,
          page_size: 25,
        });
        setParticipants(res);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load participants."
        );
      } finally {
        setListLoading(false);
      }
    },
    [event.id]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchEventAnalytics(event.id),
      fetchEventRegistrations(event.id, { page: 1, page_size: 25 }),
    ])
      .then(([analyticsData, regData]) => {
        if (!cancelled) {
          setAnalytics(analyticsData);
          setParticipants(regData);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load event analytics."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [event.id]);

  const handleFilterSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(1);
    void loadRegistrations(1, {
      search,
      ticketCategoryId,
      dateFrom,
      dateTo,
    });
  };

  const handleResetFilters = () => {
    setSearch("");
    setTicketCategoryId("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
    void loadRegistrations(1, {
      search: "",
      ticketCategoryId: "",
      dateFrom: "",
      dateTo: "",
    });
  };

  const handleExportCsv = async () => {
    setError(null);
    setExporting(true);
    try {
      await downloadParticipantsCsv(event.id, event.slug, {
        search,
        ticket_category_id: ticketCategoryId || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to export CSV file."
      );
    } finally {
      setExporting(false);
    }
  };

  const handleStatusAction = async (action: EventStatusAction) => {
    setError(null);
    setStatusBusy(action);
    try {
      const updated = await updateEventStatus(event.id, action);
      onEventUpdated(updated);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to update event status."
      );
    } finally {
      setStatusBusy(null);
    }
  };

  const handleConfirmDelete = async () => {
    setError(null);
    setDeleting(true);
    try {
      await deleteEventById(event.id);
      deleteDialogRef.current?.close();
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to delete event."
      );
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const totalPages = participants
    ? Math.max(1, Math.ceil(participants.total / participants.page_size))
    : 1;

  return (
    <div className="space-y-8">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      <section aria-labelledby="event-stats-heading" className="grid gap-4 sm:grid-cols-3">
        <h2 id="event-stats-heading" className="sr-only">
          Event Registration Statistics
        </h2>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Total Registrations</span>
            <Users aria-hidden="true" className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {analytics?.total_registrations ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Seats Remaining</span>
            <Ticket aria-hidden="true" className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {analytics?.seats_remaining ?? 0}
            <span className="ml-1.5 text-sm font-normal text-slate-500">
              / {analytics?.total_capacity ?? 0}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between text-sm font-medium text-slate-500">
            <span>Ticket Categories</span>
            <Ticket aria-hidden="true" className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {analytics?.category_breakdown.length ?? 0}
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">
            Registrations by Ticket Tier
          </h2>
          <ul className="mt-4 space-y-4">
            {(analytics?.category_breakdown ?? []).map((cat) => {
              const pct =
                cat.quantity > 0
                  ? Math.min(100, Math.round((cat.registered_count / cat.quantity) * 100))
                  : 0;
              return (
                <li key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-900">
                      {cat.name}
                    </span>
                    <span className="text-xs text-slate-600">
                      {cat.registered_count} / {cat.quantity} ({cat.remaining_seats}{" "}
                      left)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Registrations Over Time
          </h2>
          <RegistrationsChart data={analytics?.registrations_over_time ?? []} />
        </section>
      </div>

      <section
        aria-labelledby="participant-mgmt-heading"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="participant-mgmt-heading"
              className="text-lg font-bold text-slate-900"
            >
              Participants ({participants?.total ?? 0})
            </h2>
            <p className="text-xs text-slate-600">
              Search attendees, filter by ticket tier or registration date, and
              export to CSV.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleExportCsv()}
            disabled={exporting || (participants?.total ?? 0) === 0}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Download aria-hidden="true" className="h-4 w-4" />
            )}
            Export CSV
          </button>
        </div>

        <search>
          <form
            onSubmit={handleFilterSubmit}
            className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-12"
          >
            <div className="sm:col-span-4">
              <label htmlFor="p-search" className="sr-only">
                Search by name, email, phone, or ID
              </label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400"
                />
                <input
                  id="p-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, email, phone, or ID..."
                  className="min-h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="p-ticket-filter" className="sr-only">
                Filter by ticket category
              </label>
              <select
                id="p-ticket-filter"
                value={ticketCategoryId}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setTicketCategoryId(nextCat);
                  setPage(1);
                  void loadRegistrations(1, {
                    search,
                    ticketCategoryId: nextCat,
                    dateFrom,
                    dateTo,
                  });
                }}
                className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">All ticket categories</option>
                {(analytics?.category_breakdown ?? []).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="p-date-from" className="sr-only">
                Registered from date
              </label>
              <input
                id="p-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Registered from date"
                className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="p-date-to" className="sr-only">
                Registered to date
              </label>
              <input
                id="p-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Registered to date"
                className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
              />
            </div>

            <div className="flex gap-1.5 sm:col-span-1">
              <button
                type="submit"
                className="min-h-10 flex-1 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Filter
              </button>
            </div>
          </form>
        </search>

        {(search || ticketCategoryId || dateFrom || dateTo) && (
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Showing filtered results</span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-indigo-600 hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}

        {listLoading ? (
          <div className="h-44 animate-pulse rounded-xl bg-slate-100" />
        ) : !participants || participants.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              No matching participants found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Publish your event and share the public link, or adjust your
              filters above.
            </p>
          </div>
        ) : (
          <>
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="participants-table-caption"
              className="overflow-x-auto rounded-xl border border-slate-200"
            >
              <table className="w-full border-collapse text-left text-sm">
                <caption id="participants-table-caption" className="sr-only">
                  Registered participants for {event.name}
                </caption>
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Registration ID
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Participant
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Phone
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Ticket Tier
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Registered
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {participants.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-700">
                        {item.registration_code}
                      </td>
                      <th
                        scope="row"
                        className="px-4 py-3 font-medium text-slate-900"
                      >
                        <div>{item.participant_name}</div>
                        <div className="text-xs font-normal text-slate-500">
                          {item.participant_email || "—"}
                        </div>
                      </th>
                      <td className="px-4 py-3 text-slate-700">
                        {item.participant_phone || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                          {item.ticket_category_name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {new Date(item.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedParticipant(item)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => {
                      const prev = page - 1;
                      setPage(prev);
                      void loadRegistrations(prev, {
                        search,
                        ticketCategoryId,
                        dateFrom,
                        dateTo,
                      });
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => {
                      const next = page + 1;
                      setPage(next);
                      void loadRegistrations(next, {
                        search,
                        ticketCategoryId,
                        dateFrom,
                        dateTo,
                      });
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">Quick Event Actions</h2>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {event.status !== "PUBLISHED" && (
              <button
                type="button"
                disabled={statusBusy !== null}
                onClick={() => void handleStatusAction("publish")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Globe aria-hidden="true" className="h-4 w-4" />
                {event.status === "CLOSED" ? "Reopen Registrations" : "Publish"}
              </button>
            )}
            {event.status === "PUBLISHED" && (
              <>
                <button
                  type="button"
                  disabled={statusBusy !== null}
                  onClick={() => void handleStatusAction("close")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                >
                  <Lock aria-hidden="true" className="h-4 w-4" />
                  Close Registrations
                </button>
                <button
                  type="button"
                  disabled={statusBusy !== null}
                  onClick={() => void handleStatusAction("unpublish")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  Unpublish
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => deleteDialogRef.current?.showModal()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            Delete Event
          </button>
        </div>
      </section>

      <ParticipantDetailDialog
        participant={selectedParticipant}
        onClose={() => setSelectedParticipant(null)}
      />

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-event-title"
        onClick={(e) => {
          if (e.target === deleteDialogRef.current && !deleting) {
            deleteDialogRef.current?.close();
          }
        }}
        className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertTriangle aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 id="delete-event-title" className="text-lg font-bold">
              Delete &ldquo;{event.name}&rdquo;?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              This permanently removes the event, its landing page, registration
              form, ticket tiers, and all participant registrations.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={deleting}
            onClick={() => deleteDialogRef.current?.close()}
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleConfirmDelete()}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {deleting && (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            )}
            {deleting ? "Deleting..." : "Confirm Delete"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
