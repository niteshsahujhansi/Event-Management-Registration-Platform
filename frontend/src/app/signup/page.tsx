"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ImagePlus, Loader2 } from "lucide-react";
import { signupOrg } from "@/lib/auth";
import { ApiError } from "@/lib/api";

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  logo?: string;
}

export default function SignupPage() {
  const router = useRouter();
  const errorAlertRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [description, setDescription] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};
    if (name.trim().length < 2) {
      errors.name = "Organization name must be at least 2 characters.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (phone.trim().length < 6) {
      errors.phone = "Enter a valid phone number (at least 6 digits).";
    }
    if (password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    }
    if (logoFile) {
      if (!ALLOWED_TYPES.has(logoFile.type)) {
        errors.logo = "Logo must be a PNG, JPEG, or WebP image.";
      } else if (logoFile.size > MAX_LOGO_BYTES) {
        errors.logo = "Logo image must be 5 MB or smaller.";
      }
    }
    return errors;
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (logoPreview) URL.revokeObjectURL(logoPreview);

    if (!file) {
      setLogoFile(null);
      setLogoPreview(null);
      setFieldErrors((prev) => ({ ...prev, logo: undefined }));
      return;
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      setLogoFile(null);
      setLogoPreview(null);
      setFieldErrors((prev) => ({
        ...prev,
        logo: "Logo must be a PNG, JPEG, or WebP image.",
      }));
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setLogoFile(null);
      setLogoPreview(null);
      setFieldErrors((prev) => ({
        ...prev,
        logo: "Logo image must be 5 MB or smaller.",
      }));
      return;
    }

    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setFieldErrors((prev) => ({ ...prev, logo: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setSubmitError("Please fix the highlighted fields below.");
      requestAnimationFrame(() => errorAlertRef.current?.focus());
      return;
    }

    const formData = new FormData();
    formData.append("name", name.trim());
    formData.append("email", email.trim());
    formData.append("phone", phone.trim());
    formData.append("password", password);
    if (description.trim()) {
      formData.append("description", description.trim());
    }
    if (logoFile) {
      formData.append("logo", logoFile);
    }

    setSubmitting(true);
    try {
      await signupOrg(formData);
      router.push("/dashboard");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to create organization account. Please try again.";
      setSubmitError(message);
      setSubmitting(false);
      requestAnimationFrame(() => errorAlertRef.current?.focus());
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              EF
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              EventFlow
            </span>
          </Link>
          <Link
            href="/login"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            Already have an account? Log in
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Register your organization
            </h1>
            <p className="text-sm text-slate-600">
              Create your organization workspace to launch event pages and
              manage attendee registrations.
            </p>
          </div>

          {submitError && (
            <div
              ref={errorAlertRef}
              role="alert"
              tabIndex={-1}
              className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 focus:outline-none"
            >
              {submitError}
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
                htmlFor="org-name"
                className="text-sm font-medium text-slate-900"
              >
                Organization name <span aria-hidden="true">*</span>
              </label>
              <input
                id="org-name"
                name="name"
                type="text"
                required
                autoComplete="organization"
                enterKeyHint="next"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "org-name-err" : undefined}
                placeholder="Acme Tech Community"
                className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              />
              {fieldErrors.name && (
                <p id="org-name-err" className="text-xs font-medium text-rose-700">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="org-email"
                  className="text-sm font-medium text-slate-900"
                >
                  Work email <span aria-hidden="true">*</span>
                </label>
                <input
                  id="org-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={
                    fieldErrors.email ? "org-email-err" : undefined
                  }
                  placeholder="team@acme.org"
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
                {fieldErrors.email && (
                  <p
                    id="org-email-err"
                    className="text-xs font-medium text-rose-700"
                  >
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="org-phone"
                  className="text-sm font-medium text-slate-900"
                >
                  Phone number <span aria-hidden="true">*</span>
                </label>
                <input
                  id="org-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  required
                  autoComplete="tel"
                  enterKeyHint="next"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (fieldErrors.phone) {
                      setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={
                    fieldErrors.phone ? "org-phone-err" : undefined
                  }
                  placeholder="+91 98765 43210"
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
                {fieldErrors.phone && (
                  <p
                    id="org-phone-err"
                    className="text-xs font-medium text-rose-700"
                  >
                    {fieldErrors.phone}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="org-password"
                  className="text-sm font-medium text-slate-900"
                >
                  Password <span aria-hidden="true">*</span>
                </label>
                <span id="org-password-hint" className="text-xs text-slate-500">
                  Minimum 8 characters
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  id="org-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  enterKeyHint="next"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        password: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password
                      ? "org-password-hint org-password-err"
                      : "org-password-hint"
                  }
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white pr-12 pl-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1.5 inline-flex min-h-10 min-w-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p
                  id="org-password-err"
                  className="text-xs font-medium text-rose-700"
                >
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="org-logo"
                className="text-sm font-medium text-slate-900"
              >
                Organization logo (optional)
              </label>
              <span id="org-logo-hint" className="text-xs text-slate-500">
                PNG, JPEG, or WebP up to 5 MB.
              </span>
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoPreview}
                      alt="Selected organization logo preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlus
                      aria-hidden="true"
                      className="h-6 w-6 text-slate-400"
                    />
                  )}
                </div>
                <input
                  id="org-logo"
                  name="logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoChange}
                  aria-invalid={Boolean(fieldErrors.logo)}
                  aria-describedby={
                    fieldErrors.logo
                      ? "org-logo-hint org-logo-err"
                      : "org-logo-hint"
                  }
                  className="block w-full text-sm text-slate-600 file:mr-4 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
              </div>
              {fieldErrors.logo && (
                <p id="org-logo-err" className="text-xs font-medium text-rose-700">
                  {fieldErrors.logo}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="org-description"
                className="text-sm font-medium text-slate-900"
              >
                Description (optional)
              </label>
              <textarea
                id="org-description"
                name="description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell attendees what your organization hosts..."
                className="w-full rounded-lg border border-slate-300 bg-white p-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              )}
              {submitting ? "Creating workspace..." : "Create organization"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
