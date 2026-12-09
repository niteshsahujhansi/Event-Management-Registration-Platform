"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { DynamicRegistrationForm } from "@/components/forms/dynamic-registration-form";
import { ApiError } from "@/lib/api";
import {
  CHOICE_FIELD_TYPES,
  FIELD_PRESETS,
  FIELD_TYPE_LABELS,
  createClientFieldId,
  fetchEventForm,
  saveEventForm,
  slugifyFieldKey,
  type FieldPreset,
  type FieldType,
  type FormFieldConfig,
} from "@/lib/form-fields";

export function FormBuilder({ eventId }: { eventId: string }) {
  const [fields, setFields] = useState<FormFieldConfig[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [optionDrafts, setOptionDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    fetchEventForm(eventId)
      .then((res) => {
        if (!cancelled) {
          setFields(res.fields);
          setExpandedId(res.fields[0]?.id ?? null);
          setSavedSnapshot(JSON.stringify(res.fields));
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load registration form fields."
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
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-[480px] animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-7" />
        <div className="h-[480px] animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-5" />
      </div>
    );
  }

  const isDirty = JSON.stringify(fields) !== savedSnapshot;

  const generateNextKey = (label: string, current: FormFieldConfig[]) => {
    const base = slugifyFieldKey(label);
    const existing = new Set(current.map((f) => f.field_key));
    if (!existing.has(base)) return base;
    let idx = 2;
    while (existing.has(`${base}_${idx}`)) idx += 1;
    return `${base}_${idx}`;
  };

  const addPresetField = (preset: FieldPreset) => {
    setSaveMessage(null);
    const id = createClientFieldId();
    const newField: FormFieldConfig = {
      id,
      label: preset.label,
      field_key: generateNextKey(preset.label, fields),
      field_type: preset.field_type,
      placeholder: preset.placeholder ?? null,
      required: preset.required,
      options: preset.options ? [...preset.options] : null,
      validation_rules: preset.validation_rules ?? null,
    };
    setFields((prev) => [...prev, newField]);
    setExpandedId(id);
  };

  const addCustomField = () => {
    setSaveMessage(null);
    const id = createClientFieldId();
    const label = `Custom Field ${fields.length + 1}`;
    const newField: FormFieldConfig = {
      id,
      label,
      field_key: generateNextKey(label, fields),
      field_type: "short_text",
      placeholder: "",
      required: false,
      options: null,
      validation_rules: null,
    };
    setFields((prev) => [...prev, newField]);
    setExpandedId(id);
  };

  const moveField = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const updateField = (id: string, patch: Partial<FormFieldConfig>) => {
    setSaveMessage(null);
    setFields((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const next: FormFieldConfig = { ...f, ...patch };
        if (patch.field_type) {
          if (CHOICE_FIELD_TYPES.has(patch.field_type)) {
            if (!next.options || next.options.length === 0) {
              next.options = ["Option 1", "Option 2"];
            }
          } else {
            next.options = null;
          }
        }
        return next;
      })
    );
  };

  const addOption = (fieldId: string) => {
    const draft = (optionDrafts[fieldId] ?? "").trim();
    if (!draft) return;
    setFields((prev) =>
      prev.map((f) =>
        f.id === fieldId
          ? { ...f, options: [...(f.options ?? []), draft] }
          : f
      )
    );
    setOptionDrafts((prev) => ({ ...prev, [fieldId]: "" }));
  };

  const handleSave = async () => {
    setError(null);
    setSaveMessage(null);

    for (const f of fields) {
      if (!f.label.trim()) {
        setExpandedId(f.id);
        setError("Every form field must have a label.");
        return;
      }
      if (CHOICE_FIELD_TYPES.has(f.field_type)) {
        const cleanOpts = (f.options ?? []).filter((o) => o.trim());
        if (cleanOpts.length === 0) {
          setExpandedId(f.id);
          setError(`Field "${f.label}" requires at least one option.`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      const res = await saveEventForm(eventId, fields);
      setFields(res.fields);
      setSavedSnapshot(JSON.stringify(res.fields));
      setSaveMessage("Registration form saved.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to save registration form."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              isDirty
                ? "bg-amber-100 text-amber-800"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {isDirty ? "Unsaved changes" : "Saved"}
          </span>
          {saveMessage && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700"
            >
              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
              {saveMessage}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Save aria-hidden="true" className="h-4 w-4" />
          )}
          {saving ? "Saving..." : "Save Form"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Quick Add Common Fields
              </h2>
              <button
                type="button"
                onClick={addCustomField}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                Add Custom Field
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {FIELD_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => addPresetField(preset)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <Plus aria-hidden="true" className="h-3 w-3" />
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Configured Fields ({fields.length})
            </h2>

            {fields.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No fields configured yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Click any preset above or &ldquo;Add Custom Field&rdquo; to
                  start building your registration form.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {fields.map((field, idx) => {
                  const isExpanded = expandedId === field.id;
                  const isChoice = CHOICE_FIELD_TYPES.has(field.field_type);
                  const isText =
                    field.field_type === "short_text" ||
                    field.field_type === "long_text";
                  const isNumber = field.field_type === "number";

                  return (
                    <li
                      key={field.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedId((prev) =>
                              prev === field.id ? null : field.id
                            )
                          }
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          {isExpanded ? (
                            <ChevronDown
                              aria-hidden="true"
                              className="h-4 w-4 shrink-0 text-slate-500"
                            />
                          ) : (
                            <ChevronRight
                              aria-hidden="true"
                              className="h-4 w-4 shrink-0 text-slate-500"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-semibold text-slate-900">
                                {field.label || "Untitled Field"}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                {FIELD_TYPE_LABELS[field.field_type]}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  field.required
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {field.required ? "Required" : "Optional"}
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveField(idx, -1)}
                            aria-label={`Move ${field.label} up`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowUp aria-hidden="true" className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === fields.length - 1}
                            onClick={() => moveField(idx, 1)}
                            aria-label={`Move ${field.label} down`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowDown aria-hidden="true" className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFields((prev) =>
                                prev.filter((f) => f.id !== field.id)
                              )
                            }
                            aria-label={`Remove ${field.label}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 aria-hidden="true" className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                              <label className="block text-xs font-medium text-slate-700">
                                Field Label
                              </label>
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    label: e.target.value,
                                  })
                                }
                                className="min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="block text-xs font-medium text-slate-700">
                                Field Type
                              </label>
                              <select
                                value={field.field_type}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    field_type: e.target.value as FieldType,
                                  })
                                }
                                className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                              >
                                {(
                                  Object.keys(FIELD_TYPE_LABELS) as FieldType[]
                                ).map((ft) => (
                                  <option key={ft} value={ft}>
                                    {FIELD_TYPE_LABELS[ft]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="grid items-center gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                              <label className="block text-xs font-medium text-slate-700">
                                Placeholder / Hint (optional)
                              </label>
                              <input
                                type="text"
                                value={field.placeholder ?? ""}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    placeholder: e.target.value,
                                  })
                                }
                                placeholder="Helper text inside input..."
                                className="min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                              />
                            </div>

                            <label className="mt-4 inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800 sm:mt-5">
                              <input
                                type="checkbox"
                                checked={field.required}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    required: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 accent-indigo-600"
                              />
                              Mandatory field (required)
                            </label>
                          </div>

                          {isChoice && (
                            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                              <p className="text-xs font-semibold text-slate-700">
                                Options
                              </p>
                              <div className="space-y-1.5">
                                {(field.options ?? []).map((opt, optIdx) => (
                                  <div
                                    key={optIdx}
                                    className="flex items-center gap-2"
                                  >
                                    <input
                                      type="text"
                                      value={opt}
                                      onChange={(e) => {
                                        const nextOpts = [
                                          ...(field.options ?? []),
                                        ];
                                        nextOpts[optIdx] = e.target.value;
                                        updateField(field.id, {
                                          options: nextOpts,
                                        });
                                      }}
                                      className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                                    />
                                    <button
                                      type="button"
                                      aria-label={`Remove option ${opt}`}
                                      onClick={() =>
                                        updateField(field.id, {
                                          options: (field.options ?? []).filter(
                                            (_, i) => i !== optIdx
                                          ),
                                        })
                                      }
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-rose-600"
                                    >
                                      <X aria-hidden="true" className="h-4 w-4" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                              <div className="flex gap-2 pt-1">
                                <input
                                  type="text"
                                  value={optionDrafts[field.id] ?? ""}
                                  onChange={(e) =>
                                    setOptionDrafts((prev) => ({
                                      ...prev,
                                      [field.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      addOption(field.id);
                                    }
                                  }}
                                  placeholder="Add new option..."
                                  className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                                />
                                <button
                                  type="button"
                                  onClick={() => addOption(field.id)}
                                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white"
                                >
                                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                                  Add
                                </button>
                              </div>
                            </div>
                          )}

                          {(isText || isNumber) && (
                            <details className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                              <summary className="cursor-pointer text-xs font-semibold text-slate-700">
                                Bonus Validation Rules (Optional)
                              </summary>
                              <div className="mt-3 grid grid-cols-2 gap-3">
                                {isText && (
                                  <>
                                    <div className="space-y-1">
                                      <label className="block text-xs text-slate-600">
                                        Min Length
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        value={
                                          field.validation_rules?.minLength ?? ""
                                        }
                                        onChange={(e) =>
                                          updateField(field.id, {
                                            validation_rules: {
                                              ...field.validation_rules,
                                              minLength: e.target.value
                                                ? Number(e.target.value)
                                                : null,
                                            },
                                          })
                                        }
                                        className="min-h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label className="block text-xs text-slate-600">
                                        Max Length
                                      </label>
                                      <input
                                        type="number"
                                        min={1}
                                        value={
                                          field.validation_rules?.maxLength ?? ""
                                        }
                                        onChange={(e) =>
                                          updateField(field.id, {
                                            validation_rules: {
                                              ...field.validation_rules,
                                              maxLength: e.target.value
                                                ? Number(e.target.value)
                                                : null,
                                            },
                                          })
                                        }
                                        className="min-h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                                      />
                                    </div>
                                  </>
                                )}
                                {isNumber && (
                                  <>
                                    <div className="space-y-1">
                                      <label className="block text-xs text-slate-600">
                                        Min Value
                                      </label>
                                      <input
                                        type="number"
                                        value={field.validation_rules?.min ?? ""}
                                        onChange={(e) =>
                                          updateField(field.id, {
                                            validation_rules: {
                                              ...field.validation_rules,
                                              min: e.target.value
                                                ? Number(e.target.value)
                                                : null,
                                            },
                                          })
                                        }
                                        className="min-h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label className="block text-xs text-slate-600">
                                        Max Value
                                      </label>
                                      <input
                                        type="number"
                                        value={field.validation_rules?.max ?? ""}
                                        onChange={(e) =>
                                          updateField(field.id, {
                                            validation_rules: {
                                              ...field.validation_rules,
                                              max: e.target.value
                                                ? Number(e.target.value)
                                                : null,
                                            },
                                          })
                                        }
                                        className="min-h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                                      />
                                    </div>
                                  </>
                                )}
                              </div>
                            </details>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Live Form Preview
              </h2>
              <p className="text-xs text-slate-600">
                Appears automatically on your public event landing page. Test
                validation rules below.
              </p>
            </div>
            <DynamicRegistrationForm fields={fields} mode="preview" />
          </div>
        </aside>
      </div>
    </div>
  );
}
