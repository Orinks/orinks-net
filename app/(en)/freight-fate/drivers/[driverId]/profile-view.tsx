import { easternDateTime } from "@/lib/freight-fate-presence-text";
import { cache, type ReactNode } from "react";
import Link from "next/link";
import { FreightFateEventLink } from "@/components/FreightFateEventLink";
import { FreightFateHashFocus } from "@/components/FreightFateHashFocus";
import { freightFateCarrierHrefForName } from "@/lib/freight-fate-carriers";
import { gameWords, presenceLine, type GameWords } from "@/lib/freight-fate-drivers-i18n";
import { freightFateEventFragment } from "@/lib/freight-fate-fragments";
import { PageHeader } from "@/components/PageHeader";
import { getFreightFateDriverProfile, normalizeFreightFateDriverId } from "@/lib/freight-fate-online";
import { linkTo } from "@/lib/i18n/links";
import { langTag, type Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";
import { isTranslatedPage, languageAlternates, localeHref } from "@/lib/i18n/pages";
import type { Metadata } from "next";

export type ProfileSection = "overview" | "road-journal" | "achievements" | "places";
export type JournalCursor = { occurredAt: number; eventId: string };
export type AchievementCursor = { sortAt: number; achievementKey: string };
type Event = { _id: string; eventId: string; eventType: string; summary: string; occurredAt: number };
type Achievement = { _id: string; achievementKey: string; label: string; description?: string; category?: string; earnedAt: number };
type AccountAchievement = Omit<Achievement, "earnedAt"> & { earnedAt?: number };
type VisitedState = { state: string; cities: string[] };
type T = Translator<"ff-drivers">;
const inlineLinkClass = "font-semibold text-action underline";

/** The page's language for `Intl`: English pages keep the US forms they always had. */
function intlLang(t: T) {
  return t.locale === "en" ? "en-US" : langTag(t.locale);
}

function Time({ value, t }: { value: number; t: T }) {
  const visible = easternDateTime(intlLang(t), value);
  return <time dateTime={new Date(value).toISOString()}>{visible}</time>;
}

/** Text that stays English on a translated page, marked so. */
function English({ t, children }: { t: T; children: ReactNode }) {
  return t.locale === "en" ? <>{children}</> : <span lang="en">{children}</span>;
}

function href(t: T, path: string) {
  return localeHref(t.locale, path).href;
}

function ProfileNav({ driverId, section, t }: { driverId: string; section: ProfileSection; t: T }) {
  const root = `/freight-fate/drivers/${driverId}`;
  const links = [
    ["overview", root, t("profile.nav.overview")],
    ["road-journal", `${root}/road-journal`, t("profile.nav.roadJournal")],
    ["achievements", `${root}/achievements`, t("profile.nav.achievements")],
    ["places", `${root}/places`, t("profile.nav.places")],
  ] as const;
  return (
    <nav aria-label={t("profile.navLabel")} className="border-b border-line-strong pb-4">
      <ul className="flex flex-wrap gap-3">
        {links.map(([key, path, label]) => (
          <li className="min-w-0" key={key}>
            <Link
              aria-current={section === key ? "page" : undefined}
              className="inline-block min-h-11 max-w-full rounded border border-transparent px-3 py-2 font-semibold text-action underline [overflow-wrap:anywhere] aria-[current=page]:border-line-strong aria-[current=page]:bg-slate-100 aria-[current=page]:text-ink"
              href={href(t, path)}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function FactList({ facts }: { facts: Array<[label: string, value: ReactNode]> }) {
  return (
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {facts.map(([label, value]) => (
        <div className="min-w-0" key={label}>
          <dt className="font-semibold">{label}</dt>
          <dd className="[overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function wholeNumber(t: T, value: number) {
  return value.toLocaleString(intlLang(t), { maximumFractionDigits: 0 });
}

function dollars(t: T, value: number) {
  return t.plural("profile.dollars", value);
}

function percent(t: T, value: number) {
  return t.locale === "en"
    ? `${wholeNumber(t, value)}%`
    : new Intl.NumberFormat(intlLang(t), { style: "percent", maximumFractionDigits: 0 }).format(value / 100);
}

function joined(t: T, items: string[]) {
  return items.join(t("profile.listSeparator"));
}

function SafetyRecord({ t, record }: { t: T; record: {
  citations: number; seriousViolations: number; majorOffenses: number;
  outOfServiceOrders?: number; crashes?: number; cargoClaims?: number; preventableEquipmentDamage?: number;
  carrierTerminations: number; repossessions: number;
} }) {
  const parts = [
    t.plural("safety.citations", record.citations),
    t.plural("safety.serious", record.seriousViolations),
    t.plural("safety.major", record.majorOffenses),
    ...(record.outOfServiceOrders === undefined ? [] : [t.plural("safety.outOfService", record.outOfServiceOrders)]),
    ...(record.crashes === undefined ? [] : [t.plural("safety.crashes", record.crashes)]),
    ...(record.cargoClaims === undefined ? [] : [t.plural("safety.cargoClaims", record.cargoClaims)]),
    ...(record.preventableEquipmentDamage === undefined ? [] : [t.plural("safety.equipmentDamage", record.preventableEquipmentDamage)]),
    t.plural("safety.terminations", record.carrierTerminations),
    t.plural("safety.repossessions", record.repossessions),
  ];
  return <ul className="space-y-1">{parts.map((part) => <li key={part}>{part}</li>)}</ul>;
}

/** An achievement's name, description and group in the page's language.
 * A badge the game's words do not know keeps its English, marked. */
function achievementText(t: T, words: GameWords, item: { achievementKey: string; label: string; description?: string; category?: string }): {
  label: ReactNode; description?: ReactNode; category?: string; categoryEnglish?: boolean;
} {
  if (t.locale === "en") return { label: item.label, description: item.description, category: item.category };
  const translated = words.achievement(item.achievementKey);
  const category = item.category ? words.word("category", item.category) : null;
  return {
    label: translated?.label ?? <span lang="en">{item.label}</span>,
    description: item.description
      ? translated?.description ?? <span lang="en">{item.description}</span>
      : undefined,
    category: category ?? item.category,
    categoryEnglish: Boolean(item.category) && !category,
  };
}

// What the badge was for and the group it sits in, both from the game's own
// catalog. The description comes first, so a badge reads as name, then what
// it was for; the labelled category line keeps a bare group title from being
// heard as a second name. A profile served by an older backend carries
// neither, and then the item reads as it always did: the title and when it
// was earned.
function AchievementDetail({ t, item }: { t: T; item: { description?: ReactNode; category?: string; categoryEnglish?: boolean } }) {
  return (
    <>
      {item.description ? <p>{item.description}</p> : null}
      {item.category ? <p className="text-sm text-slate-600">{t.rich("profile.category", {
        label: (chunks) => <strong>{chunks}</strong>,
        value: (chunks) => (item.categoryEnglish ? <span lang="en">{chunks}</span> : chunks),
      }, { category: item.category })}</p> : null}
    </>
  );
}

// Each state is a heading, so a screen reader user can jump to one by name;
// its cities follow on one line. A snapshot projected before the list existed
// carries the counts without it, and fills in at the career's next backup.
function PlacesVisited({ t, snapshot }: { t: T; snapshot: { visitedPlaces?: VisitedState[]; citiesVisited?: number } | null }) {
  if (!snapshot) return <p>{t("profile.noCareer")}</p>;
  const places = snapshot.visitedPlaces;
  if (!places) {
    return snapshot.citiesVisited
      ? <p>{t("profile.placesLater")}</p>
      : <p>{t("profile.noDeliveries")}</p>;
  }
  if (!places.length) return <p>{t("profile.noDeliveries")}</p>;
  return (
    <ul className="space-y-4">
      {places.map((place) => (
        <li className="min-w-0 [overflow-wrap:anywhere]" key={place.state}>
          <h3 className="text-lg font-bold">{place.state}</h3>
          {place.cities.length ? <p>{joined(t, place.cities)}</p> : null}
        </li>
      ))}
    </ul>
  );
}

function achievementCountText(t: T, count: number) {
  return t.plural("profile.achievementCount", count);
}

// Every one of these pages reads the profile twice: once for the page title
// and once for the body. Memoizing per request makes that a single database
// read, and the title can no longer describe a different snapshot than the
// page under it. A paginated road journal still reads twice — its title is
// built without the cursor, so the two calls are genuinely different reads.
export const safeProfile = cache(async (
  driverId: string,
  cursor?: JournalCursor,
  achievementCursor?: AchievementCursor,
) => {
  try {
    return await getFreightFateDriverProfile(
      normalizeFreightFateDriverId(driverId), 20, cursor, achievementCursor,
    );
  } catch {
    return null;
  }
});

export function parseJournalCursor(value: string | undefined): JournalCursor | undefined {
  if (!value) return undefined;
  const separator = value.indexOf(":");
  if (separator < 1) return undefined;
  const occurredAt = Number(value.slice(0, separator));
  const eventId = value.slice(separator + 1);
  return Number.isSafeInteger(occurredAt) && eventId.length > 0 && eventId.length <= 96
    ? { occurredAt, eventId }
    : undefined;
}

export function parseAchievementCursor(value: string | undefined): AchievementCursor | undefined {
  if (!value) return undefined;
  const separator = value.indexOf(":");
  if (separator < 1) return undefined;
  const sortAt = Number(value.slice(0, separator));
  const achievementKey = value.slice(separator + 1);
  return Number.isSafeInteger(sortAt) && sortAt >= -1
    && achievementKey.length > 0 && achievementKey.length <= 96
    ? { sortAt, achievementKey }
    : undefined;
}

function Unavailable({ t }: { t: T }) {
  return <PageHeader title={t("profile.unavailable")} />;
}

/** The heading of a road-journal entry. English pages show the event type
 * as stored; a translated page names the three the site records and keeps
 * any other in English. */
function EventType({ t, type }: { t: T; type: string }) {
  const spoken = type.replaceAll("_", " ");
  if (t.locale === "en") return <>{spoken}</>;
  const key = `event.${type}` as Parameters<T>[0];
  const translated = t(key);
  return translated === key ? <span lang="en">{spoken}</span> : <>{translated}</>;
}

/** The employment line: rebuilt from the status and carrier on a translated
 * page, as stored on an English one. */
function employment(t: T, snapshot: { businessStatus?: string; businessIdentity?: string; employmentStatus?: string; carrierName?: string }): ReactNode {
  const stored = snapshot.businessIdentity ?? snapshot.employmentStatus;
  if (t.locale === "en" || !stored) return stored;
  const carrier = snapshot.carrierName;
  if (snapshot.businessIdentity && carrier && snapshot.businessIdentity.endsWith(carrier)) {
    if (snapshot.businessStatus === "company_driver") return t("profile.employment.companyFor", { carrier });
    if (snapshot.businessStatus === "leased_owner_operator") return t("profile.employment.leasedWith", { carrier });
  }
  const status = snapshot.businessIdentity ? snapshot.businessStatus : "owner_operator";
  const key = `profile.employment.${status}` as Parameters<T>[0];
  const translated = status ? t(key) : key;
  return translated === key ? <span lang="en">{stored}</span> : translated;
}

/** A game word on a translated page, or the stored English marked so. */
function word(t: T, words: GameWords, kind: Parameters<GameWords["word"]>[0], text: string): ReactNode {
  if (t.locale === "en") return text;
  return words.word(kind, text) ?? <span lang="en">{text}</span>;
}

function careerTitle(t: T, words: GameWords, title: string, level: number): ReactNode {
  if (t.locale !== "en" && title === `Level ${level} driver`) return t("profile.levelDriver", { level });
  return word(t, words, "title", title);
}

function tractor(t: T, words: GameWords, truck: string, assigned: boolean | undefined): ReactNode {
  if (t.locale === "en") {
    return `${truck}${assigned === true ? " (carrier-assigned)" : assigned === false ? " (owned)" : ""}`;
  }
  const name = words.word("truck", truck);
  if (name === null) return <span lang="en">{truck}</span>;
  return assigned === true ? t("profile.tractorAssigned", { truck: name })
    : assigned === false ? t("profile.tractorOwned", { truck: name })
      : name;
}

function OnDutyStatus({ t, presence }: { t: T; presence: { activity: string; detail: string; updatedAt: number } }) {
  const translated = presenceLine(t.locale, presence.activity, presence.detail);
  const english = `${presence.activity}. ${presence.detail}`;
  return t.rich("profile.statusOnDuty", {
    label: (chunks) => <strong>{chunks}</strong>,
    line: (chunks) => (t.locale !== "en" && translated === null ? <span lang="en">{chunks}</span> : chunks),
    time: () => <Time t={t} value={presence.updatedAt} />,
  }, { presence: translated ?? english, when: "" });
}

export async function DriverProfileView({ driverId: raw, section, cursor, achievementCursor, confirmed = false, locale = "en" }: {
  driverId: string; section: ProfileSection; cursor?: JournalCursor;
  achievementCursor?: AchievementCursor; confirmed?: boolean; locale?: Locale;
}) {
  const t = getTranslator(locale, "ff-drivers");
  const words = gameWords(locale);
  const profile = await safeProfile(raw, cursor, achievementCursor);
  if (!profile) return <Unavailable t={t} />;
  const { driver, snapshot } = profile;
  const root = `/freight-fate/drivers/${driver.driverId}`;
  const carrierHref = snapshot?.carrierName ? freightFateCarrierHrefForName(snapshot.carrierName) : undefined;
  const carrierLink = carrierHref && snapshot?.carrierName ? linkTo(locale, carrierHref, snapshot.carrierName) : undefined;
  // Its label is the game's word for the tier, or the English one marked
  // English when the game has none.
  const fleetLink = carrierHref && snapshot?.fleetTier ? linkTo(locale, carrierHref, String(words.word("fleet", snapshot.fleetTier) ?? snapshot.fleetTier)) : undefined;
  const rich = (key: Parameters<T>[0], path: string) => t.rich(key, {
    link: (chunks) => <Link className={inlineLinkClass} href={href(t, path)}>{chunks}</Link>,
  });
  return (
    <div className="min-w-0 space-y-8 [overflow-wrap:anywhere]">
      <PageHeader title={driver.displayName} />
      {confirmed ? <p className="rounded border border-line-strong bg-soft-green p-4">{t("profile.sharingOn")}</p> : null}
      <ProfileNav driverId={driver.driverId} section={section} t={t} />

      {section === "overview" ? (
        <>
          <section className="min-w-0 py-4">
            <h2 className="mb-4 text-2xl font-bold text-ink" id="career-heading">{t("profile.careerHeading")}</h2>
            {snapshot ? <FactList facts={[
              ...(snapshot.saveName ? [[t("profile.careerName"), snapshot.saveName] as [string, ReactNode]] : []),
              ...(snapshot.careerEnded ? [[t("profile.careerStatus"), t("profile.careerEnded")] as [string, ReactNode]] : []),
              ...(snapshot.businessIdentity || snapshot.employmentStatus ? [[t("profile.employment"), employment(t, snapshot)] as [string, ReactNode]] : []),
              ...(snapshot.carrierName ? [[t("profile.carrier"), carrierLink ? <Link className={inlineLinkClass} href={carrierLink.href} key="carrier">{carrierLink.label}</Link> : snapshot.carrierName] as [string, ReactNode]] : []),
              [t("profile.driverLevel"), snapshot.level.toLocaleString(intlLang(t))],
              [t("profile.careerTitle"), careerTitle(t, words, snapshot.careerTitle, snapshot.level)],
              ...(snapshot.truckName ? [[t("profile.tractor"), tractor(t, words, snapshot.truckName, snapshot.truckIsCarrierAssigned)] as [string, ReactNode]] : []),
              ...(snapshot.fleetTier ? [[t("profile.fleetTier"), fleetLink ? <FreightFateEventLink className={inlineLinkClass} fragment="equipment" href={fleetLink.href} key="fleet-tier">{fleetLink.english ? fleetLink.label : word(t, words, "fleet", snapshot.fleetTier)}</FreightFateEventLink> : word(t, words, "fleet", snapshot.fleetTier)] as [string, ReactNode]] : []),
            ]} /> : <p>{t("profile.noCareer")}</p>}
            {profile.presence
              ? <p className="mt-4"><OnDutyStatus presence={profile.presence} t={t} /></p>
              : <p className="mt-4">{t.rich("profile.statusOffDuty", { label: (chunks) => <strong>{chunks}</strong> })}</p>}
          </section>

          <section className="min-w-0 py-4">
            <h2 className="mb-4 text-2xl font-bold text-ink" id="resume-heading">{t("profile.resumeHeading")}</h2>
            {snapshot ? <FactList facts={[
              [t("profile.deliveries"), snapshot.deliveries.toLocaleString(intlLang(t))],
              [t("profile.miles"), wholeNumber(t, snapshot.milesDriven)],
              ...(snapshot.onTimeRate === undefined ? [] : [[t("profile.onTime"), percent(t, snapshot.onTimeRate)] as [string, ReactNode]]),
              ...(snapshot.damageFreeRate === undefined ? [] : [[t("profile.damageFree"), percent(t, snapshot.damageFreeRate)] as [string, ReactNode]]),
              ...(snapshot.safetyRecord ? [[t("profile.safetyRecord"), <SafetyRecord key="safety-record" record={snapshot.safetyRecord} t={t} />] as [string, ReactNode]] : []),
              ...(snapshot.statesVisited === undefined ? [] : [[t("profile.statesVisited"), snapshot.statesVisited.toLocaleString(intlLang(t))] as [string, ReactNode]]),
              ...(snapshot.citiesVisited === undefined ? [] : [[t("profile.citiesVisited"), snapshot.citiesVisited.toLocaleString(intlLang(t))] as [string, ReactNode]]),
              ...(snapshot.longestHaulMiles === undefined ? [] : [[t("profile.longestHaul"), t.plural("profile.longestHaulMiles", Math.round(snapshot.longestHaulMiles))] as [string, ReactNode]]),
              ...(snapshot.lifetimeEarnings === undefined ? [] : [[t("profile.earnings"), dollars(t, snapshot.lifetimeEarnings)] as [string, ReactNode]]),
              ...(snapshot.netWorth === undefined || snapshot.netWorthComplete !== true ? [] : [[t("profile.netWorth"), dollars(t, snapshot.netWorth)] as [string, ReactNode]]),
              [t("profile.reputation"), t("profile.reputationValue", { value: wholeNumber(t, snapshot.reputation) })],
              ...(snapshot.endorsements === undefined ? [] : [[t("profile.endorsements"), snapshot.endorsements.length
                ? (t.locale === "en"
                  ? joined(t, snapshot.endorsements)
                  : snapshot.endorsements.map((item: string, index: number) => <span key={item}>{index ? t("profile.listSeparator") : null}{word(t, words, "endorsement", item)}</span>))
                : t("profile.noneYet")] as [string, ReactNode]]),
            ]} /> : <p>{t("profile.noResume")}</p>}
          </section>

          <section className="min-w-0 py-4">
            <h2 className="mb-4 text-2xl font-bold text-ink" id="account-achievements-heading">{t("profile.achievementsHeading")}</h2>
            {profile.achievementCount ? <>
              <p>{achievementCountText(t, profile.achievementCount)}</p>
              <ul className="mt-4 space-y-4">
                {profile.recentAchievements.map((item: Achievement) => {
                  const text = achievementText(t, words, item);
                  return (
                  <li className="min-w-0 [overflow-wrap:anywhere]" key={item._id}>
                    <h3 className="font-bold">{text.label}</h3>
                    <AchievementDetail item={text} t={t} />
                    <p>{t.rich("profile.earned", { time: () => <Time t={t} value={item.earnedAt} /> }, { when: "" })}</p>
                  </li>);
                })}
              </ul>
              <p className="mt-4">{rich("profile.viewAllAchievements", `${root}/achievements`)}</p>
            </> : <p>{t("profile.noAchievements")}</p>}
          </section>

          <section className="min-w-0 py-4">
            <h2 className="mb-4 text-2xl font-bold text-ink" id="recent-journal-heading">{t("profile.journalHeading")}</h2>
            {profile.events.length ? <>
              <ul className="space-y-4">
                {profile.events.slice(0, 3).map((event: Event) => (
                  <li className="min-w-0 [overflow-wrap:anywhere]" key={event._id}>
                    <h3 className="font-bold capitalize"><EventType t={t} type={event.eventType} /></h3>
                    <p><English t={t}>{event.summary}</English></p>
                    <p className="text-slate-700"><Time t={t} value={event.occurredAt} /></p>
                  </li>
                ))}
              </ul>
              <p className="mt-4">{rich("profile.viewJournal", `${root}/road-journal`)}</p>
            </> : <p>{t("profile.noJournal")}</p>}
          </section>
        </>
      ) : null}

      {section === "road-journal" ? (
        <section className="py-4">
          <FreightFateHashFocus />
          <h2 className="mb-2 text-2xl font-bold text-ink" id="journal-heading">{t("profile.journalHeading")}</h2>
          <p>{t("profile.newestFirst")}</p>
          {profile.events.length ? (
            <ul className="mt-5 space-y-4">
              {profile.events.map((event: Event) => {
                const fragment = freightFateEventFragment(event.eventId);
                return (
                <li key={event._id}>
                  <article aria-labelledby={fragment} className="min-w-0 rounded border border-line-strong p-4 [overflow-wrap:anywhere]">
                    <h3 className="scroll-mt-6 text-lg font-bold capitalize" id={fragment} tabIndex={-1}><EventType t={t} type={event.eventType} /></h3>
                    <p><English t={t}>{event.summary}</English></p><p className="text-slate-700"><Time t={t} value={event.occurredAt} /></p>
                  </article>
                </li>);
              })}
            </ul>
          ) : <p>{t("profile.noJournal")}</p>}
          {cursor || profile.nextBefore ? (
          <nav aria-label={t("profile.journalPagination")} className="mt-6 flex flex-wrap gap-4">
            {cursor ? <Link href={href(t, `${root}/road-journal`)}>{t("profile.journalBack")}</Link> : null}
            {profile.nextBefore ? (
              <Link href={`${href(t, `${root}/road-journal`)}?before=${encodeURIComponent(`${profile.nextBefore.occurredAt}:${profile.nextBefore.eventId}`)}`}>{t("profile.journalOlder")}</Link>
            ) : null}
          </nav>
          ) : null}
        </section>
      ) : null}

      {section === "achievements" ? (
        <section className="py-4">
          <h2 className="mb-4 text-2xl font-bold text-ink" id="achievements-heading">{t("profile.achievementsHeading")}</h2>
          <p className="mb-4">{achievementCountText(t, profile.achievementCount)}</p>
          {profile.achievements.length ? (
            <ul className="space-y-4">
              {profile.achievements.map((item: AccountAchievement) => {
                const text = achievementText(t, words, item);
                return (
                <li className="min-w-0 rounded border border-line-strong p-4 [overflow-wrap:anywhere]" key={item._id}>
                  <h3 className="text-lg font-bold">{text.label}</h3>
                  <AchievementDetail item={text} t={t} />
                  <p>{item.earnedAt === undefined
                    ? t("profile.unlocked")
                    : t.rich("profile.unlockedEarned", { time: () => <Time t={t} value={item.earnedAt!} /> }, { when: "" })}</p>
                </li>);
              })}
            </ul>
          ) : <p>{t("profile.noAchievements")}</p>}
          {achievementCursor || profile.nextAchievementBefore ? (
            <nav aria-label={t("profile.achievementsPagination")} className="mt-6 flex flex-wrap gap-4">
              {achievementCursor ? <Link className={inlineLinkClass} href={href(t, `${root}/achievements`)}>{t("profile.achievementsBack")}</Link> : null}
              {profile.nextAchievementBefore ? (
                <Link className={inlineLinkClass} href={`${href(t, `${root}/achievements`)}?before=${encodeURIComponent(`${profile.nextAchievementBefore.sortAt}:${profile.nextAchievementBefore.achievementKey}`)}`}>{t("profile.achievementsOlder")}</Link>
              ) : null}
            </nav>
          ) : null}
        </section>
      ) : null}

      {section === "places" ? (
        <section className="py-4">
          <h2 className="mb-4 text-2xl font-bold text-ink" id="places-heading">{t("profile.placesHeading")}</h2>
          <PlacesVisited snapshot={snapshot} t={t} />
        </section>
      ) : null}

      <p>{t.rich("profile.viewAllUpdates", { link: (chunks) => <Link href={href(t, "/freight-fate/updates")}>{chunks}</Link> })}</p>
    </div>
  );
}

const SECTION_PATHS: Record<ProfileSection, string> = {
  overview: "",
  "road-journal": "/road-journal",
  achievements: "/achievements",
  places: "/places",
};

const SECTION_TITLES = {
  overview: "profile.metaTitle",
  "road-journal": "profile.metaJournal",
  achievements: "profile.metaAchievements",
  places: "profile.metaPlaces",
} as const;

/**
 * The title and language alternates of a profile page. An unavailable
 * profile gets the same bare title in every case and no alternates, so the
 * page says nothing about whether the driver exists.
 */
export async function profileMetadata(driverId: string, section: ProfileSection, locale: Locale = "en"): Promise<Metadata> {
  const t = getTranslator(locale, "ff-drivers");
  const profile = await safeProfile(driverId);
  if (!profile) return { title: t("profile.unavailable") };
  const path = `/freight-fate/drivers/${profile.driver.driverId}${SECTION_PATHS[section]}`;
  return {
    title: t(SECTION_TITLES[section], { name: profile.driver.displayName }),
    ...(isTranslatedPage(path) ? { alternates: languageAlternates(path) } : {}),
  };
}
