"use client";

import { useState } from "react";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/auth";
import { uploadImage } from "@/lib/events";
import {
  createClientId,
  type AboutSectionData,
  type ContactSectionData,
  type FaqsSectionData,
  type LandingSection,
  type ScheduleSectionData,
  type SpeakersSectionData,
  type SponsorsSectionData,
  type VenueSectionData,
} from "@/lib/landing-page";

interface SectionEditorProps {
  section: LandingSection;
  onChange: (updated: LandingSection) => void;
  onUploadError: (message: string) => void;
}

function AboutEditor({
  data,
  onChange,
}: {
  data: AboutSectionData;
  onChange: (next: AboutSectionData) => void;
}) {
  const [bulletInput, setBulletInput] = useState("");
  const highlights = data.highlights ?? [];

  const addBullet = () => {
    const trimmed = bulletInput.trim();
    if (!trimmed) return;
    onChange({ ...data, highlights: [...highlights, trimmed] });
    setBulletInput("");
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Description
        </label>
        <textarea
          rows={4}
          value={data.content}
          onChange={(e) => onChange({ ...data, content: e.target.value })}
          placeholder="Write about your event's purpose, audience, and goals..."
          className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Key Takeaways
        </label>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={bulletInput}
            onChange={(e) => setBulletInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addBullet();
              }
            }}
            placeholder="Add highlight point..."
            className="min-h-8 flex-1 rounded-lg border border-slate-300 px-2.5 text-xs"
          />
          <button
            type="button"
            onClick={addBullet}
            aria-label="Add highlight bullet"
            className="inline-flex min-h-8 items-center rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
        {highlights.length > 0 && (
          <ul className="space-y-1">
            {highlights.map((item, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <span className="truncate">{item}</span>
                <button
                  type="button"
                  aria-label={`Remove ${item}`}
                  onClick={() =>
                    onChange({
                      ...data,
                      highlights: highlights.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ScheduleEditor({
  data,
  onChange,
}: {
  data: ScheduleSectionData;
  onChange: (next: ScheduleSectionData) => void;
}) {
  const addItem = () => {
    onChange({
      items: [
        ...data.items,
        {
          id: createClientId("sch"),
          time: "11:00 AM",
          title: `Session ${data.items.length + 1}`,
          speaker: "",
          description: "",
        },
      ],
    });
  };

  return (
    <div className="space-y-3">
      {data.items.map((item, idx) => (
        <div
          key={item.id}
          className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">
              Session {idx + 1}
            </span>
            <button
              type="button"
              aria-label={`Remove session ${idx + 1}`}
              onClick={() =>
                onChange({
                  items: data.items.filter((i) => i.id !== item.id),
                })
              }
              className="text-slate-400 hover:text-rose-600"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={item.time}
              onChange={(e) =>
                onChange({
                  items: data.items.map((i) =>
                    i.id === item.id ? { ...i, time: e.target.value } : i
                  ),
                })
              }
              placeholder="Time (e.g. 10:00 AM)"
              className="min-h-8 rounded-lg border border-slate-300 px-2.5 text-xs"
            />
            <input
              type="text"
              value={item.speaker}
              onChange={(e) =>
                onChange({
                  items: data.items.map((i) =>
                    i.id === item.id ? { ...i, speaker: e.target.value } : i
                  ),
                })
              }
              placeholder="Speaker (optional)"
              className="min-h-8 rounded-lg border border-slate-300 px-2.5 text-xs"
            />
          </div>
          <input
            type="text"
            value={item.title}
            onChange={(e) =>
              onChange({
                items: data.items.map((i) =>
                  i.id === item.id ? { ...i, title: e.target.value } : i
                ),
              })
            }
            placeholder="Session title *"
            className="min-h-8 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
          />
          <textarea
            rows={2}
            value={item.description}
            onChange={(e) =>
              onChange({
                items: data.items.map((i) =>
                  i.id === item.id ? { ...i, description: e.target.value } : i
                ),
              })
            }
            placeholder="Short summary..."
            className="w-full rounded-lg border border-slate-300 p-2 text-xs"
          />
        </div>
      ))}

      <button
        type="button"
        onClick={addItem}
        className="inline-flex min-h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
      >
        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
        Add Session
      </button>
    </div>
  );
}

function SpeakersEditor({
  data,
  onChange,
  onUploadError,
}: {
  data: SpeakersSectionData;
  onChange: (next: SpeakersSectionData) => void;
  onUploadError: (message: string) => void;
}) {
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const addSpeaker = () => {
    onChange({
      items: [
        ...data.items,
        {
          id: createClientId("spk"),
          name: `Speaker ${data.items.length + 1}`,
          role: "",
          bio: "",
          avatarUrl: null,
        },
      ],
    });
  };

  const handleAvatarUpload = async (itemId: string, file: File | undefined) => {
    if (!file) return;
    setUploadingId(itemId);
    try {
      const url = await uploadImage(file, "speakers");
      onChange({
        items: data.items.map((i) =>
          i.id === itemId ? { ...i, avatarUrl: url } : i
        ),
      });
    } catch (err) {
      onUploadError(
        err instanceof ApiError ? err.message : "Failed to upload speaker photo."
      );
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {data.items.map((speaker, idx) => {
        const avatarPreview = resolveMediaUrl(speaker.avatarUrl);
        return (
          <div
            key={speaker.id}
            className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500 uppercase">
                Speaker {idx + 1}
              </span>
              <button
                type="button"
                aria-label={`Remove speaker ${idx + 1}`}
                onClick={() =>
                  onChange({
                    items: data.items.filter((i) => i.id !== speaker.id),
                  })
                }
                className="text-slate-400 hover:text-rose-600"
              >
                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              {avatarPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarPreview}
                  alt={speaker.name}
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <ImagePlus aria-hidden="true" className="h-4 w-4" />
                </div>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingId === speaker.id}
                onChange={(e) =>
                  void handleAvatarUpload(speaker.id, e.target.files?.[0])
                }
                className="block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-md file:border-0 file:bg-indigo-50 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-indigo-700"
              />
            </div>

            <input
              type="text"
              value={speaker.name}
              onChange={(e) =>
                onChange({
                  items: data.items.map((i) =>
                    i.id === speaker.id ? { ...i, name: e.target.value } : i
                  ),
                })
              }
              placeholder="Speaker name *"
              className="min-h-8 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
            />
            <input
              type="text"
              value={speaker.role}
              onChange={(e) =>
                onChange({
                  items: data.items.map((i) =>
                    i.id === speaker.id ? { ...i, role: e.target.value } : i
                  ),
                })
              }
              placeholder="Title / Organization"
              className="min-h-8 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
            />
            <textarea
              rows={2}
              value={speaker.bio}
              onChange={(e) =>
                onChange({
                  items: data.items.map((i) =>
                    i.id === speaker.id ? { ...i, bio: e.target.value } : i
                  ),
                })
              }
              placeholder="Short bio..."
              className="w-full rounded-lg border border-slate-300 p-2 text-xs"
            />
          </div>
        );
      })}

      <button
        type="button"
        onClick={addSpeaker}
        className="inline-flex min-h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
      >
        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
        Add Speaker
      </button>
    </div>
  );
}

function SponsorsEditor({
  data,
  onChange,
  onUploadError,
}: {
  data: SponsorsSectionData;
  onChange: (next: SponsorsSectionData) => void;
  onUploadError: (message: string) => void;
}) {
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const addSponsor = () => {
    onChange({
      items: [
        ...data.items,
        {
          id: createClientId("spn"),
          name: `Sponsor ${data.items.length + 1}`,
          tier: "Partner",
          logoUrl: null,
          website: null,
        },
      ],
    });
  };

  const handleLogoUpload = async (itemId: string, file: File | undefined) => {
    if (!file) return;
    setUploadingId(itemId);
    try {
      const url = await uploadImage(file, "logos");
      onChange({
        items: data.items.map((i) =>
          i.id === itemId ? { ...i, logoUrl: url } : i
        ),
      });
    } catch (err) {
      onUploadError(
        err instanceof ApiError ? err.message : "Failed to upload sponsor logo."
      );
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {data.items.map((sponsor, idx) => {
        const logoPreview = resolveMediaUrl(sponsor.logoUrl);
        return (
          <div
            key={sponsor.id}
            className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500 uppercase">
                Sponsor {idx + 1}
              </span>
              <button
                type="button"
                aria-label={`Remove sponsor ${idx + 1}`}
                onClick={() =>
                  onChange({
                    items: data.items.filter((i) => i.id !== sponsor.id),
                  })
                }
                className="text-slate-400 hover:text-rose-600"
              >
                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              {logoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoPreview}
                  alt={sponsor.name}
                  className="h-10 w-14 shrink-0 rounded-md border border-slate-200 object-contain p-1"
                />
              ) : (
                <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-slate-400">
                  <ImagePlus aria-hidden="true" className="h-4 w-4" />
                </div>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingId === sponsor.id}
                onChange={(e) =>
                  void handleLogoUpload(sponsor.id, e.target.files?.[0])
                }
                className="block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-md file:border-0 file:bg-indigo-50 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-indigo-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={sponsor.name}
                onChange={(e) =>
                  onChange({
                    items: data.items.map((i) =>
                      i.id === sponsor.id ? { ...i, name: e.target.value } : i
                    ),
                  })
                }
                placeholder="Sponsor name *"
                className="min-h-8 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
              <input
                type="text"
                value={sponsor.tier}
                onChange={(e) =>
                  onChange({
                    items: data.items.map((i) =>
                      i.id === sponsor.id ? { ...i, tier: e.target.value } : i
                    ),
                  })
                }
                placeholder="Tier (Gold, Silver...)"
                className="min-h-8 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
            </div>

            <input
              type="url"
              value={sponsor.website ?? ""}
              onChange={(e) =>
                onChange({
                  items: data.items.map((i) =>
                    i.id === sponsor.id
                      ? { ...i, website: e.target.value || null }
                      : i
                  ),
                })
              }
              placeholder="Website URL (https://...)"
              className="min-h-8 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
            />
          </div>
        );
      })}

      <button
        type="button"
        onClick={addSponsor}
        className="inline-flex min-h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
      >
        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
        Add Sponsor
      </button>
    </div>
  );
}

function VenueEditor({
  data,
  onChange,
}: {
  data: VenueSectionData;
  onChange: (next: VenueSectionData) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Format
        </label>
        <select
          value={data.mode}
          onChange={(e) => onChange({ ...data, mode: e.target.value })}
          className="min-h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
        >
          <option value="OFFLINE">In-Person (Offline)</option>
          <option value="ONLINE">Online (Virtual)</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Venue / Platform
        </label>
        <input
          type="text"
          value={data.venue}
          onChange={(e) => onChange({ ...data, venue: e.target.value })}
          className="min-h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
        />
      </div>
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Arrival / Joining instructions
        </label>
        <textarea
          rows={3}
          value={data.instructions}
          onChange={(e) => onChange({ ...data, instructions: e.target.value })}
          placeholder="Gate entry, parking, or stream joining notes..."
          className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
        />
      </div>
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Map / Link URL (optional)
        </label>
        <input
          type="url"
          value={data.mapUrl ?? ""}
          onChange={(e) =>
            onChange({ ...data, mapUrl: e.target.value || null })
          }
          placeholder="https://maps.google.com/..."
          className="min-h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
        />
      </div>
    </div>
  );
}

function FaqsEditor({
  data,
  onChange,
}: {
  data: FaqsSectionData;
  onChange: (next: FaqsSectionData) => void;
}) {
  const addFaq = () => {
    onChange({
      items: [
        ...data.items,
        {
          id: createClientId("faq"),
          question: "New Question",
          answer: "Provide answer details here.",
        },
      ],
    });
  };

  return (
    <div className="space-y-3">
      {data.items.map((faq, idx) => (
        <div
          key={faq.id}
          className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">
              FAQ {idx + 1}
            </span>
            <button
              type="button"
              aria-label={`Remove FAQ ${idx + 1}`}
              onClick={() =>
                onChange({
                  items: data.items.filter((i) => i.id !== faq.id),
                })
              }
              className="text-slate-400 hover:text-rose-600"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            type="text"
            value={faq.question}
            onChange={(e) =>
              onChange({
                items: data.items.map((i) =>
                  i.id === faq.id ? { ...i, question: e.target.value } : i
                ),
              })
            }
            placeholder="Question *"
            className="min-h-8 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
          />
          <textarea
            rows={2}
            value={faq.answer}
            onChange={(e) =>
              onChange({
                items: data.items.map((i) =>
                  i.id === faq.id ? { ...i, answer: e.target.value } : i
                ),
              })
            }
            placeholder="Answer *"
            className="w-full rounded-lg border border-slate-300 p-2 text-xs"
          />
        </div>
      ))}

      <button
        type="button"
        onClick={addFaq}
        className="inline-flex min-h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
      >
        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
        Add FAQ
      </button>
    </div>
  );
}

function ContactEditor({
  data,
  onChange,
}: {
  data: ContactSectionData;
  onChange: (next: ContactSectionData) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Organizer Name
        </label>
        <input
          type="text"
          value={data.organizerName}
          onChange={(e) =>
            onChange({ ...data, organizerName: e.target.value })
          }
          className="min-h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
        />
      </div>
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Email
        </label>
        <input
          type="email"
          value={data.email}
          onChange={(e) => onChange({ ...data, email: e.target.value })}
          className="min-h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
        />
      </div>
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Phone
        </label>
        <input
          type="tel"
          value={data.phone}
          onChange={(e) => onChange({ ...data, phone: e.target.value })}
          className="min-h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
        />
      </div>
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Website (optional)
        </label>
        <input
          type="url"
          value={data.website ?? ""}
          onChange={(e) =>
            onChange({ ...data, website: e.target.value || null })
          }
          placeholder="https://..."
          className="min-h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
        />
      </div>
    </div>
  );
}

export function SectionEditorBody({
  section,
  onChange,
  onUploadError,
}: SectionEditorProps) {
  return (
    <div className="space-y-3 border-t border-slate-200 pt-3">
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-700">
          Section heading
        </label>
        <input
          type="text"
          value={section.title}
          onChange={(e) => onChange({ ...section, title: e.target.value })}
          className="min-h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900"
        />
      </div>

      {section.type === "about" && (
        <AboutEditor
          data={section.data}
          onChange={(next) => onChange({ ...section, data: next })}
        />
      )}
      {section.type === "schedule" && (
        <ScheduleEditor
          data={section.data}
          onChange={(next) => onChange({ ...section, data: next })}
        />
      )}
      {section.type === "speakers" && (
        <SpeakersEditor
          data={section.data}
          onChange={(next) => onChange({ ...section, data: next })}
          onUploadError={onUploadError}
        />
      )}
      {section.type === "sponsors" && (
        <SponsorsEditor
          data={section.data}
          onChange={(next) => onChange({ ...section, data: next })}
          onUploadError={onUploadError}
        />
      )}
      {section.type === "venue" && (
        <VenueEditor
          data={section.data}
          onChange={(next) => onChange({ ...section, data: next })}
        />
      )}
      {section.type === "faqs" && (
        <FaqsEditor
          data={section.data}
          onChange={(next) => onChange({ ...section, data: next })}
        />
      )}
      {section.type === "contact" && (
        <ContactEditor
          data={section.data}
          onChange={(next) => onChange({ ...section, data: next })}
        />
      )}
    </div>
  );
}
