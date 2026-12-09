"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  GripVertical,
  ImagePlus,
  Loader2,
  Monitor,
  Palette,
  Plus,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import { EventLandingRenderer } from "@/components/landing/event-landing-renderer";
import { SectionEditorBody } from "@/components/landing/section-editors";
import { ApiError } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/auth";
import { uploadImage, type EventDetail } from "@/lib/events";
import {
  SECTION_CATALOG,
  createDefaultSection,
  fetchLandingPageBundle,
  saveLandingPageConfig,
  validateSectionsBeforeSave,
  type FontFamily,
  type LandingPageConfig,
  type LandingSection,
  type SectionType,
  type TemplateId,
} from "@/lib/landing-page";

type SidebarTab = "theme" | "hero" | "sections";
type ViewportSize = "desktop" | "tablet" | "mobile";

const THEME_PRESETS = [
  {
    name: "Indigo Clean",
    primaryColor: "#4f46e5",
    backgroundColor: "#ffffff",
    textColor: "#0f172a",
  },
  {
    name: "Emerald Fresh",
    primaryColor: "#059669",
    backgroundColor: "#f8fafc",
    textColor: "#0f172a",
  },
  {
    name: "Rose Bold",
    primaryColor: "#e11d48",
    backgroundColor: "#ffffff",
    textColor: "#18181b",
  },
  {
    name: "Warm Paper",
    primaryColor: "#b45309",
    backgroundColor: "#faf7f2",
    textColor: "#1c1917",
  },
  {
    name: "Midnight Dark",
    primaryColor: "#6366f1",
    backgroundColor: "#0f172a",
    textColor: "#f8fafc",
  },
];

const VIEWPORT_WIDTHS: Record<ViewportSize, string> = {
  desktop: "w-full",
  tablet: "mx-auto w-full max-w-[768px]",
  mobile: "mx-auto w-full max-w-[375px]",
};

function SortableSectionCard({
  section,
  index,
  totalCount,
  isExpanded,
  onToggleExpand,
  onMove,
  onDelete,
  onChange,
  onUploadError,
}: {
  section: LandingSection;
  index: number;
  totalCount: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onMove: (delta: -1 | 1) => void;
  onDelete: () => void;
  onChange: (updated: LandingSection) => void;
  onUploadError: (message: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`rounded-xl border border-slate-200 bg-slate-50 p-3 ${
        isDragging ? "z-10 shadow-md ring-2 ring-indigo-500/40" : ""
      }`}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`Drag to reorder ${section.title}`}
          className="inline-flex h-7 w-7 shrink-0 cursor-grab items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700 active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical aria-hidden="true" className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={onToggleExpand}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          {isExpanded ? (
            <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
          ) : (
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900">
              {section.title || "Untitled Section"}
            </p>
            <p className="text-[10px] text-slate-500 uppercase">
              {section.type}
              {!section.enabled ? " · Hidden" : ""}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label={`Move ${section.title} up`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 disabled:opacity-30"
          >
            <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={index === totalCount - 1}
            onClick={() => onMove(1)}
            aria-label={`Move ${section.title} down`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 disabled:opacity-30"
          >
            <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Remove ${section.title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3 space-y-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={section.enabled}
              onChange={(e) =>
                onChange({ ...section, enabled: e.target.checked })
              }
              className="h-4 w-4 accent-indigo-600"
            />
            Show this section on public page
          </label>

          <SectionEditorBody
            section={section}
            onChange={onChange}
            onUploadError={onUploadError}
          />
        </div>
      )}
    </li>
  );
}

