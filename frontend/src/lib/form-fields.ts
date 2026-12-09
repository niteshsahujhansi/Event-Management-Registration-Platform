import { apiFetch } from "@/lib/api";

export type FieldType =
  | "short_text"
  | "long_text"
  | "email"
  | "phone"
  | "number"
  | "dropdown"
  | "radio"
  | "checkbox"
  | "date"
  | "file";

export interface ValidationRules {
  minLength?: number | null;
  maxLength?: number | null;
  min?: number | null;
  max?: number | null;
}

export interface FormFieldConfig {
  id: string;
  event_id?: string;
  label: string;
  field_key: string;
  field_type: FieldType;
  placeholder?: string | null;
  required: boolean;
  options?: string[] | null;
  validation_rules?: ValidationRules | null;
  display_order?: number;
}

export interface EventFormResponse {
  event_id: string;
  fields: FormFieldConfig[];
}

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  short_text: "Short Text",
  long_text: "Long Text",
  email: "Email",
  phone: "Phone",
  number: "Number",
  dropdown: "Dropdown",
  radio: "Radio Buttons",
  checkbox: "Checkboxes",
  date: "Date",
  file: "File Upload (Bonus)",
};

export const CHOICE_FIELD_TYPES = new Set<FieldType>([
  "dropdown",
  "radio",
  "checkbox",
]);

export interface FieldPreset {
  label: string;
  field_type: FieldType;
  placeholder?: string;
  required: boolean;
  options?: string[];
  validation_rules?: ValidationRules;
}

export const FIELD_PRESETS: FieldPreset[] = [
  { label: "Full Name", field_type: "short_text", placeholder: "Enter your full name", required: true },
  { label: "Email Address", field_type: "email", placeholder: "you@example.com", required: true },
  { label: "Phone Number", field_type: "phone", placeholder: "+91 98765 43210", required: false },
  { label: "College / University", field_type: "short_text", placeholder: "Your institution name", required: true },
  { label: "Course / Branch", field_type: "short_text", placeholder: "e.g. B.Tech CSE", required: false },
  {
    label: "Year of Study",
    field_type: "dropdown",
    required: false,
    options: ["1st Year", "2nd Year", "3rd Year", "4th Year", "Postgraduate"],
  },
  { label: "Company", field_type: "short_text", placeholder: "Company or organization", required: false },
  { label: "Designation", field_type: "short_text", placeholder: "Your role / title", required: false },
  {
    label: "Age",
    field_type: "number",
    placeholder: "e.g. 21",
    required: false,
    validation_rules: { min: 10, max: 120 },
  },
  {
    label: "Gender",
    field_type: "radio",
    required: false,
    options: ["Female", "Male", "Non-binary", "Prefer not to say"],
  },
  { label: "Address", field_type: "long_text", placeholder: "Street, city, state", required: false },
];

export function slugifyFieldKey(label: string): string {
  const clean = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return clean.slice(0, 90) || "field";
}

export function createClientFieldId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `fld-${Math.random().toString(36).slice(2, 10)}`;
}

export type FormValues = Record<string, string | string[]>;

export function validateDynamicForm(
  fields: FormFieldConfig[],
  values: FormValues
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const key = field.field_key;
    const raw = values[key];
    const rules = field.validation_rules ?? {};

    const isEmpty =
      raw === undefined ||
      raw === null ||
      (typeof raw === "string" && !raw.trim()) ||
      (Array.isArray(raw) && raw.length === 0);

    if (isEmpty) {
      if (field.required) {
        errors[key] = `${field.label} is required.`;
      }
      continue;
    }

    if (field.field_type === "short_text" || field.field_type === "long_text") {
      const strVal = String(raw).trim();
      if (rules.minLength != null && strVal.length < rules.minLength) {
        errors[key] = `${field.label} must be at least ${rules.minLength} characters.`;
      } else if (rules.maxLength != null && strVal.length > rules.maxLength) {
        errors[key] = `${field.label} must be at most ${rules.maxLength} characters.`;
      }
    } else if (field.field_type === "email") {
      const emailVal = String(raw).trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
        errors[key] = `${field.label} must be a valid email address.`;
      }
    } else if (field.field_type === "phone") {
      const phoneVal = String(raw).trim();
      const digits = phoneVal.replace(/\D/g, "");
      if (
        !/^\+?[0-9\s\-()]{7,20}$/.test(phoneVal) ||
        digits.length < 7 ||
        digits.length > 15
      ) {
        errors[key] = `${field.label} must be a valid phone number.`;
      }
    } else if (field.field_type === "number") {
      const numVal = Number(raw);
      if (Number.isNaN(numVal)) {
        errors[key] = `${field.label} must be a valid number.`;
      } else if (rules.min != null && numVal < rules.min) {
        errors[key] = `${field.label} must be at least ${rules.min}.`;
      } else if (rules.max != null && numVal > rules.max) {
        errors[key] = `${field.label} must be at most ${rules.max}.`;
      }
    } else if (field.field_type === "dropdown" || field.field_type === "radio") {
      const choiceVal = String(raw);
      if (!(field.options ?? []).includes(choiceVal)) {
        errors[key] = `Please choose a valid option for ${field.label}.`;
      }
    } else if (field.field_type === "checkbox") {
      const selected = Array.isArray(raw) ? raw : [String(raw)];
      const allowed = new Set(field.options ?? []);
      if (selected.some((item) => !allowed.has(item))) {
        errors[key] = `Invalid option selected for ${field.label}.`;
      } else if (field.required && selected.length === 0) {
        errors[key] = `Please select at least one option for ${field.label}.`;
      }
    }
  }

  return errors;
}

export function fetchEventForm(eventId: string): Promise<EventFormResponse> {
  return apiFetch<EventFormResponse>(`/api/org/events/${eventId}/form`, {
    cache: "no-store",
  });
}

export function saveEventForm(
  eventId: string,
  fields: FormFieldConfig[]
): Promise<EventFormResponse> {
  return apiFetch<EventFormResponse>(`/api/org/events/${eventId}/form`, {
    method: "PUT",
    body: JSON.stringify({
      fields: fields.map((f) => ({
        id: f.id,
        label: f.label,
        field_key: f.field_key,
        field_type: f.field_type,
        placeholder: f.placeholder ?? null,
        required: f.required,
        options: CHOICE_FIELD_TYPES.has(f.field_type) ? f.options ?? [] : null,
        validation_rules: f.validation_rules ?? null,
      })),
    }),
  });
}
