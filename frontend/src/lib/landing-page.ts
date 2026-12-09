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
