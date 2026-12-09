import type { ReactNode } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  PlayCircle,
  Sparkles,
  Ticket,
  User,
  Video,
} from "lucide-react";
import { resolveMediaUrl } from "@/lib/auth";
import type { EventDetail } from "@/lib/events";
import type { PublicEventInfo } from "@/lib/public-events";
import type {
  AboutSectionData,
  ContactSectionData,
  FaqsSectionData,
  FontFamily,
  LandingPageConfig,
  LandingSection,
  ScheduleSectionData,
  SpeakersSectionData,
  SponsorsSectionData,
  VenueSectionData,
} from "@/lib/landing-page";

type RenderableEvent = EventDetail | PublicEventInfo;

interface EventLandingRendererProps {
  event: RenderableEvent;
  config: LandingPageConfig;
  mode: "preview" | "live";
  registrationSlot?: ReactNode;
}

function isDarkHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

const FONT_CLASS_MAP: Record<FontFamily, string> = {
  sans: "font-sans",
  serif: "font-serif",
  mono: "font-mono",
};

function SectionRenderer({
  section,
  primaryColor,
  cardClass,
  mutedTextClass,
  borderClass,
}: {
  section: LandingSection;
  primaryColor: string;
  cardClass: string;
  mutedTextClass: string;
  borderClass: string;
}) {
  if (!section.enabled) return null;

  switch (section.type) {
    case "about": {
      const data = section.data as AboutSectionData;
      return (
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardClass} ${borderClass}`}>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {section.title}
          </h2>
          {data.content ? (
            <p className={`mt-4 whitespace-pre-line text-base leading-relaxed ${mutedTextClass}`}>
              {data.content}
            </p>
          ) : (
            <p className={`mt-3 text-sm italic ${mutedTextClass}`}>
              Add event details in the section editor.
            </p>
          )}
          {data.highlights && data.highlights.length > 0 && (
            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {data.highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm">
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: primaryColor }}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      );
    }

    case "schedule": {
      const data = section.data as ScheduleSectionData;
      return (
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardClass} ${borderClass}`}>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {section.title}
          </h2>
          {data.items.length === 0 ? (
            <p className={`mt-3 text-sm italic ${mutedTextClass}`}>
              Schedule sessions will appear here.
            </p>
          ) : (
            <ol className={`mt-5 space-y-4 border-l-2 pl-5 ${borderClass}`}>
              {data.items.map((item) => (
                <li key={item.id} className="relative space-y-1">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full"
                    style={{ backgroundColor: primaryColor }}
                  />
                  {item.time && (
                    <p
                      className="text-xs font-semibold tracking-wide uppercase"
                      style={{ color: primaryColor }}
                    >
                      {item.time}
                    </p>
                  )}
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  {item.speaker && (
                    <p className={`text-xs font-medium ${mutedTextClass}`}>
                      Speaker: {item.speaker}
                    </p>
                  )}
                  {item.description && (
                    <p className={`text-sm leading-relaxed ${mutedTextClass}`}>
                      {item.description}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      );
    }

    case "speakers": {
      const data = section.data as SpeakersSectionData;
      return (
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardClass} ${borderClass}`}>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {section.title}
          </h2>
          {data.items.length === 0 ? (
            <p className={`mt-3 text-sm italic ${mutedTextClass}`}>
              Speaker profiles will appear here.
            </p>
          ) : (
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {data.items.map((speaker) => {
                const avatar = resolveMediaUrl(speaker.avatarUrl);
                return (
                  <li
                    key={speaker.id}
                    className={`flex gap-4 rounded-xl border p-4 ${borderClass}`}
                  >
                    {avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatar}
                        alt={speaker.name}
                        className="h-14 w-14 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                        style={{ backgroundColor: primaryColor }}
                      >
                        {speaker.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold">{speaker.name}</h3>
                      {speaker.role && (
                        <p
                          className="text-xs font-medium"
                          style={{ color: primaryColor }}
                        >
                          {speaker.role}
                        </p>
                      )}
                      {speaker.bio && (
                        <p className={`mt-1.5 text-sm leading-relaxed ${mutedTextClass}`}>
                          {speaker.bio}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      );
    }

    case "sponsors": {
      const data = section.data as SponsorsSectionData;
      return (
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardClass} ${borderClass}`}>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {section.title}
          </h2>
          {data.items.length === 0 ? (
            <p className={`mt-3 text-sm italic ${mutedTextClass}`}>
              Sponsor partners will appear here.
            </p>
          ) : (
            <ul className="mt-5 grid gap-4 sm:grid-cols-3">
              {data.items.map((sponsor) => {
                const logo = resolveMediaUrl(sponsor.logoUrl);
                return (
                  <li
                    key={sponsor.id}
                    className={`flex flex-col items-center justify-center gap-2 rounded-xl border p-4 text-center ${borderClass}`}
                  >
                    {logo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logo}
                        alt={`${sponsor.name} logo`}
                        className="h-12 max-w-[120px] object-contain"
                      />
                    )}
                    <p className="text-sm font-semibold">{sponsor.name}</p>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {sponsor.tier}
                    </span>
                    {sponsor.website && (
                      <a
                        href={sponsor.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium underline"
                        style={{ color: primaryColor }}
                      >
                        Visit
                        <ExternalLink aria-hidden="true" className="h-3 w-3" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      );
    }

    case "venue": {
      const data = section.data as VenueSectionData;
      const isOnline = data.mode === "ONLINE";
      return (
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardClass} ${borderClass}`}>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {section.title}
          </h2>
          <div className="mt-4 space-y-3">
            <div className="flex items-start gap-3">
              {isOnline ? (
                <Video
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 shrink-0"
                  style={{ color: primaryColor }}
                />
              ) : (
                <MapPin
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 shrink-0"
                  style={{ color: primaryColor }}
                />
              )}
              <div>
                <p className="text-sm font-semibold">
                  {isOnline ? "Online Event" : "In-Person Venue"}
                </p>
                <p className={`text-base ${mutedTextClass}`}>{data.venue}</p>
              </div>
            </div>
            {data.instructions && (
              <p className={`text-sm leading-relaxed ${mutedTextClass}`}>
                {data.instructions}
              </p>
            )}
            {data.mapUrl && (
              <a
                href={data.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold underline"
                style={{ color: primaryColor }}
              >
                Open location map
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
              </a>
            )}
          </div>
        </section>
      );
    }

    case "faqs": {
      const data = section.data as FaqsSectionData;
      return (
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardClass} ${borderClass}`}>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {section.title}
          </h2>
          {data.items.length === 0 ? (
            <p className={`mt-3 text-sm italic ${mutedTextClass}`}>
              Frequently asked questions will appear here.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.items.map((faq) => (
                <details
                  key={faq.id}
                  name={`faq-${section.id}`}
                  className={`rounded-xl border p-4 ${borderClass}`}
                >
                  <summary className="cursor-pointer font-semibold">
                    {faq.question}
                  </summary>
                  <p className={`mt-2.5 text-sm leading-relaxed ${mutedTextClass}`}>
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          )}
        </section>
      );
    }

    case "contact": {
      const data = section.data as ContactSectionData;
      return (
        <section className={`rounded-2xl border p-6 sm:p-8 ${cardClass} ${borderClass}`}>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {section.title}
          </h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {data.organizerName && (
              <div className="flex items-center gap-2.5 text-sm">
                <User
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                  style={{ color: primaryColor }}
                />
                <div>
                  <dt className={`text-xs ${mutedTextClass}`}>Organizer</dt>
                  <dd className="font-medium">{data.organizerName}</dd>
                </div>
              </div>
            )}
            {data.email && (
              <div className="flex items-center gap-2.5 text-sm">
                <Mail
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                  style={{ color: primaryColor }}
                />
                <div>
                  <dt className={`text-xs ${mutedTextClass}`}>Email</dt>
                  <dd>
                    <a
                      href={`mailto:${data.email}`}
                      className="font-medium underline"
                    >
                      {data.email}
                    </a>
                  </dd>
                </div>
              </div>
            )}
            {data.phone && (
              <div className="flex items-center gap-2.5 text-sm">
                <Phone
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                  style={{ color: primaryColor }}
                />
                <div>
                  <dt className={`text-xs ${mutedTextClass}`}>Phone</dt>
                  <dd className="font-medium">{data.phone}</dd>
                </div>
              </div>
            )}
            {data.website && (
              <div className="flex items-center gap-2.5 text-sm">
                <Globe
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                  style={{ color: primaryColor }}
                />
                <div>
                  <dt className={`text-xs ${mutedTextClass}`}>Website</dt>
                  <dd>
                    <a
                      href={data.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium underline"
                    >
                      {data.website}
                    </a>
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </section>
      );
    }
  }
}

function DefaultRegistrationPlaceholder({
  event,
  primaryColor,
  cardClass,
  mutedTextClass,
  borderClass,
}: {
  event: RenderableEvent;
  primaryColor: string;
  cardClass: string;
  mutedTextClass: string;
  borderClass: string;
}) {
  return (
    <aside
      aria-label="Registration preview"
      className={`rounded-2xl border p-6 shadow-sm ${cardClass} ${borderClass}`}
    >
      <div className="flex items-center gap-2">
        <Ticket
          aria-hidden="true"
          className="h-5 w-5"
          style={{ color: primaryColor }}
        />
        <h2 className="text-lg font-bold">Register for Event</h2>
      </div>
      <p className={`mt-2 text-sm ${mutedTextClass}`}>
        Free registration · Ticket tiers and dynamic registration fields will
        appear here on the live public page.
      </p>

      <div className={`mt-4 space-y-2 rounded-xl border p-3.5 text-sm ${borderClass}`}>
        <div className="flex items-center justify-between">
          <span className="font-medium">General Admission</span>
          <span className="font-semibold" style={{ color: primaryColor }}>
            Free
          </span>
        </div>
        <p className={`text-xs ${mutedTextClass}`}>
          {event.total_capacity} total seats configured
        </p>
      </div>

      <button
        type="button"
        disabled
        className="mt-5 inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white opacity-90"
        style={{ backgroundColor: primaryColor }}
      >
        Registration Active on Publish
      </button>
    </aside>
  );
}

export function EventLandingRenderer({
  event,
  config,
  mode,
  registrationSlot,
}: EventLandingRendererProps) {
  const { theme, hero, sections, template_id } = config;
  const darkBg = isDarkHex(theme.backgroundColor);

  const cardClass = darkBg
    ? "bg-slate-900/70 text-slate-100"
    : "bg-white/90 text-slate-900";
  const borderClass = darkBg ? "border-slate-700" : "border-slate-200";
  const mutedTextClass = darkBg ? "text-slate-300" : "text-slate-600";

  const bannerSrc = resolveMediaUrl(hero.bannerUrl ?? event.banner_url);
  const logoSrc = resolveMediaUrl(event.logo_url);
  const fontClass = FONT_CLASS_MAP[theme.fontFamily] ?? "font-sans";

  const registrationCard =
    registrationSlot ?? (
      <DefaultRegistrationPlaceholder
        event={event}
        primaryColor={theme.primaryColor}
        cardClass={cardClass}
        mutedTextClass={mutedTextClass}
        borderClass={borderClass}
      />
    );

  const bonusMediaSection =
    event.promo_video_url || (event.gallery_urls && event.gallery_urls.length > 0) ? (
      <section className={`rounded-2xl border p-6 sm:p-8 ${cardClass} ${borderClass}`}>
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
          Event Highlights &amp; Media
        </h2>
        {event.promo_video_url && (
          <div className="mt-4">
            <a
              href={event.promo_video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
              style={{ backgroundColor: theme.primaryColor }}
            >
              <PlayCircle aria-hidden="true" className="h-4 w-4" />
              Watch Promotional Video
            </a>
          </div>
        )}
        {event.gallery_urls && event.gallery_urls.length > 0 && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {event.gallery_urls.map((url, idx) => {
              const resolved = resolveMediaUrl(url);
              if (!resolved) return null;
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${url}-${idx}`}
                  src={resolved}
                  alt={`${event.name} gallery ${idx + 1}`}
                  className="h-32 w-full rounded-xl object-cover"
                />
              );
            })}
          </div>
        )}
      </section>
    ) : null;

  if (template_id === "editorial") {
    return (
      <div
        data-mode={mode}
        className={`min-h-full ${fontClass}`}
        style={{
          backgroundColor: theme.backgroundColor,
          color: theme.textColor,
        }}
      >
        <div
          className="h-2 w-full"
          style={{ backgroundColor: theme.primaryColor }}
        />

        <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6">
          <header className="space-y-4 text-center">
            <div className="flex items-center justify-center gap-3">
              {logoSrc && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoSrc}
                  alt={`${event.name} logo`}
                  className="h-12 w-12 rounded-xl object-cover"
                />
              )}
              <span
                className="rounded-full px-3 py-1 text-xs font-semibold tracking-wide text-white uppercase"
                style={{ backgroundColor: theme.primaryColor }}
              >
                {event.category}
              </span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
              {hero.heading}
            </h1>
            {hero.subheading && (
              <p className={`mx-auto max-w-2xl text-base leading-relaxed sm:text-lg ${mutedTextClass}`}>
                {hero.subheading}
              </p>
            )}

            <div className={`flex flex-wrap items-center justify-center gap-4 text-sm ${mutedTextClass}`}>
              <span className="inline-flex items-center gap-1.5">
                <Calendar aria-hidden="true" className="h-4 w-4" />
                {event.event_date}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock aria-hidden="true" className="h-4 w-4" />
                {event.start_time}–{event.end_time}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden="true" className="h-4 w-4" />
                {event.venue}
              </span>
            </div>

            {hero.highlights.length > 0 && (
              <ul className="flex flex-wrap justify-center gap-2 pt-2">
                {hero.highlights.map((item, idx) => (
                  <li
                    key={idx}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${cardClass} ${borderClass}`}
                  >
                    <Sparkles
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                      style={{ color: theme.primaryColor }}
                    />
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </header>

          {bannerSrc && (
            <div className={`overflow-hidden rounded-2xl border ${borderClass}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bannerSrc}
                alt={`${hero.heading} banner`}
                className="max-h-[420px] w-full object-cover"
              />
            </div>
          )}

          <div className="space-y-6">
            {sections.map((section) => (
              <SectionRenderer
                key={section.id}
                section={section}
                primaryColor={theme.primaryColor}
                cardClass={cardClass}
                mutedTextClass={mutedTextClass}
                borderClass={borderClass}
              />
            ))}
            {bonusMediaSection}
            {registrationCard}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-mode={mode}
      className={`min-h-full ${fontClass}`}
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
      }}
    >
      <header
        className="relative overflow-hidden text-white"
        style={{
          backgroundColor: theme.primaryColor,
        }}
      >
        {bannerSrc && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bannerSrc}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/45 to-slate-950/30" />
          </>
        )}

        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-center gap-3">
            {logoSrc && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoSrc}
                alt={`${event.name} logo`}
                className="h-12 w-12 rounded-xl border border-white/25 bg-white/10 object-cover"
              />
            )}
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold tracking-wide uppercase backdrop-blur-xs">
              {event.category}
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              {event.mode === "ONLINE" ? "Online Event" : "In-Person"}
            </span>
          </div>

          <h1 className="mt-5 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">
            {hero.heading}
          </h1>
          {hero.subheading && (
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
              {hero.subheading}
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-4 text-sm font-medium text-white/90">
            <span className="inline-flex items-center gap-1.5">
              <Calendar aria-hidden="true" className="h-4 w-4" />
              {event.event_date}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden="true" className="h-4 w-4" />
              {event.start_time}–{event.end_time}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden="true" className="h-4 w-4" />
              {event.venue}
            </span>
          </div>

          {hero.highlights.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {hero.highlights.map((item, idx) => (
                <li
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-xs"
                >
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {sections.map((section) => (
            <SectionRenderer
              key={section.id}
              section={section}
              primaryColor={theme.primaryColor}
              cardClass={cardClass}
              mutedTextClass={mutedTextClass}
              borderClass={borderClass}
            />
          ))}
          {bonusMediaSection}
        </div>

        <div className="lg:sticky lg:top-8 lg:self-start">
          {registrationCard}
        </div>
      </div>
    </div>
  );
}