export function LandingBuilderStudio({ eventId }: { eventId: string }) {
  const dndId = useId();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [config, setConfig] = useState<LandingPageConfig | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("sections");
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [viewport, setViewport] = useState<ViewportSize>("desktop");
  const [highlightInput, setHighlightInput] = useState("");
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    let cancelled = false;
    fetchLandingPageBundle(eventId)
      .then((bundle) => {
        if (!cancelled) {
          setEvent(bundle.event);
          setConfig(bundle.config);
          setExpandedSectionId(bundle.config.sections[0]?.id ?? null);
          setSavedSnapshot(
            JSON.stringify({
              template_id: bundle.config.template_id,
              theme: bundle.config.theme,
              hero: bundle.config.hero,
              sections: bundle.config.sections,
            })
          );
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load landing page builder."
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
        <div className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-4" />
        <div className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-8" />
      </div>
    );
  }

  if (error && (!event || !config)) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-medium text-rose-800"
      >
        {error}
      </div>
    );
  }

  if (!event || !config) return null;

  const currentSnapshot = JSON.stringify({
    template_id: config.template_id,
    theme: config.theme,
    hero: config.hero,
    sections: config.sections,
  });
  const isDirty = currentSnapshot !== savedSnapshot;

  const handleSave = async () => {
    setError(null);
    setSaveMessage(null);

    const validationIssue = validateSectionsBeforeSave(config.sections);
    if (validationIssue) {
      setSidebarTab("sections");
      setExpandedSectionId(validationIssue.sectionId);
      setError(validationIssue.message);
      return;
    }

    setSaving(true);
    try {
      const updated = await saveLandingPageConfig(eventId, {
        template_id: config.template_id,
        theme: config.theme,
        hero: config.hero,
        sections: config.sections,
      });
      setEvent(updated.event);
      setConfig(updated.config);
      setSavedSnapshot(
        JSON.stringify({
          template_id: updated.config.template_id,
          theme: updated.config.theme,
          hero: updated.config.hero,
          sections: updated.config.sections,
        })
      );
      setSaveMessage("Landing page saved.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to save landing page configuration."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleBannerUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploadingBanner(true);
    try {
      const url = await uploadImage(file, "events");
      setConfig((prev) =>
        prev ? { ...prev, hero: { ...prev.hero, bannerUrl: url } } : prev
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to upload banner image."
      );
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleAddHighlight = () => {
    const trimmed = highlightInput.trim();
    if (!trimmed || config.hero.highlights.length >= 6) return;
    setConfig((prev) =>
      prev
        ? {
            ...prev,
            hero: {
              ...prev.hero,
              highlights: [...prev.hero.highlights, trimmed],
            },
          }
        : prev
    );
    setHighlightInput("");
  };

  const handleAddSection = (type: SectionType) => {
    const created = createDefaultSection(type, event);
    setConfig((prev) =>
      prev ? { ...prev, sections: [...prev.sections, created] } : prev
    );
    setExpandedSectionId(created.id);
    setShowAddMenu(false);
    setSaveMessage(null);
  };

  const handleMoveSection = (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= config.sections.length) return;
    setConfig((prev) =>
      prev
        ? {
            ...prev,
            sections: arrayMove(prev.sections, index, targetIndex),
          }
        : prev
    );
  };

  const handleDragEnd = (dragEvent: DragEndEvent) => {
    const { active, over } = dragEvent;
    if (!over || active.id === over.id) return;
    const oldIndex = config.sections.findIndex((s) => s.id === active.id);
    const newIndex = config.sections.findIndex((s) => s.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    setConfig((prev) =>
      prev
        ? {
            ...prev,
            sections: arrayMove(prev.sections, oldIndex, newIndex),
          }
        : prev
    );
  };

  const heroBannerPreview = resolveMediaUrl(
    config.hero.bannerUrl ?? event.banner_url
  );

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

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Preview screen size"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              aria-pressed={viewport === "desktop"}
              aria-label="Desktop preview"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${
                viewport === "desktop"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Monitor aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewport("tablet")}
              aria-pressed={viewport === "tablet"}
              aria-label="Tablet preview"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${
                viewport === "tablet"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Tablet aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              aria-pressed={viewport === "mobile"}
              aria-label="Mobile preview"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${
                viewport === "mobile"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Smartphone aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <Link
            href={`/dashboard/events/${eventId}/preview`}
            target="_blank"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <Eye aria-hidden="true" className="h-4 w-4" />
            Full Preview
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Save aria-hidden="true" className="h-4 w-4" />
            )}
            {saving ? "Saving..." : "Save Page"}
          </button>
        </div>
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
        <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div
            role="tablist"
            aria-label="Builder panels"
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sidebarTab === "sections"}
              onClick={() => setSidebarTab("sections")}
              className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold ${
                sidebarTab === "sections"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sections ({config.sections.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sidebarTab === "hero"}
              onClick={() => setSidebarTab("hero")}
              className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold ${
                sidebarTab === "hero"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              Hero
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sidebarTab === "theme"}
              onClick={() => setSidebarTab("theme")}
              className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold ${
                sidebarTab === "theme"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Palette aria-hidden="true" className="h-3.5 w-3.5" />
              Theme
            </button>
          </div>

          {sidebarTab === "sections" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-600">
                  Drag or use arrows to reorder
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddMenu((prev) => !prev)}
                  aria-expanded={showAddMenu}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  Add Section
                </button>
              </div>

              {showAddMenu && (
                <div className="space-y-1.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-2.5">
                  <p className="text-[11px] font-semibold text-indigo-900 uppercase">
                    Choose a section block
                  </p>
                  <div className="grid gap-1.5">
                    {SECTION_CATALOG.map((item) => {
                      const alreadyPresent = config.sections.some(
                        (s) => s.type === item.type
                      );
                      return (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => handleAddSection(item.type)}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left hover:border-indigo-400 hover:bg-indigo-50/40"
                        >
                          <div>
                            <p className="text-xs font-semibold text-slate-900">
                              {item.defaultTitle}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.description}
                            </p>
                          </div>
                          {alreadyPresent && (
                            <span className="ml-2 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                              Added
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {config.sections.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                  <p className="text-xs font-medium text-slate-700">
                    No sections yet
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Click &ldquo;Add Section&rdquo; above to add About,
                    Schedule, Speakers, Sponsors, Venue, FAQs, or Contact info.
                  </p>
                </div>
              ) : (
                <DndContext
                  id={dndId}
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={config.sections.map((s) => s.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <ul className="max-h-[600px] space-y-2.5 overflow-y-auto pr-0.5">
                      {config.sections.map((section, idx) => (
                        <SortableSectionCard
                          key={section.id}
                          section={section}
                          index={idx}
                          totalCount={config.sections.length}
                          isExpanded={expandedSectionId === section.id}
                          onToggleExpand={() =>
                            setExpandedSectionId((prev) =>
                              prev === section.id ? null : section.id
                            )
                          }
                          onMove={(delta) => handleMoveSection(idx, delta)}
                          onDelete={() => {
                            setConfig({
                              ...config,
                              sections: config.sections.filter(
                                (s) => s.id !== section.id
                              ),
                            });
                            if (expandedSectionId === section.id) {
                              setExpandedSectionId(null);
                            }
                          }}
                          onChange={(updated) =>
                            setConfig({
                              ...config,
                              sections: config.sections.map((s) =>
                                s.id === section.id ? updated : s
                              ),
                            })
                          }
                          onUploadError={(msg) => setError(msg)}
                        />
                      ))}
                    </ul>
                  </SortableContext>
                </DndContext>
              )}
            </div>
          )}

          {sidebarTab === "theme" && (
            <div className="space-y-5">
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Layout Template
                </legend>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: "modern",
                        title: "Modern Conference",
                        desc: "Banner + sidebar card",
                      },
                      {
                        id: "editorial",
                        title: "Minimal Editorial",
                        desc: "Centered clean flow",
                      },
                    ] as { id: TemplateId; title: string; desc: string }[]
                  ).map((tpl) => {
                    const selected = config.template_id === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          setConfig({ ...config, template_id: tpl.id })
                        }
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          selected
                            ? "border-indigo-600 bg-indigo-50/70"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <p className="text-xs font-semibold text-slate-900">
                          {tpl.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {tpl.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Color Presets
                </p>
                <div className="flex flex-wrap gap-2">
                  {THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        setConfig({
                          ...config,
                          theme: {
                            ...config.theme,
                            primaryColor: preset.primaryColor,
                            backgroundColor: preset.backgroundColor,
                            textColor: preset.textColor,
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: preset.primaryColor }}
                      />
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="lp-primary-color"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Accent
                  </label>
                  <input
                    id="lp-primary-color"
                    type="color"
                    value={config.theme.primaryColor}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        theme: { ...config.theme, primaryColor: e.target.value },
                      })
                    }
                    className="h-10 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="lp-bg-color"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Background
                  </label>
                  <input
                    id="lp-bg-color"
                    type="color"
                    value={config.theme.backgroundColor}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        theme: {
                          ...config.theme,
                          backgroundColor: e.target.value,
                        },
                      })
                    }
                    className="h-10 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="lp-text-color"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Text
                  </label>
                  <input
                    id="lp-text-color"
                    type="color"
                    value={config.theme.textColor}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        theme: { ...config.theme, textColor: e.target.value },
                      })
                    }
                    className="h-10 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="lp-font-family"
                  className="block text-xs font-semibold tracking-wide text-slate-500 uppercase"
                >
                  Font Style
                </label>
                <select
                  id="lp-font-family"
                  value={config.theme.fontFamily}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      theme: {
                        ...config.theme,
                        fontFamily: e.target.value as FontFamily,
                      },
                    })
                  }
                  className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="sans">Modern Sans</option>
                  <option value="serif">Editorial Serif</option>
                  <option value="mono">Technical Mono</option>
                </select>
              </div>
            </div>
          )}

          {sidebarTab === "hero" && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="hero-heading"
                  className="block text-xs font-medium text-slate-700"
                >
                  Hero heading
                </label>
                <input
                  id="hero-heading"
                  type="text"
                  value={config.hero.heading}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      hero: { ...config.hero, heading: e.target.value },
                    })
                  }
                  className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="hero-subheading"
                  className="block text-xs font-medium text-slate-700"
                >
                  Hero subheading
                </label>
                <textarea
                  id="hero-subheading"
                  rows={3}
                  value={config.hero.subheading}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      hero: { ...config.hero, subheading: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="hero-banner-file"
                  className="block text-xs font-medium text-slate-700"
                >
                  Custom hero banner
                </label>
                {heroBannerPreview ? (
                  <div className="relative overflow-hidden rounded-xl border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={heroBannerPreview}
                      alt="Hero banner preview"
                      className="h-28 w-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remove hero banner"
                      onClick={() =>
                        setConfig({
                          ...config,
                          hero: { ...config.hero, bannerUrl: null },
                        })
                      }
                      className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-rose-600 shadow-xs"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500">
                    <ImagePlus aria-hidden="true" className="mr-1.5 h-4 w-4" />
                    No custom banner
                  </div>
                )}
                <input
                  id="hero-banner-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingBanner}
                  onChange={(e) => void handleBannerUpload(e.target.files?.[0])}
                  className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
                />
                {uploadingBanner && (
                  <p className="text-xs text-indigo-600">Uploading...</p>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="hero-highlight-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Highlight tags ({config.hero.highlights.length}/6)
                </label>
                <div className="flex gap-2">
                  <input
                    id="hero-highlight-input"
                    type="text"
                    value={highlightInput}
                    onChange={(e) => setHighlightInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddHighlight();
                      }
                    }}
                    placeholder="e.g. Free Entry"
                    className="min-h-9 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddHighlight}
                    disabled={config.hero.highlights.length >= 6}
                    aria-label="Add highlight tag"
                    className="inline-flex min-h-9 items-center justify-center rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
                {config.hero.highlights.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {config.hero.highlights.map((item, idx) => (
                      <li
                        key={`${item}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800"
                      >
                        <span>{item}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${item}`}
                          onClick={() =>
                            setConfig({
                              ...config,
                              hero: {
                                ...config.hero,
                                highlights: config.hero.highlights.filter(
                                  (_, i) => i !== idx
                                ),
                              },
                            })
                          }
                          className="rounded-full p-0.5 hover:bg-indigo-100"
                        >
                          <X aria-hidden="true" className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </aside>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-200/70 p-3 lg:col-span-8">
          <div
            className={`max-h-[760px] overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-sm transition-all ${VIEWPORT_WIDTHS[viewport]}`}
          >
            <EventLandingRenderer event={event} config={config} mode="preview" />
          </div>
        </div>
      </div>
    </div>
  );
}
