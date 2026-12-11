// What the paper's pages show, built from one rendered edition (the shape
// convex/freightFatePaper.ts renderEdition returns). No wording or catalog
// data is imported here: the server passes the chrome (masthead, table
// captions, the back page heading) in, so the owner's preview can build the
// same view in the browser. lib/freight-fate-paper-page.ts builds the chrome
// on the server.
import { formatPaperNumber, paperTextSegments, type PaperTextSegment } from "./freight-fate-paper-text";

export type PaperDriverName = { driverId: string; displayName: string };

export type PaperRenderedStory = {
  id: string;
  section: string;
  kind: string;
  headline: string;
  body: string;
  drivers: PaperDriverName[];
  link?: { href: string; label: string };
};

/** One plain article, as renderEdition returns it (lib/freight-fate-paper-articles.ts). */
export type PaperRenderedArticle = {
  key: string;
  section: string;
  /** Each paragraph's text, with {@driverId} markers. */
  paragraphs: string[];
  drivers: PaperDriverName[];
  /** Ids of the stories the article replaces on the page. */
  absorbs: string[];
  link?: { href: string; label: string };
  /** The writer's name, when a writer's piece prints in place of the plain article. */
  byline?: string;
  /** Only in the games admin's answer: how the writer's piece fared. */
  trial?: PaperTrial;
};

export type PaperTrial = {
  writer: string;
  state: "printed" | "failed" | "stale" | "pulled";
  /** The plain paragraphs, with {@driverId} markers, when a piece prints over them. */
  plain?: string[];
  reasons?: string[];
};

/** renderEdition's answer, as the site's reads return it. */
export type PaperEditionData = {
  issue: number;
  weekKey: string;
  periodStart: number;
  periodEnd: number;
  state: string;
  publishedAt: number | null;
  /** Section headings by key. The backend sends an object's keys sorted, so the order comes from the chrome. */
  sections: Record<string, string>;
  stories: PaperRenderedStory[];
  records: Array<{ record: string; label: string; value: number; driverId: string; displayName: string }>;
  standings: Array<{ carrierKey: string; carrier: string; drivers: number; loads: number; miles: number; onTimeRate?: number }>;
  backPage: Array<{ id: string; kind: string; kindLabel: string; title: string; body: string[] }>;
  sinceMonday: { weekKey: string; asOf: number; drivers: number; loads: number; miles: number; tons: number } | null;
  /** Absent from answers built before the standings existed. */
  standingsSoFar?: {
    periodStart: number;
    asOf: number;
    drivers: Array<{ driverId: string; displayName: string; miles: number; deliveries: number }>;
    carriers: Array<{ carrierKey: string; carrier: string; drivers: number; loads: number; miles: number; onTimeRate?: number }>;
  } | null;
  /** Absent from answers built before the articles existed: those draw as before. */
  articles?: PaperRenderedArticle[];
  /** Present when any writer's piece prints. */
  disclosure?: string;
  /** The heading the game's reader gives the disclosure. */
  disclosureTitle?: string;
  /** Only in the games admin's answer, while the writers are on. */
  writerMode?: string;
  /** Only in the games admin's answer: every piece that can be written now, and how it stands. */
  writerPieces?: Array<{ article: string; section: string; writer: string; state: string }>;
};

export type PaperIssueListing = {
  issue: number;
  weekKey: string;
  publishedAt: number | null;
  state: string;
  periodStart?: number | null;
  periodEnd?: number | null;
};

export type PaperTableSpec = { caption: string; columns: string[] };

/** The fixed words around an edition, read on the server from the wording files. */
export type PaperChrome = {
  masthead: string;
  /** Section keys in the order they print: the wording file's. */
  sectionOrder: string[];
  /** "Since Monday", followed on the page by the Monday's date. */
  sinceMondayHeading: string;
  backPageHeading: string;
  records: PaperTableSpec;
  standings: PaperTableSpec;
  /** The open period's leading drivers, under Since Monday. */
  driversSoFar: PaperTableSpec;
  /** The open period's carriers, under Since Monday. */
  carriersSoFar: PaperTableSpec;
};

export type PaperViewStory = {
  id: string;
  headline: PaperTextSegment[];
  /** Empty when the headline says it all: the story prints as its h3 alone. */
  body: PaperTextSegment[];
  link?: { href: string; label: string };
  /** New hires past NEW_HIRES_AS_LIST names: one link per driver, no body. */
  list?: PaperDriverName[];
};

export const NEW_HIRES_AS_LIST = 4;

