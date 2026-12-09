import { apiFetch } from "@/lib/api";
import type { EventDetail } from "@/lib/events";

export type TemplateId = "modern" | "editorial";
export type FontFamily = "sans" | "serif" | "mono";
export type SectionType =
  | "about"
  | "schedule"
  | "speakers"
  | "sponsors"
  | "venue"
  | "faqs"
  | "contact";

export interface LandingTheme {
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: FontFamily;
}

export interface LandingHero {
  heading: string;
  subheading: string;
  bannerUrl: string | null;
  highlights: string[];
}

export interface AboutSectionData {
  content: string;
  highlights: string[];
}

export interface ScheduleItem {
  id: string;
  time: string;
  title: string;
  description: string;
  speaker: string;
}

export interface ScheduleSectionData {
  items: ScheduleItem[];
}

export interface SpeakerItem {
  id: string;
  name: string;
  role: string;
  bio: string;
  avatarUrl: string | null;
}

export interface SpeakersSectionData {
  items: SpeakerItem[];
}

export interface SponsorItem {
  id: string;
  name: string;
  tier: string;
  logoUrl: string | null;
  website: string | null;
}

export interface SponsorsSectionData {
  items: SponsorItem[];
}

export interface VenueSectionData {
  mode: string;
  venue: string;
  instructions: string;
  mapUrl?: string | null;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqsSectionData {
  items: FaqItem[];
}

export interface ContactSectionData {
  organizerName: string;
  email: string;
  phone: string;
  website?: string | null;
}

export type LandingSection =
  | {
      id: string;
      type: "about";
      title: string;
      enabled: boolean;
      data: AboutSectionData;
    }
  | {
      id: string;
      type: "schedule";
      title: string;
      enabled: boolean;
      data: ScheduleSectionData;
    }
  | {
      id: string;
      type: "speakers";
      title: string;
      enabled: boolean;
      data: SpeakersSectionData;
    }
  | {
      id: string;
      type: "sponsors";
      title: string;
      enabled: boolean;
      data: SponsorsSectionData;
    }
  | {
      id: string;
      type: "venue";
      title: string;
      enabled: boolean;
      data: VenueSectionData;
    }
  | {
      id: string;
      type: "faqs";
      title: string;
      enabled: boolean;
      data: FaqsSectionData;
    }
  | {
      id: string;
      type: "contact";
      title: string;
      enabled: boolean;
      data: ContactSectionData;
    };

export interface LandingPageConfig {
  id?: string;
  event_id?: string;
  template_id: TemplateId;
  theme: LandingTheme;
  hero: LandingHero;
  sections: LandingSection[];
  updated_at?: string;
}

export interface LandingPageBundle {
  event: EventDetail;
  config: LandingPageConfig;
}

export function fetchLandingPageBundle(
  eventId: string
): Promise<LandingPageBundle> {
  return apiFetch<LandingPageBundle>(
    `/api/org/events/${eventId}/landing-page`,
    { cache: "no-store" }
  );
}

export function saveLandingPageConfig(
  eventId: string,
  payload: Pick<LandingPageConfig, "template_id" | "theme" | "hero" | "sections">
): Promise<LandingPageBundle> {
  return apiFetch<LandingPageBundle>(
    `/api/org/events/${eventId}/landing-page`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

export interface SectionCatalogItem {
  type: SectionType;
  defaultTitle: string;
  description: string;
}

export const SECTION_CATALOG: SectionCatalogItem[] = [
  {
    type: "about",
    defaultTitle: "About the Event",
    description: "Long-form overview and key attendee takeaways.",
  },
  {
    type: "schedule",
    defaultTitle: "Event Schedule",
    description: "Session timeline with times, titles, and speakers.",
  },
  {
    type: "speakers",
    defaultTitle: "Speakers & Guests",
    description: "Featured speakers with photos, roles, and bios.",
  },
  {
    type: "sponsors",
    defaultTitle: "Sponsors & Partners",
    description: "Partner logos, sponsorship tiers, and links.",
  },
  {
    type: "venue",
    defaultTitle: "Venue Details",
    description: "Location address, online stream notes, and map link.",
  },
  {
    type: "faqs",
    defaultTitle: "Frequently Asked Questions",
    description: "Expandable Q&A items for attendees.",
  },
  {
    type: "contact",
    defaultTitle: "Contact Information",
    description: "Organizer email, phone, and website.",
  },
];

export function createClientId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultSection(
  type: SectionType,
  event: EventDetail
): LandingSection {
  const id = createClientId("sec");

  switch (type) {
    case "about":
      return {
        id,
        type: "about",
        title: "About the Event",
        enabled: true,
        data: {
          content: event.description || "",
          highlights: ["Hands-on sessions", "Networking opportunities"],
        },
      };
    case "schedule":
      return {
        id,
        type: "schedule",
        title: "Event Schedule",
        enabled: true,
        data: {
          items: [
            {
              id: createClientId("sch"),
              time: `${event.start_time} – ${event.end_time}`,
              title: "Opening Session",
              speaker: event.organizer_name,
              description: "Welcome remarks and event kickoff.",
            },
          ],
        },
      };
    case "speakers":
      return {
        id,
        type: "speakers",
        title: "Speakers & Guests",
        enabled: true,
        data: {
          items: [
            {
              id: createClientId("spk"),
              name: "Guest Speaker",
              role: "Industry Lead",
              bio: "Add speaker bio and session focus here.",
              avatarUrl: null,
            },
          ],
        },
      };
    case "sponsors":
      return {
        id,
        type: "sponsors",
        title: "Sponsors & Partners",
        enabled: true,
        data: {
          items: [
            {
              id: createClientId("spn"),
              name: "Community Partner",
              tier: "Gold",
              logoUrl: null,
              website: null,
            },
          ],
        },
      };
    case "venue":
      return {
        id,
        type: "venue",
        title: "Venue Details",
        enabled: true,
        data: {
          mode: event.mode,
          venue: event.venue,
          instructions: "",
          mapUrl: null,
        },
      };
    case "faqs":
      return {
        id,
        type: "faqs",
        title: "Frequently Asked Questions",
        enabled: true,
        data: {
          items: [
            {
              id: createClientId("faq"),
              question: "Who can attend this event?",
              answer: "Anyone interested is welcome to register for free.",
            },
          ],
        },
      };
    case "contact":
      return {
        id,
        type: "contact",
        title: "Contact Information",
        enabled: true,
        data: {
          organizerName: event.organizer_name,
          email: event.contact_email,
          phone: event.contact_phone ?? "",
          website: null,
        },
      };
  }
}

export function validateSectionsBeforeSave(
  sections: LandingSection[]
): { sectionId: string; message: string } | null {
  for (const section of sections) {
    if (!section.title.trim()) {
      return {
        sectionId: section.id,
        message: "Every section must have a title.",
      };
    }

    if (section.type === "schedule") {
      for (const item of section.data.items) {
        if (!item.title.trim()) {
          return {
            sectionId: section.id,
            message: `Schedule item in "${section.title}" needs a session title.`,
          };
        }
      }
    } else if (section.type === "speakers") {
      for (const item of section.data.items) {
        if (!item.name.trim()) {
          return {
            sectionId: section.id,
            message: `Speaker card in "${section.title}" needs a speaker name.`,
          };
        }
      }
    } else if (section.type === "sponsors") {
      for (const item of section.data.items) {
        if (!item.name.trim()) {
          return {
            sectionId: section.id,
            message: `Sponsor entry in "${section.title}" needs a sponsor name.`,
          };
        }
      }
    } else if (section.type === "faqs") {
      for (const item of section.data.items) {
        if (!item.question.trim() || !item.answer.trim()) {
          return {
            sectionId: section.id,
            message: `Each FAQ in "${section.title}" needs both a question and an answer.`,
          };
        }
      }
    }
  }
  return null;
}
