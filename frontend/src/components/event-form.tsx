"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Trash2,
} from "lucide-react";
import { useOrgAuth } from "@/components/auth-guard";
import { ApiError } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/auth";
import {
  createEvent,
  updateEvent,
  uploadImage,
  type EventDetail,
  type EventMode,
  type EventPayload,
} from "@/lib/events";

const EVENT_CATEGORIES = [
  "Conference",
  "Workshop",
  "Hackathon",
  "Meetup",
  "Webinar",
  "Cultural",
  "Sports",
  "Other",
];

function slugifyPreview(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
}

interface EventFormProps {
  mode: "create" | "edit";
  initialEvent?: EventDetail;
  onUpdated?: (updated: EventDetail) => void;
}

interface FieldErrors {
  name?: string;
  description?: string;
  event_date?: string;
  start_time?: string;
  end_time?: string;
  venue?: string;
  organizer_name?: string;
  contact_email?: string;
  slug?: string;
}

export function EventForm({ mode, initialEvent, onUpdated }: EventFormProps) {
  const router = useRouter();
  const { organization } = useOrgAuth();
  const errorAlertRef = useRef<HTMLDivElement>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState<1 | 2>(1);

  const [name, setName] = useState(initialEvent?.name ?? "");
  const [category, setCategory] = useState(
    initialEvent?.category ?? "Conference"
  );
  const [description, setDescription] = useState(
    initialEvent?.description ?? ""
  );
  const [eventDate, setEventDate] = useState(initialEvent?.event_date ?? "");
  const [startTime, setStartTime] = useState(
    initialEvent?.start_time ?? "09:00"
  );
  const [endTime, setEndTime] = useState(initialEvent?.end_time ?? "17:00");
  const [eventMode, setEventMode] = useState<EventMode>(
    initialEvent?.mode ?? "OFFLINE"
  );
  const [venue, setVenue] = useState(initialEvent?.venue ?? "");
  const [organizerName, setOrganizerName] = useState(
    initialEvent?.organizer_name ?? organization.name
  );
  const [contactEmail, setContactEmail] = useState(
    initialEvent?.contact_email ?? organization.email
  );
  const [contactPhone, setContactPhone] = useState(
    initialEvent?.contact_phone ?? organization.phone ?? ""
  );

  const [slug, setSlug] = useState(initialEvent?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(mode === "edit");
  const [bannerUrl, setBannerUrl] = useState<string | null>(
    initialEvent?.banner_url ?? null
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(
    initialEvent?.logo_url ?? null
  );
  const [galleryUrls, setGalleryUrls] = useState<string[]>(
    initialEvent?.gallery_urls ?? []
  );
  const [promoVideoUrl, setPromoVideoUrl] = useState(
    initialEvent?.promo_video_url ?? ""
  );

  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validateStep1 = (): FieldErrors => {
    const errors: FieldErrors = {};
    if (name.trim().length < 3) {
      errors.name = "Event name must be at least 3 characters.";
    }
    if (description.trim().length < 10) {
      errors.description = "Description must be at least 10 characters.";
    }
    if (!eventDate) {
      errors.event_date = "Please choose an event date.";
    }
    if (!startTime) {
      errors.start_time = "Start time is required.";
    }
    if (!endTime) {
      errors.end_time = "End time is required.";
    } else if (startTime && endTime <= startTime) {
      errors.end_time = "End time must be after start time.";
    }
    if (venue.trim().length < 2) {
      errors.venue =
        eventMode === "ONLINE"
          ? "Please enter the online platform or meeting instructions."
          : "Please enter the venue address.";
    }
    if (organizerName.trim().length < 2) {
      errors.organizer_name = "Organizer name is required.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      errors.contact_email = "Enter a valid contact email.";
    }
    return errors;
  };

  const validateStep2 = (): FieldErrors => {
    const errors: FieldErrors = {};
    const effectiveSlug = slug.trim();
    if (
      effectiveSlug &&
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(effectiveSlug.toLowerCase())
    ) {
      errors.slug =
        "Slug can only use lowercase letters, numbers, and single hyphens.";
    }
    return errors;
  };

  const handleNextStep = () => {
    setSubmitError(null);
    setSaveSuccess(null);
    const errors = validateStep1();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setSubmitError("Please fix the highlighted fields before continuing.");
      requestAnimationFrame(() => errorAlertRef.current?.focus());
      return;
    }
    if (!slugEdited && !slug) {
      setSlug(slugifyPreview(name));
    }
    setStep(2);
    requestAnimationFrame(() => stepHeadingRef.current?.focus());
  };

  const handlePrevStep = () => {
    setSubmitError(null);
    setSaveSuccess(null);
    setStep(1);
    requestAnimationFrame(() => stepHeadingRef.current?.focus());
  };

  const handleSingleImageUpload = async (
    file: File | undefined,
    folder: "events" | "logos",
    setter: (url: string) => void,
    setBusy: (busy: boolean) => void
  ) => {
    if (!file) return;
    setSubmitError(null);
    setBusy(true);
    try {
      const url = await uploadImage(file, folder);
      setter(url);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to upload image.";
      setSubmitError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleGalleryUpload = async (
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    setSubmitError(null);
    setUploadingGallery(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const url = await uploadImage(file, "events");
        uploaded.push(url);
      }
      setGalleryUrls((prev) => [...prev, ...uploaded].slice(0, 8));
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Failed to upload one or more gallery images.";
      setSubmitError(msg);
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    setSaveSuccess(null);

    const step1Errors = validateStep1();
    const step2Errors = validateStep2();
    const combined = { ...step1Errors, ...step2Errors };
    setFieldErrors(combined);
    if (Object.keys(combined).length > 0) {
      if (Object.keys(step1Errors).length > 0) {
        setStep(1);
      }
      setSubmitError("Please fix the highlighted fields.");
      requestAnimationFrame(() => errorAlertRef.current?.focus());
      return;
    }

    const payload: EventPayload = {
      name: name.trim(),
      slug: slug.trim() ? slug.trim().toLowerCase() : null,
      description: description.trim(),
      category,
      event_date: eventDate,
      start_time: startTime,
      end_time: endTime,
      mode: eventMode,
      venue: venue.trim(),
      organizer_name: organizerName.trim(),
      contact_email: contactEmail.trim(),
      contact_phone: contactPhone.trim() || null,
      banner_url: bannerUrl,
      logo_url: logoUrl,
      gallery_urls: galleryUrls,
      promo_video_url: promoVideoUrl.trim() || null,
    };

    setSubmitting(true);
    try {
      if (mode === "create") {
        const created = await createEvent(payload);
        router.push(`/dashboard/events/${created.id}`);
      } else if (initialEvent) {
        const updated = await updateEvent(initialEvent.id, payload);
        setSaveSuccess("Event details saved successfully.");
        onUpdated?.(updated);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to save event. Please try again.";
      setSubmitError(msg);
      requestAnimationFrame(() => errorAlertRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  };

  const bannerPreview = resolveMediaUrl(bannerUrl);
  const logoPreview = resolveMediaUrl(logoUrl);

  return (
    <div className="space-y-6">
      <nav aria-label="Event creation progress">
        <ol className="grid grid-cols-2 gap-3">
          <li>
            <button
              type="button"
              onClick={() => setStep(1)}
              aria-current={step === 1 ? "step" : undefined}
              className={`flex w-full items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                step === 1
                  ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  step === 1
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                1
              </span>
              <span>Basic Details &amp; Contact</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={handleNextStep}
              aria-current={step === 2 ? "step" : undefined}
              className={`flex w-full items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                step === 2
                  ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  step === 2
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                2
              </span>
              <span>Public URL &amp; Media</span>
            </button>
          </li>
        </ol>
      </nav>

      {submitError && (
        <div
          ref={errorAlertRef}
          role="alert"
          tabIndex={-1}
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 focus:outline-none"
        >
          {submitError}
        </div>
      )}

      {saveSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
          {saveSuccess}
        </div>
      )}

      <form
        method="POST"
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        {step === 1 && (
          <div className="space-y-5">
            <h2
              ref={stepHeadingRef}
              tabIndex={-1}
              className="text-lg font-semibold text-slate-900 focus:outline-none"
            >
              Step 1: Basic Event Details
            </h2>

            <div className="grid gap-5 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="event-name"
                  className="text-sm font-medium text-slate-900"
                >
                  Event name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="event-name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    const next = e.target.value;
                    setName(next);
                    if (!slugEdited && mode === "create") {
                      setSlug(slugifyPreview(next));
                    }
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={
                    fieldErrors.name ? "event-name-err" : undefined
                  }
                  placeholder="TechFest 2027"
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600"
                />
                {fieldErrors.name && (
                  <p
                    id="event-name-err"
                    className="text-xs font-medium text-rose-700"
                  >
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="event-category"
                  className="text-sm font-medium text-slate-900"
                >
                  Category <span aria-hidden="true">*</span>
                </label>
                <select
                  id="event-category"
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                >
                  {EVENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-description"
                className="text-sm font-medium text-slate-900"
              >
                Event description <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="event-description"
                name="description"
                rows={4}
                required
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (fieldErrors.description) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      description: undefined,
                    }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={
                  fieldErrors.description ? "event-desc-err" : undefined
                }
                placeholder="Describe what attendees will experience, learn, or build..."
                className="w-full rounded-lg border border-slate-300 bg-white p-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600"
              />
              {fieldErrors.description && (
                <p
                  id="event-desc-err"
                  className="text-xs font-medium text-rose-700"
                >
                  {fieldErrors.description}
                </p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="event-date"
                  className="text-sm font-medium text-slate-900"
                >
                  Event date <span aria-hidden="true">*</span>
                </label>
                <input
                  id="event-date"
                  name="event_date"
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => {
                    setEventDate(e.target.value);
                    if (fieldErrors.event_date) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        event_date: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.event_date)}
                  aria-describedby={
                    fieldErrors.event_date ? "event-date-err" : undefined
                  }
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                />
                {fieldErrors.event_date && (
                  <p
                    id="event-date-err"
                    className="text-xs font-medium text-rose-700"
                  >
                    {fieldErrors.event_date}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="event-start-time"
                  className="text-sm font-medium text-slate-900"
                >
                  Start time <span aria-hidden="true">*</span>
                </label>
                <input
                  id="event-start-time"
                  name="start_time"
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="event-end-time"
                  className="text-sm font-medium text-slate-900"
                >
                  End time <span aria-hidden="true">*</span>
                </label>
                <input
                  id="event-end-time"
                  name="end_time"
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    if (fieldErrors.end_time) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        end_time: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.end_time)}
                  aria-describedby={
                    fieldErrors.end_time ? "event-end-err" : undefined
                  }
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                />
                {fieldErrors.end_time && (
                  <p
                    id="event-end-err"
                    className="text-xs font-medium text-rose-700"
                  >
                    {fieldErrors.end_time}
                  </p>
                )}
              </div>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-slate-900">
                Event format <span aria-hidden="true">*</span>
              </legend>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50 has-[:checked]:text-indigo-800">
                  <input
                    type="radio"
                    name="mode"
                    value="OFFLINE"
                    checked={eventMode === "OFFLINE"}
                    onChange={() => setEventMode("OFFLINE")}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Offline (In-Person)
                </label>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50 has-[:checked]:text-indigo-800">
                  <input
                    type="radio"
                    name="mode"
                    value="ONLINE"
                    checked={eventMode === "ONLINE"}
                    onChange={() => setEventMode("ONLINE")}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Online (Virtual)
                </label>
              </div>
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-venue"
                className="text-sm font-medium text-slate-900"
              >
                {eventMode === "ONLINE"
                  ? "Online platform or stream link"
                  : "Venue / Location"}{" "}
                <span aria-hidden="true">*</span>
              </label>
              <input
                id="event-venue"
                name="venue"
                type="text"
                required
                value={venue}
                onChange={(e) => {
                  setVenue(e.target.value);
                  if (fieldErrors.venue) {
                    setFieldErrors((prev) => ({ ...prev, venue: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.venue)}
                aria-describedby={
                  fieldErrors.venue ? "event-venue-err" : undefined
                }
                placeholder={
                  eventMode === "ONLINE"
                    ? "Zoom / YouTube Live (link shared on registration)"
                    : "Convention Center, Bengaluru"
                }
                className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600"
              />
              {fieldErrors.venue && (
                <p
                  id="event-venue-err"
                  className="text-xs font-medium text-rose-700"
                >
                  {fieldErrors.venue}
                </p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="event-organizer"
                  className="text-sm font-medium text-slate-900"
                >
                  Organizer name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="event-organizer"
                  name="organizer_name"
                  type="text"
                  required
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.organizer_name)}
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="event-contact-email"
                  className="text-sm font-medium text-slate-900"
                >
                  Contact email <span aria-hidden="true">*</span>
                </label>
                <input
                  id="event-contact-email"
                  name="contact_email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={contactEmail}
                  onChange={(e) => {
                    setContactEmail(e.target.value);
                    if (fieldErrors.contact_email) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        contact_email: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.contact_email)}
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="event-contact-phone"
                  className="text-sm font-medium text-slate-900"
                >
                  Contact phone
                </label>
                <input
                  id="event-contact-phone"
                  name="contact_phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Continue to URL &amp; Media
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <h2
              ref={stepHeadingRef}
              tabIndex={-1}
              className="text-lg font-semibold text-slate-900 focus:outline-none"
            >
              Step 2: Public Link &amp; Media
            </h2>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-slug"
                className="text-sm font-medium text-slate-900"
              >
                Public URL slug
              </label>
              <span id="event-slug-hint" className="text-xs text-slate-500">
                Visitors will access your page at{" "}
                <code>/event/{slug || "your-event-slug"}</code>
              </span>
              <input
                id="event-slug"
                name="slug"
                type="text"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value.toLowerCase());
                  if (fieldErrors.slug) {
                    setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.slug)}
                aria-describedby={
                  fieldErrors.slug
                    ? "event-slug-hint event-slug-err"
                    : "event-slug-hint"
                }
                placeholder="techfest-2027"
                className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
              />
              {fieldErrors.slug && (
                <p
                  id="event-slug-err"
                  className="text-xs font-medium text-rose-700"
                >
                  {fieldErrors.slug}
                </p>
              )}
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="event-banner-upload"
                  className="block text-sm font-medium text-slate-900"
                >
                  Event banner (optional)
                </label>
                <div className="overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
                  {bannerPreview ? (
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={bannerPreview}
                        alt="Event banner preview"
                        className="h-36 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setBannerUrl(null)}
                        aria-label="Remove event banner"
                        className="absolute top-2 right-2 inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg bg-white/90 text-rose-600 shadow-xs hover:bg-white"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex h-36 flex-col items-center justify-center gap-1 text-slate-400">
                      <ImagePlus aria-hidden="true" className="h-7 w-7" />
                      <span className="text-xs">Recommended 1200×600 PNG/JPG</span>
                    </div>
                  )}
                </div>
                <input
                  id="event-banner-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingBanner}
                  onChange={(e) =>
                    void handleSingleImageUpload(
                      e.target.files?.[0],
                      "events",
                      setBannerUrl,
                      setUploadingBanner
                    )
                  }
                  className="block w-full text-sm text-slate-600 file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
                {uploadingBanner && (
                  <p className="text-xs text-indigo-600">Uploading banner...</p>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="event-logo-upload"
                  className="block text-sm font-medium text-slate-900"
                >
                  Event logo (optional)
                </label>
                <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
                  {logoPreview ? (
                    <div className="relative flex h-full w-full items-center justify-center p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logoPreview}
                        alt="Event logo preview"
                        className="max-h-28 max-w-28 rounded-xl object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setLogoUrl(null)}
                        aria-label="Remove event logo"
                        className="absolute top-2 right-2 inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg bg-white/90 text-rose-600 shadow-xs hover:bg-white"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-400">
                      <ImagePlus aria-hidden="true" className="h-7 w-7" />
                      <span className="text-xs">Square logo up to 5 MB</span>
                    </div>
                  )}
                </div>
                <input
                  id="event-logo-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingLogo}
                  onChange={(e) =>
                    void handleSingleImageUpload(
                      e.target.files?.[0],
                      "logos",
                      setLogoUrl,
                      setUploadingLogo
                    )
                  }
                  className="block w-full text-sm text-slate-600 file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
                {uploadingLogo && (
                  <p className="text-xs text-indigo-600">Uploading logo...</p>
                )}
              </div>
            </div>

            <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                Bonus Media: Promotional Video &amp; Gallery Images (Optional)
              </summary>
              <div className="mt-4 space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="promo-video-url"
                    className="text-sm font-medium text-slate-900"
                  >
                    Promotional video link
                  </label>
                  <input
                    id="promo-video-url"
                    name="promo_video_url"
                    type="url"
                    value={promoVideoUrl}
                    onChange={(e) => setPromoVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="event-gallery-upload"
                    className="block text-sm font-medium text-slate-900"
                  >
                    Additional event gallery images
                  </label>
                  <input
                    id="event-gallery-upload"
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingGallery}
                    onChange={(e) => void handleGalleryUpload(e.target.files)}
                    className="block w-full text-sm text-slate-600 file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                  />
                  {uploadingGallery && (
                    <p className="text-xs text-indigo-600">
                      Uploading gallery images...
                    </p>
                  )}
                  {galleryUrls.length > 0 && (
                    <div className="grid grid-cols-3 gap-3 pt-2 sm:grid-cols-4">
                      {galleryUrls.map((url, idx) => {
                        const resolved = resolveMediaUrl(url);
                        return (
                          <div
                            key={`${url}-${idx}`}
                            className="relative overflow-hidden rounded-lg border border-slate-200 bg-white"
                          >
                            {resolved && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolved}
                                alt={`Gallery image ${idx + 1}`}
                                className="h-20 w-full object-cover"
                              />
                            )}
                            <button
                              type="button"
                              aria-label={`Remove gallery image ${idx + 1}`}
                              onClick={() =>
                                setGalleryUrls((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="absolute top-1 right-1 inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-rose-600 shadow-xs"
                            >
                              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </details>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handlePrevStep}
                className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
              >
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                Back to Details
              </button>

              <button
                type="submit"
                disabled={
                  submitting ||
                  uploadingBanner ||
                  uploadingLogo ||
                  uploadingGallery
                }
                className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting && (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                )}
                {mode === "create"
                  ? submitting
                    ? "Creating event..."
                    : "Create event & open studio"
                  : submitting
                    ? "Saving changes..."
                    : "Save event details"}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