/**
 * Sections of one-line stories about single drivers. They can run to a
 * hundred stories, so each prints as a list item rather than a heading:
 * moving by heading then goes section to section.
 */
export const LIST_SECTIONS: ReadonlySet<string> = new Set(["driver_news", "firsts", "road_report", "blotter", "achievements"]);

export type PaperViewTable = {
  id: string;
  caption: string;
  columns: string[];
  rows: Array<{
    /** A cell before the row header: the place in the standings. */
    lead?: string;
    header: PaperTextSegment;
    cells: Array<PaperTextSegment>;
  }>;
};

/** A section's article: paragraphs right after its heading, then the release notes link if any. */
export type PaperViewArticle = {
  paragraphs: PaperTextSegment[][];
  link?: { href: string; label: string };
  /** The writer's name, printed before the paragraphs. */
  byline?: string;
  /** The games admin's preview only. */
  trial?: {
    writer: string;
    state: PaperTrial["state"];
    plain?: PaperTextSegment[][];
    reasons?: string[];
  };
};

export type PaperViewSection = {
  key: string;
  heading: string;
  /** Printed before the section's table or stories. */
  article?: PaperViewArticle;
  stories: PaperViewStory[];
  table?: PaperViewTable;
  /** Since Monday's standings, after its paragraph. */
  tables?: PaperViewTable[];
  /** Each story prints as one list item ("Headline. Body.") instead of a heading. */
  asList?: boolean;
  paragraphs?: PaperTextSegment[][];
  /** A date the heading ends with: "Since Monday, November 23". */
  headingDay?: PaperDay;
  /** The "As of" day before the paragraph. */
  asOf?: PaperDay;
};

export type PaperDay = { iso: string; label: string };

export type PaperView = {
  masthead: string;
  issue: number;
  firstDay: PaperDay;
  lastDay: PaperDay;
  sections: PaperViewSection[];
  backPage: { heading: string; pieces: Array<{ id: string; title: string; body: string[] }> } | null;
  /** The line saying the writers are made up, when any writer's piece prints. */
  disclosure?: string;
  /** Its heading in the game's reader; the page prints none. */
  disclosureTitle?: string;
};

// --- Eastern dates ---

const EASTERN = "America/New_York";
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: EASTERN, year: "numeric", month: "2-digit", day: "2-digit" });
const longDay = new Intl.DateTimeFormat("en-US", { timeZone: EASTERN, dateStyle: "long" });
const weekdayMonthDay = new Intl.DateTimeFormat("en-US", { timeZone: EASTERN, weekday: "long", month: "long", day: "numeric" });

/** YYYY-MM-DD on an Eastern calendar. */
export function easternIsoDay(ms: number) {
  return isoDay.format(new Date(ms));
}

/** "November 16, 2026", Eastern. */
export function easternLongDay(ms: number) {
  return longDay.format(new Date(ms));
}

const DAY_MS = 24 * 60 * 60_000;
const dayParts = new Intl.DateTimeFormat("en-US", { timeZone: EASTERN, year: "numeric", month: "long", day: "numeric" });

function parts(ms: number) {
  const out: Record<string, string> = {};
  for (const part of dayParts.formatToParts(new Date(ms))) out[part.type] = part.value;
  return { month: out.month, day: out.day, year: out.year };
}

/**
 * The first and last day an edition covers, worded as one range:
 * "November 16" to "22, 2026", "October 26" to "November 1, 2026", or with
 * both years when the range crosses one. periodEnd is the instant the period
 * closed (midnight Eastern), so the last day is the day before it. Every place
 * that names an issue's days uses this, so the list and the issue agree.
 */
export function paperPeriodDays(periodStart: number, periodEnd: number): { firstDay: PaperDay; lastDay: PaperDay } {
  const last = periodEnd - 1;
  const a = parts(periodStart);
  const b = parts(last);
  const firstLabel = a.year !== b.year ? `${a.month} ${a.day}, ${a.year}` : `${a.month} ${a.day}`;
  const lastLabel = a.year === b.year && a.month === b.month ? `${b.day}, ${b.year}` : `${b.month} ${b.day}, ${b.year}`;
  return {
    firstDay: { iso: easternIsoDay(periodStart), label: firstLabel },
    lastDay: { iso: easternIsoDay(last), label: lastLabel },
  };
}

/** "November 16 to 22, 2026". */
export function paperPeriodText(periodStart: number, periodEnd: number) {
  const { firstDay, lastDay } = paperPeriodDays(periodStart, periodEnd);
  return `${firstDay.label} to ${lastDay.label}`;
}

