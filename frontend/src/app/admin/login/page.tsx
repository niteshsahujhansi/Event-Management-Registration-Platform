"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Shield } from "lucide-react";
import { loginAdmin } from "@/lib/admin";
import { ApiError } from "@/lib/api";

export default function AdminLoginPage() {
  const router = useRouter();
  const errorRef = useRef<HTMLDivElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("Please enter admin email and password.");
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setSubmitting(true);
    try {
      await loginAdmin({ email: email.trim(), password });
      router.push("/admin");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "Invalid admin credentials."
      );
      setSubmitting(false);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
              EF
            </span>
            <span className="text-lg font-bold tracking-tight">
              EventFlow Admin
            </span>
          </Link>
          <Link
            href="/login"
            className="text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            Organization Login
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl sm:p-8">
          <div className="mb-6 space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-300">
              <Shield aria-hidden="true" className="h-3.5 w-3.5" />
              Platform Owner Console
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Admin Sign In
            </h1>
            <p className="text-sm text-slate-400">
              Sign in to moderate organizations and reported events across the
              platform.
            </p>
          </div>

          {errorMessage && (
            <div
              ref={errorRef}
              role="alert"
              tabIndex={-1}
              className="mb-5 rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm font-medium text-rose-200 focus:outline-none"
            >
              {errorMessage}
            </div>
          )}

          <form
            method="POST"
            onSubmit={(e) => void handleSubmit(e)}
            noValidate
            className="space-y-5"
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-email"
                className="text-sm font-medium text-slate-200"
              >
                Admin email <span aria-hidden="true">*</span>
              </label>
              <input
                id="admin-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@eventflow.dev"
                className="min-h-12 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 text-base text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-indigo-500"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-password"
                className="text-sm font-medium text-slate-200"
              >
                Password <span aria-hidden="true">*</span>
              </label>
              <div className="relative flex items-center">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-12 w-full rounded-lg border border-slate-700 bg-slate-950 pr-12 pl-3.5 text-base text-white focus-visible:outline-2 focus-visible:outline-indigo-500"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1.5 inline-flex min-h-10 min-w-10 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting && (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              )}
              {submitting ? "Signing in..." : "Sign in to Admin Console"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
