"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, Mail, Phone, Ticket, X } from "lucide-react";
import { resolveMediaUrl } from "@/lib/auth";
import type { ParticipantListItem } from "@/lib/management";

export function ParticipantDetailDialog({
  participant,
  onClose,
}: {
  participant: ParticipantListItem | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (participant && !dialog.open) {
      dialog.showModal();
    } else if (!participant && dialog.open) {
      dialog.close();
    }
  }, [participant]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="participant-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
    >
      {participant && (
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <span className="font-mono text-xs font-semibold text-indigo-600">
                {participant.registration_code}
              </span>
              <h2
                id="participant-dialog-title"
                className="mt-0.5 text-xl font-bold text-slate-900"
              >
                {participant.participant_name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close participant details"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex items-center gap-2 text-slate-700">
              <Ticket aria-hidden="true" className="h-4 w-4 text-indigo-600" />
              <span className="font-semibold">
                {participant.ticket_category_name}
              </span>
              <span className="ml-auto text-xs text-slate-500">
                {new Date(participant.created_at).toLocaleString()}
              </span>
            </div>
            {participant.participant_email && (
              <div className="flex items-center gap-2 text-slate-700">
                <Mail aria-hidden="true" className="h-4 w-4 text-slate-400" />
                <span>{participant.participant_email}</span>
              </div>
            )}
            {participant.participant_phone && (
              <div className="flex items-center gap-2 text-slate-700">
                <Phone aria-hidden="true" className="h-4 w-4 text-slate-400" />
                <span>{participant.participant_phone}</span>
              </div>
            )}
          </div>

          <div className="mt-5 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Submitted Registration Fields
            </h3>
            <dl className="max-h-72 space-y-2.5 overflow-y-auto pr-1 text-sm">
              {participant.answers.map((ans) => {
                const displayVal = Array.isArray(ans.value)
                  ? ans.value.join(", ")
                  : String(ans.value ?? "");
                const fileUrl =
                  ans.field_type === "file" && displayVal
                    ? resolveMediaUrl(displayVal)
                    : null;

                return (
                  <div
                    key={ans.field_id}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <dt className="text-xs font-medium text-slate-500">
                      {ans.label}
                    </dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {fileUrl ? (
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 underline"
                        >
                          View Uploaded Attachment
                          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        displayVal || "—"
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>

          <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-10 items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