/** A listing's period; one without its own (written before the list kept it) is its closed week. */
export function listingPeriod(listing: Pick<PaperIssueListing, "weekKey" | "periodStart" | "periodEnd">) {
  if (typeof listing.periodStart === "number" && typeof listing.periodEnd === "number") {
    return { periodStart: listing.periodStart, periodEnd: listing.periodEnd };
  }
  // weekKey is the closed week's Monday. Noon UTC is Monday on an Eastern
  // calendar, and the week's last day is six days on.
  const monday = Date.parse(`${listing.weekKey}T12:00:00Z`);
  return { periodStart: monday, periodEnd: monday + 6 * DAY_MS + 1 };
}

/** "Issue 11, November 9 to 15, 2026". */
export function paperIssueLabel(listing: Pick<PaperIssueListing, "issue" | "weekKey" | "periodStart" | "periodEnd">) {
  const { periodStart, periodEnd } = listingPeriod(listing);
  return `Issue ${listing.issue}, ${paperPeriodText(periodStart, periodEnd)}`;
}

/** The day an issue was published, else the day after its period closed, for the feed. */
export function paperIssueDay(listing: Pick<PaperIssueListing, "publishedAt" | "weekKey">): PaperDay {
  if (listing.publishedAt !== null) {
    return { iso: easternIsoDay(listing.publishedAt), label: easternLongDay(listing.publishedAt) };
  }
  const monday = Date.parse(`${listing.weekKey}T12:00:00Z`) + 7 * DAY_MS;
  return { iso: easternIsoDay(monday), label: easternLongDay(monday) };
}

// --- Wording the page owns ---

function counted(value: number, one: string, other: string) {
  return `${formatPaperNumber(value)} ${value === 1 ? one : other}`;
}

const RECORD_UNITS: Record<string, [string, string]> = {
  most_miles: ["mile", "miles"],
  most_deliveries: ["load", "loads"],
  best_on_time: ["load", "loads"],
  longest_haul: ["mile", "miles"],
  heaviest_load: ["pound", "pounds"],
  most_new_cities: ["city", "cities"],
};

/** A record's value with its unit: "4,210 miles". */
export function paperRecordResult(record: string, value: number) {
  const unit = RECORD_UNITS[record];
  return unit ? counted(value, unit[0], unit[1]) : formatPaperNumber(value);
}

/** "96.5%", or "Not recorded" when the carrier's rate is missing. */
export function paperOnTime(rate: number | undefined) {
  return rate === undefined ? "Not recorded" : `${formatPaperNumber(rate)}%`;
}

/** The open week so far, as one sentence, or null when nothing was delivered yet. */
export function sinceMondaySentence(brief: NonNullable<PaperEditionData["sinceMonday"]>) {
  if (brief.loads <= 0) return null;
  const drivers = brief.drivers === 1 ? "1 driver has" : `${formatPaperNumber(brief.drivers)} drivers have`;
  return `${drivers} delivered ${counted(brief.loads, "load", "loads")} and `
    + `${counted(brief.tons, "ton", "tons")} of freight over ${counted(brief.miles, "mile", "miles")}.`;
}

function monthDayOnly(ms: number) {
  const { month, day } = parts(ms);
  return `${month} ${day}`;
}

export function sinceMondayAsOf(asOf: number): PaperDay {
  return { iso: new Date(asOf).toISOString(), label: weekdayMonthDay.format(new Date(asOf)) };
}

/**
 * A carrier's row, in the order of the wording file's columns: Carrier,
 * Miles, Loads, Drivers on the road, On time.
 */
function carrierRow(row: PaperEditionData["standings"][number]): PaperViewTable["rows"][number] {
  return {
    header: { text: row.carrier },
    cells: [
      { text: formatPaperNumber(row.miles) },
      { text: formatPaperNumber(row.loads) },
      { text: formatPaperNumber(row.drivers) },
      { text: paperOnTime(row.onTimeRate) },
    ],
  };
}

/** A driver's place by miles: drivers on equal miles share it (1, 2, 2, 4). */
export function standingPlace(rows: Array<{ miles: number }>, row: { miles: number }) {
  return rows.findIndex((other) => other.miles === row.miles) + 1;
}

/**
 * The open period's standings, when they are about a period after the
 * edition's own and have a row. `sinceKey` is the Monday the section heading
 * names (null when the heading names the standings' own Monday); standings
 * that run from an earlier Monday (a skipped issue) give its date instead.
 */
