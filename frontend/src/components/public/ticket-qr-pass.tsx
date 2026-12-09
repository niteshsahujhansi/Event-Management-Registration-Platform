"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer } from "lucide-react";
import type { RegistrationConfirmation } from "@/lib/public-events";

export function TicketQrPass({
  confirmation,
}: {
  confirmation: RegistrationConfirmation;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    const payload = JSON.stringify({
      registration_code: confirmation.registration_code,
      event: confirmation.event.slug,
      ticket: confirmation.ticket_category_name,
      participant: confirmation.participant_name,
    });

    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [confirmation]);

  const handleDownloadTicket = () => {
    if (!qrDataUrl) return;
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#4f46e5";
    ctx.fillRect(0, 0, canvas.width, 84);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(confirmation.event.name.slice(0, 40), 32, 50);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(confirmation.participant_name, 32, 140);

    ctx.fillStyle = "#475569";
    ctx.font = "16px sans-serif";
    ctx.fillText(`Ticket: ${confirmation.ticket_category_name} (Free)`, 32, 178);
    ctx.fillText(
      `Date: ${confirmation.event.event_date} · ${confirmation.event.start_time}–${confirmation.event.end_time}`,
      32,
      210
    );
    ctx.fillText(`Venue: ${confirmation.event.venue.slice(0, 38)}`, 32, 242);

    ctx.fillStyle = "#4f46e5";
    ctx.font = "bold 22px monospace";
    ctx.fillText(confirmation.registration_code, 32, 310);

    ctx.fillStyle = "#64748b";
    ctx.font = "13px sans-serif";
    ctx.fillText("Present this QR pass at event check-in", 32, 350);

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 460, 125, 220, 220);
      const link = document.createElement("a");
      link.download = `${confirmation.registration_code}-ticket.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    qrImg.src = qrDataUrl;
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
      <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
        <div className="space-y-2 text-center sm:text-left">
          <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase">
            Digital Event Pass
          </p>
          <p className="font-mono text-xl font-bold text-slate-900">
            {confirmation.registration_code}
          </p>
          <p className="text-sm font-medium text-slate-700">
            {confirmation.participant_name} ·{" "}
            <span className="text-indigo-700">
              {confirmation.ticket_category_name}
            </span>
          </p>
          <p className="text-xs text-slate-500">
            {confirmation.event.event_date} · {confirmation.event.start_time}–
            {confirmation.event.end_time}
          </p>

          <div className="flex flex-wrap justify-center gap-2 pt-3 sm:justify-start print:hidden">
            <button
              type="button"
              onClick={handleDownloadTicket}
              disabled={!qrDataUrl}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Download aria-hidden="true" className="h-4 w-4" />
              Download Ticket (PNG)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Printer aria-hidden="true" className="h-4 w-4" />
              Print Pass
            </button>
          </div>
        </div>

        <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`QR code for registration ${confirmation.registration_code}`}
              width={150}
              height={150}
              className="h-[150px] w-[150px]"
            />
          ) : (
            <div className="h-[150px] w-[150px] animate-pulse rounded-lg bg-slate-100" />
          )}
        </div>
      </div>
    </div>
  );
}
