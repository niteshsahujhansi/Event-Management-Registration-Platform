"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Database, RefreshCw, Server, XCircle } from "lucide-react";
import { fetchHealth, type HealthResponse } from "@/lib/api";

type CheckState =
  | { status: "loading" }
  | { status: "ready"; data: HealthResponse }
  | { status: "error"; message: string };

export function HealthStatusCard() {
  const [state, setState] = useState<CheckState>({ status: "loading" });

  const runCheck = useCallback(async () => {
    try {
      const data = await fetchHealth();
      setState({ status: "ready", data });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to reach FastAPI backend on localhost:8000";
      setState({ status: "error", message });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchHealth()
      .then((data) => {
        if (!cancelled) setState({ status: "ready", data });
      })
      .catch((err) => {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : "Unable to reach FastAPI backend on localhost:8000";
          setState({ status: "error", message });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRecheck = () => {
    setState({ status: "loading" });
    void runCheck();
  };

  return (
    <section
      aria-labelledby="system-health-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2
            id="system-health-heading"
            className="text-lg font-semibold text-slate-900"
          >
            System Connectivity Status
          </h2>
          <p className="text-sm text-slate-600">
            Verifies Next.js frontend to FastAPI backend and SQLAlchemy database.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRecheck}
          disabled={state.status === "loading"}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            aria-hidden="true"
            className={`h-4 w-4 ${state.status === "loading" ? "animate-spin" : ""}`}
          />
          Recheck Connection
        </button>
      </div>

      <div aria-live="polite" className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-3">
            <Server aria-hidden="true" className="h-5 w-5 text-indigo-600" />
            <div>
              <p className="text-sm font-medium text-slate-900">FastAPI Backend</p>
              <p className="text-xs text-slate-600">GET /api/health</p>
            </div>
          </div>

          {state.status === "loading" && (
            <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-medium text-slate-700">
              Checking...
            </span>
          )}
          {state.status === "ready" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
              {state.data.status === "ok" ? "Online" : "Degraded"}
            </span>
          )}
          {state.status === "error" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
              <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
              Offline
            </span>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-3">
            <Database aria-hidden="true" className="h-5 w-5 text-indigo-600" />
            <div>
              <p className="text-sm font-medium text-slate-900">SQLAlchemy DB</p>
              <p className="text-xs text-slate-600">Alembic Schema v1</p>
            </div>
          </div>

          {state.status === "loading" && (
            <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-medium text-slate-700">
              Checking...
            </span>
          )}
          {state.status === "ready" && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                state.data.database === "connected"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {state.data.database === "connected" ? (
                <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              {state.data.database === "connected" ? "Connected" : "Disconnected"}
            </span>
          )}
          {state.status === "error" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
              <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
              Unreachable
            </span>
          )}
        </div>
      </div>

      {state.status === "error" && (
        <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          {state.message}. Make sure FastAPI is running on port 8000.
        </p>
      )}
    </section>
  );
}
