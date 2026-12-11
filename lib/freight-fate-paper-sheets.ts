// The fact sheets the paper's writers work from: one WriterSheet per piece
// that can be written for an edition, built from the plain articles
// (lib/freight-fate-paper-articles.ts).
//
// A sheet never holds a display name. Each {@driverId} marker becomes a tag
// such as [D1], and `drivers` maps the tags back. Nothing from On the dial or
// the back page goes on a sheet, so no radio station name reaches the model.
// Pure: the weekly job and the page both build sheets, and a stored piece
// prints only while its sheet's fingerprint still matches.
import { ALL_LINES } from "./freight-fate-invariants";
import {
  CARGO_LABELS,
  PAPER_PHRASES,
  renderPaperStory,
  weeksCovered,
  whenPhrase,
  type StoredPaperEdition,
} from "./freight-fate-paper";
import { buildPaperArticles, type PaperArticle, type PaperArticleKey } from "./freight-fate-paper-articles";
import { paperPeriodText } from "./freight-fate-paper-view";
import type { WriterSheet } from "./freight-fate-paper-writer";

export type PaperSheet = {
  sheet: WriterSheet;
  /** Tag to driver id, for every tag on the sheet. */
  drivers: Record<string, string>;
};

/** The pieces in the order they are written. */
export const PAPER_SHEET_ORDER: readonly PaperArticleKey[] = [
  "lead", "driver_of_the_week", "carrier_beat", "road_and_weather", "blotter", "opinion",
];

/** The opinion sheet holds at most this many facts, and is built only with at least the minimum. */
export const OPINION_MAX_FACTS = 20;
export const OPINION_MIN_FACTS = 4;
/** Stories from the records and freight sections the opinion sheet may take. */
export const OPINION_MAX_STORIES = 8;

const MARKER = /\{@([a-z0-9_-]+)\}/g;

/** Swaps markers for tags, numbering drivers in order of first mention. */
function tagger() {
  const drivers: Record<string, string> = {};
  const byDriver = new Map<string, string>();
  const tag = (text: string) => text.replace(MARKER, (_, driverId: string) => {
    let found = byDriver.get(driverId);
    if (!found) {
      found = `[D${byDriver.size + 1}]`;
      byDriver.set(driverId, found);
      drivers[found] = driverId;
    }
    return found;
  });
  return { tag, drivers, tags: () => [...byDriver.values()] };
}

function sheetOf(
  edition: StoredPaperEdition,
  article: PaperArticleKey,
  must: string[],
  may: string[],
  quotes: boolean,
): PaperSheet {
  const { tag, drivers, tags } = tagger();
  const taggedMust = must.map(tag);
  const taggedMay = may.map(tag);
  return {
    sheet: {
      article,
      issue: edition.issue,
      when: whenPhrase(weeksCovered(edition.periodStart, edition.periodEnd)),
      period: paperPeriodText(edition.periodStart, edition.periodEnd),
      must: taggedMust,
      may: taggedMay,
      tags: tags(),
      quotes,
    },
    drivers,
  };
}

function sentences(article: PaperArticle) {
  return article.paragraphs.flat();
}

/** A headline as a sentence, then its body when it has one. */
function storyFact(headline: string, body: string) {
  const head = headline.trim();
  const ended = /[.!?]$/.test(head) ? head : `${head}.`;
  return body.trim() ? `${ended} ${body.trim()}` : ended;
}

/**
 * The sheets for an edition, in PAPER_SHEET_ORDER. `names` holds the drivers
 * who are nameable now; only their keys matter, and no name reaches a sheet.
 */
export function buildPaperSheets(edition: StoredPaperEdition, names: ReadonlyMap<string, string>): PaperSheet[] {
  const articles = new Map(buildPaperArticles(edition, names).map((article) => [article.key, article]));
  const out: PaperSheet[] = [];

  const lead = articles.get("lead");
  if (lead) {
    // The lead may quote one made-up source when it covers a front-page
    // story; a lead of totals alone may not.
    const kinds = new Map(edition.stories.map((story) => [story.id, story.kind]));
    const coversStory = lead.absorbs.some((id) => kinds.get(id) !== "week_totals");
    out.push(sheetOf(edition, "lead", sentences(lead).map((s) => s.text), [], coversStory));
  }

  const feature = articles.get("driver_of_the_week");
  if (feature) {
    const all = sentences(feature);
    const must = all.filter((s, index) => index === 0 || s.required).map((s) => s.text);
    const may = all.filter((s, index) => index !== 0 && !s.required).map((s) => s.text);
    out.push(sheetOf(edition, "driver_of_the_week", must, may, false));
  }

  const carriers = articles.get("carrier_beat");
  if (carriers) {
    const all = sentences(carriers).map((s) => s.text);
    out.push(sheetOf(edition, "carrier_beat", all.slice(0, 1), all.slice(1), false));
  }

  for (const key of ["road_and_weather", "blotter"] as const) {
    const article = articles.get(key);
    if (article) out.push(sheetOf(edition, key, sentences(article).map((s) => s.text), [], false));
  }

  // From the Porch: Wendell's view of the week, from the plain articles and
  // the records and freight stories. No trouble story goes on it, and no
  // Blotter sentence that names a driver.
  const opinion: string[] = [];
  for (const key of ["lead", "road_and_weather", "blotter", "carrier_beat"] as const) {
    const article = articles.get(key);
    if (!article) continue;
    for (const { text } of sentences(article)) {
      if (key === "blotter" && /\{@/.test(text)) continue;
      opinion.push(text);
    }
  }
  const when = whenPhrase(weeksCovered(edition.periodStart, edition.periodEnd));
  const stories = edition.stories
    .map((story, index) => ({ story, index }))
    .filter(({ story }) => (story.section === "records" || story.section === "freight")
      && !story.kind.startsWith("trouble_"))
    .sort((a, b) => b.story.rank - a.story.rank || a.index - b.index)
    .flatMap(({ story }) => {
      const rendered = renderPaperStory(story, names, PAPER_PHRASES, when);
      return rendered ? [storyFact(rendered.headline, rendered.body)] : [];
    })
    .slice(0, OPINION_MAX_STORIES);
  opinion.push(...stories);
  const facts = opinion.slice(0, OPINION_MAX_FACTS);
  if (facts.length >= OPINION_MIN_FACTS) out.push(sheetOf(edition, "opinion", [], facts, false));

  return out;
}

const WORD = /[\p{L}\d]+(?:['-][\p{L}\d]+)*/gu;

let catalogWords: ReadonlySet<string> | null = null;

/**
 * Single words from every city, carrier, truck, cargo and achievement label
 * the paper loads: the `catalogWords` checkWriterPiece takes.
 */
export function paperCatalogWords(): ReadonlySet<string> {
  if (catalogWords) return catalogWords;
  const words = new Set<string>();
  const labels = [
    ALL_LINES.cityLabels, ALL_LINES.carrierLabels, ALL_LINES.truckLabels, CARGO_LABELS, ALL_LINES.achievementLabels,
  ];
  for (const record of labels) {
    for (const label of Object.values(record)) {
      for (const word of label.match(WORD) ?? []) words.add(word);
    }
  }
  catalogWords = words;
  return words;
}