export function standingsTables(edition: PaperEditionData, chrome: PaperChrome, sinceKey: string | null) {
  const standings = edition.standingsSoFar;
  if (!standings || standings.periodStart < edition.periodEnd) return [];
  // "since Monday" under a heading that names that Monday; the date itself
  // when the standings run from an earlier one.
  const since = sinceKey === null || easternIsoDay(standings.periodStart) === sinceKey
    ? " since Monday" : ` since ${monthDayOnly(standings.periodStart)}`;
  const tables: PaperViewTable[] = [];
  if (standings.drivers.length > 0) {
    tables.push({
      id: "paper-drivers-so-far-caption",
      caption: `${chrome.driversSoFar.caption}${since}`,
      columns: chrome.driversSoFar.columns,
      rows: standings.drivers.map((row) => ({
        lead: formatPaperNumber(standingPlace(standings.drivers, row)),
        header: { driverId: row.driverId, displayName: row.displayName },
        cells: [{ text: formatPaperNumber(row.miles) }, { text: formatPaperNumber(row.deliveries) }],
      })),
    });
  }
  if (standings.carriers.length > 0) {
    tables.push({
      id: "paper-carriers-so-far-caption",
      caption: `${chrome.carriersSoFar.caption}${since}`,
      columns: chrome.carriersSoFar.columns,
      rows: standings.carriers.map(carrierRow),
    });
  }
  return tables;
}

// --- Links ---

/**
 * A story's headline and body as segments, with each driver linked only the
 * first time the story names them. Later mentions are plain text, so a
 * reader tabbing through the page meets one link per driver per story.
 */
export function storySegments(story: Pick<PaperRenderedStory, "headline" | "body" | "drivers">) {
  const linked = new Set<string>();
  const once = (segments: PaperTextSegment[]) => segments.map((segment) => {
    if ("text" in segment) return segment;
    if (linked.has(segment.driverId)) return { text: segment.displayName };
    linked.add(segment.driverId);
    return segment;
  });
  return {
    headline: once(paperTextSegments(story.headline, story.drivers)),
    body: once(paperTextSegments(story.body, story.drivers)),
  };
}

export function paperIssueHref(issue: number) {
  return `/freight-fate/news/${issue}`;
}

export const PAPER_HREF = "/freight-fate/news";
export const PAPER_ARCHIVE_HREF = "/freight-fate/news/archive";
export const PAPER_PAGE_SIZE = 20;

/**
 * An article's paragraphs as segments, each driver linked only the first time
 * the article names them, across all its paragraphs.
 */
export function articleView(article: PaperRenderedArticle): PaperViewArticle {
  const linkedOnce = (texts: string[]) => {
    const linked = new Set<string>();
    return texts.map((text) => paperTextSegments(text, article.drivers).map((segment) => {
      if ("text" in segment) return segment;
      if (linked.has(segment.driverId)) return { text: segment.displayName };
      linked.add(segment.driverId);
      return segment;
    }));
  };
  const trial = article.trial;
  return {
    paragraphs: linkedOnce(article.paragraphs),
    ...(article.link ? { link: article.link } : {}),
    ...(article.byline ? { byline: article.byline } : {}),
    ...(trial ? {
      trial: {
        writer: trial.writer,
        state: trial.state,
        ...(trial.plain ? { plain: linkedOnce(trial.plain) } : {}),
        ...(trial.reasons ? { reasons: trial.reasons } : {}),
      },
    } : {}),
  };
}

// --- The view ---

function viewStory(story: PaperRenderedStory): PaperViewStory {
  if (story.kind === "new_hires" && story.drivers.length > NEW_HIRES_AS_LIST) {
    return { id: story.id, headline: storySegments(story).headline, body: [], list: story.drivers };
  }
  return { id: story.id, ...storySegments(story), ...(story.link ? { link: story.link } : {}) };
}

