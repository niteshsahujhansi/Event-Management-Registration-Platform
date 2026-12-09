"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import {
  validateDynamicForm,
  type FormFieldConfig,
  type FormValues,
} from "@/lib/form-fields";

interface DynamicRegistrationFormProps {
  fields: FormFieldConfig[];
  mode: "preview" | "live";
  submitLabel?: string;
  primaryColor?: string;
  submitting?: boolean;
  serverErrors?: Record<string, string>;
  onUploadFile?: (file: File) => Promise<string>;
  onSubmit?: (values: FormValues) => Promise<void> | void;
}

export function DynamicRegistrationForm({
  fields,
  mode,
  submitLabel = "Complete Registration",
  primaryColor = "#4f46e5",
  submitting = false,
  serverErrors,
  onUploadFile,
  onSubmit,
}: DynamicRegistrationFormProps) {
  const [values, setValues] = useState<FormValues>({});
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [uploadingKeys, setUploadingKeys] = useState<Record<string, boolean>>({});
  const [previewSuccess, setPreviewSuccess] = useState(false);

  const mergedErrors = { ...clientErrors, ...serverErrors };
  const anyUploading = Object.values(uploadingKeys).some(Boolean);

  const setFieldValue = (key: string, val: string | string[]) => {
    setPreviewSuccess(false);
    setValues((prev) => ({ ...prev, [key]: val }));
    if (clientErrors[key]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const toggleCheckboxOption = (
    key: string,
    option: string,
    checked: boolean
  ) => {
    const current = Array.isArray(values[key]) ? (values[key] as string[]) : [];
    const next = checked
      ? [...current, option]
      : current.filter((item) => item !== option);
    setFieldValue(key, next);
  };

  const handleFileChange = async (key: string, file: File | undefined) => {
    if (!file) {
      setFieldValue(key, "");
      return;
    }

    if (mode === "preview" || !onUploadFile) {
      setFieldValue(key, `/uploads/attachments/${file.name}`);
      return;
    }

    setUploadingKeys((prev) => ({ ...prev, [key]: true }));
    try {
      const url = await onUploadFile(file);
      setFieldValue(key, url);
    } catch (err) {
      setClientErrors((prev) => ({
        ...prev,
        [key]:
          err instanceof Error ? err.message : "Failed to upload attachment.",
      }));
      setFieldValue(key, "");
    } finally {
      setUploadingKeys((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPreviewSuccess(false);

    const errors = validateDynamicForm(fields, values);
    setClientErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    if (mode === "preview") {
      setPreviewSuccess(true);
      return;
    }

    await onSubmit?.(values);
  };

  if (fields.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
        No registration fields configured yet. Add fields on the left to
        preview the form.
      </div>
    );
  }

  return (
    <form
      method="POST"
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="space-y-4"
    >
      {previewSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          All fields passed validation! (Preview mode — no registration saved.)
        </div>
      )}

      {fields.map((field) => {
        const inputId = `reg-field-${field.field_key}`;
        const errId = `${inputId}-err`;
        const hintId = `${inputId}-hint`;
        const errorText = mergedErrors[field.field_key];
        const rules = field.validation_rules;

        const hintParts: string[] = [];
        if (rules?.minLength != null)
          hintParts.push(`Min ${rules.minLength} chars`);
        if (rules?.maxLength != null)
          hintParts.push(`Max ${rules.maxLength} chars`);
        if (rules?.min != null) hintParts.push(`Min ${rules.min}`);
        if (rules?.max != null) hintParts.push(`Max ${rules.max}`);
        const hintText = hintParts.join(" · ");

        const describedBy =
          [hintText ? hintId : "", errorText ? errId : ""]
            .filter(Boolean)
            .join(" ") || undefined;

        if (field.field_type === "radio") {
          const selected =
            typeof values[field.field_key] === "string"
              ? (values[field.field_key] as string)
              : "";
          return (
            <fieldset key={field.id} className="space-y-2">
              <legend className="text-sm font-medium text-slate-900">
                {field.label}
                {field.required && (
                  <span aria-hidden="true" className="ml-1 text-rose-600">
                    *
                  </span>
                )}
              </legend>
              <div className="space-y-1.5">
                {(field.options ?? []).map((opt, idx) => {
                  const optId = `${inputId}-${idx}`;
                  return (
                    <label
                      key={optId}
                      htmlFor={optId}
                      className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:bg-slate-50"
                    >
                      <input
                        id={optId}
                        type="radio"
                        name={field.field_key}
                        value={opt}
                        required={field.required}
                        checked={selected === opt}
                        onChange={() => setFieldValue(field.field_key, opt)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              {errorText && (
                <p id={errId} className="text-xs font-medium text-rose-700">
                  {errorText}
                </p>
              )}
            </fieldset>
          );
        }

        if (field.field_type === "checkbox") {
          const selectedList = Array.isArray(values[field.field_key])
            ? (values[field.field_key] as string[])
            : [];
          return (
            <fieldset key={field.id} className="space-y-2">
              <legend className="text-sm font-medium text-slate-900">
                {field.label}
                {field.required && (
                  <span aria-hidden="true" className="ml-1 text-rose-600">
                    *
                  </span>
                )}
              </legend>
              <div className="space-y-1.5">
                {(field.options ?? []).map((opt, idx) => {
                  const optId = `${inputId}-${idx}`;
                  return (
                    <label
                      key={optId}
                      htmlFor={optId}
                      className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:bg-slate-50"
                    >
                      <input
                        id={optId}
                        type="checkbox"
                        name={field.field_key}
                        value={opt}
                        checked={selectedList.includes(opt)}
                        onChange={(e) =>
                          toggleCheckboxOption(
                            field.field_key,
                            opt,
                            e.target.checked
                          )
                        }
                        className="h-4 w-4 accent-indigo-600"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              {errorText && (
                <p id={errId} className="text-xs font-medium text-rose-700">
                  {errorText}
                </p>
              )}
            </fieldset>
          );
        }

        return (
          <div key={field.id} className="flex flex-col gap-1.5">
            <label
              htmlFor={inputId}
              className="text-sm font-medium text-slate-900"
            >
              {field.label}
              {field.required && (
                <span aria-hidden="true" className="ml-1 text-rose-600">
                  *
                </span>
              )}
            </label>

            {hintText && (
              <span id={hintId} className="text-xs text-slate-500">
                {hintText}
              </span>
            )}

            {field.field_type === "long_text" ? (
              <textarea
                id={inputId}
                name={field.field_key}
                rows={3}
                required={field.required}
                placeholder={field.placeholder ?? undefined}
                value={
                  typeof values[field.field_key] === "string"
                    ? (values[field.field_key] as string)
                    : ""
                }
                onChange={(e) => setFieldValue(field.field_key, e.target.value)}
                aria-invalid={Boolean(errorText)}
                aria-describedby={describedBy}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600"
              />
            ) : field.field_type === "dropdown" ? (
              <select
                id={inputId}
                name={field.field_key}
                required={field.required}
                value={
                  typeof values[field.field_key] === "string"
                    ? (values[field.field_key] as string)
                    : ""
                }
                onChange={(e) => setFieldValue(field.field_key, e.target.value)}
                aria-invalid={Boolean(errorText)}
                aria-describedby={describedBy}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
              >
                <option value="">Select an option...</option>
                {(field.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : field.field_type === "file" ? (
              <div className="space-y-1">
                <input
                  id={inputId}
                  name={field.field_key}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  required={field.required}
                  disabled={Boolean(uploadingKeys[field.field_key])}
                  aria-invalid={Boolean(errorText)}
                  aria-describedby={describedBy}
                  onChange={(e) =>
                    void handleFileChange(field.field_key, e.target.files?.[0])
                  }
                  className="block w-full text-sm text-slate-600 file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-indigo-700"
                />
                {uploadingKeys[field.field_key] && (
                  <p className="text-xs text-indigo-600">Uploading file...</p>
                )}
                {!uploadingKeys[field.field_key] && values[field.field_key] && (
                  <p className="text-xs font-medium text-emerald-700">
                    File attached
                  </p>
                )}
              </div>
            ) : (
              <input
                id={inputId}
                name={field.field_key}
                type={
                  field.field_type === "email"
                    ? "email"
                    : field.field_type === "phone"
                      ? "tel"
                      : field.field_type === "number"
                        ? "number"
                        : field.field_type === "date"
                          ? "date"
                          : "text"
                }
                inputMode={
                  field.field_type === "email"
                    ? "email"
                    : field.field_type === "phone"
                      ? "tel"
                      : field.field_type === "number"
                        ? "decimal"
                        : undefined
                }
                required={field.required}
                placeholder={field.placeholder ?? undefined}
                value={
                  typeof values[field.field_key] === "string"
                    ? (values[field.field_key] as string)
                    : ""
                }
                onChange={(e) => setFieldValue(field.field_key, e.target.value)}
                aria-invalid={Boolean(errorText)}
                aria-describedby={describedBy}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600"
              />
            )}

            {errorText && (
              <p id={errId} className="text-xs font-medium text-rose-700">
                {errorText}
              </p>
            )}
          </div>
        );
      })}

      <button
        type="submit"
        disabled={submitting || anyUploading}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
        style={{ backgroundColor: primaryColor }}
      >
        {submitting && (
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        )}
        {mode === "preview"
          ? "Test Form Validation"
          : submitting
            ? "Submitting..."
            : submitLabel}
      </button>
    </form>
  );
}