export function buildPaperView(
  edition: PaperEditionData,
  chrome: PaperChrome,
  options: { latest: boolean },
): PaperView {
  const sections: PaperViewSection[] = [];

  const brief = edition.sinceMonday;
  // The brief is about the open week, which is always after the week the
  // edition closed; a brief from the edition's own week is stale.
  const sentence = options.latest && brief && brief.weekKey > edition.weekKey ? sinceMondaySentence(brief) : null;
  const tables = options.latest ? standingsTables(edition, chrome, sentence ? brief!.weekKey : null) : [];
  if (sentence || tables.length > 0) {
    // Without the brief, the heading names the Monday the standings run from.
    const sinceKey = sentence ? brief!.weekKey : easternIsoDay(edition.standingsSoFar!.periodStart);
    const monday = Date.parse(`${sinceKey}T12:00:00Z`);
    sections.push({
      key: "since_monday", heading: chrome.sinceMondayHeading, stories: [],
      headingDay: { iso: sinceKey, label: monthDayOnly(monday) },
      asOf: sinceMondayAsOf(sentence ? brief!.asOf : edition.standingsSoFar!.asOf),
      paragraphs: [sentence ? [{ text: sentence }] : []],
      ...(tables.length > 0 ? { tables } : {}),
    });
  }

  // An article prints under its section's heading and takes the place of the
  // stories it covers. One article per section; a second is ignored.
  const articles = new Map<string, PaperViewArticle>();
  for (const article of edition.articles ?? []) {
    if (!articles.has(article.section)) articles.set(article.section, articleView(article));
  }
  const absorbed = new Set((edition.articles ?? []).flatMap((article) => article.absorbs));

  // Sections the chrome does not know yet go last, in the order they came.
  const order = [...chrome.sectionOrder, ...Object.keys(edition.sections).filter((key) => !chrome.sectionOrder.includes(key))];
  for (const key of order) {
    const heading = edition.sections[key];
    if (heading === undefined || key === "back_page") continue;
    const article = articles.get(key);
    const withArticle = article ? { article } : {};
    if (key === "records") {
      if (edition.records.length > 0) {
        sections.push({
          key, heading, stories: [],
          table: {
            id: "paper-records-caption",
            caption: chrome.records.caption,
            columns: chrome.records.columns,
            rows: edition.records.map((row) => ({
              header: { text: row.label },
              cells: [
                { driverId: row.driverId, displayName: row.displayName },
                { text: paperRecordResult(row.record, row.value) },
              ],
            })),
          },
        });
      }
      continue;
    }
    if (key === "carrier_standings") {
      if (edition.standings.length > 0 || article) {
        sections.push({
          key, heading, ...withArticle, stories: [],
          ...(edition.standings.length > 0 ? {
            table: {
              id: "paper-standings-caption",
              caption: chrome.standings.caption,
              columns: chrome.standings.columns,
              rows: edition.standings.map(carrierRow),
            },
          } : {}),
        });
      }
      continue;
    }
    const stories: PaperViewStory[] = edition.stories
      .filter((story) => story.section === key && !absorbed.has(story.id))
      .map((story) => viewStory(story));
    if (stories.length > 0 || article) {
      sections.push({ key, heading, ...withArticle, stories, ...(LIST_SECTIONS.has(key) ? { asList: true } : {}) });
    }
  }

  const { firstDay, lastDay } = paperPeriodDays(edition.periodStart, edition.periodEnd);
  return {
    masthead: chrome.masthead,
    issue: edition.issue,
    firstDay,
    lastDay,
    sections,
    backPage: edition.backPage.length > 0
      ? {
        heading: chrome.backPageHeading,
        pieces: edition.backPage.map((piece) => ({ id: piece.id, title: `${piece.kindLabel}: ${piece.title}`, body: piece.body })),
      }
      : null,
    ...(edition.disclosure ? { disclosure: edition.disclosure } : {}),
    ...(edition.disclosure && edition.disclosureTitle ? { disclosureTitle: edition.disclosureTitle } : {}),
  };
}

/** The headlines a feed item or a summary lists: the front page's, as plain text. */
export function frontPageHeadlines(edition: Pick<PaperEditionData, "stories">) {
  return edition.stories
    .filter((story) => story.section === "front_page")
    .map((story) => paperTextSegments(story.headline, story.drivers)
      .map((segment) => ("text" in segment ? segment.text : segment.displayName)).join(""));
}

/**
 * One page of the earlier-issues list: the published issues before `before`,
 * newest first, with links to the next page each way when there is one.
 */
export function earlierIssues(listings: PaperIssueListing[], before: number, size = PAPER_PAGE_SIZE) {
  const published = listings.filter((row) => row.state === "published").sort((a, b) => b.issue - a.issue);
  const older = published.filter((row) => row.issue < before);
  const page = older.slice(0, size);
  const latest = published[0]?.issue;
  return {
    issues: page.map((row) => ({ issue: row.issue, href: paperIssueHref(row.issue), label: paperIssueLabel(row) })),
    olderHref: older.length > size ? `${PAPER_ARCHIVE_HREF}?before=${page.at(-1)!.issue}` : null,
    // The page above this one. The top page lists the issues before the
    // latest, the way the latest edition's own list does.
    newerHref: latest !== undefined && before < latest
      ? `${PAPER_ARCHIVE_HREF}?before=${Math.min(before + size, latest)}` : null,
    range: page.length > 0 ? { newest: page[0].issue, oldest: page.at(-1)!.issue } : null,
  };
}
