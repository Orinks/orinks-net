// The Mile Marker's plain articles: short paragraphs built from sentence
// templates (data/freight-fate-paper-articles.json), with no AI. They print
// under a section's heading, in place of the one-line stories they cover.
// Later work puts AI writers on top; these stay as the fallback.
//
// Plan: /mnt/project-files/newspaper/articles-proposal.md (2026-12-10).
//
// Like stories, articles are never stored as text. They are built on every
// read from the stored edition and the drivers who are nameable now, so a
// driver who turns Profile sharing off leaves the articles too. Sentences
// hold `{@driverId}` markers, never a display name.
import articlesData from "../data/freight-fate-paper-articles.json";
import { ALL_LINES } from "./freight-fate-invariants";
import {
  KIND_SLOTS,
  PAPER_PHRASES,
  RELEASE_VERSION,
  WHEN_SLOT,
  driverMarker,
  factResolves,
  fnv1a,
  releaseNotesHref,
  renderPaperEdition,
  renderPaperStory,
  slotText,
  weeksCovered,
  whenPhrase,
  type FactValue,
  type PaperStory,
  type SlotType,
  type StoredPaperEdition,
} from "./freight-fate-paper";

export type PaperArticleKey =
  | "lead" | "driver_of_the_week" | "carrier_beat" | "road_and_weather" | "blotter" | "opinion";

/**
 * One sentence. `text` holds {@driverId} markers, never a display name.
 * `required` marks a sentence that stands in for a story the page no longer
 * prints: every sentence of the lead, Road and weather and the Blotter, and
 * the Driver of the week's Driver news beats.
 */
export type PaperArticleSentence = { text: string; required: boolean };

export type PaperArticle = {
  key: PaperArticleKey;
  section: string;
  paragraphs: PaperArticleSentence[][];
  /** Every driver the article names, in order of first mention. */
  driverIds: string[];
  /** Ids of the stories this article replaces on the page. */
  absorbs: string[];
  /** The release notes link, when the lead covers a game_release story. */
  link?: { href: string; label: string };
};

/** What renderPaperEditionWithArticles puts in the edition's answer. */
export type RenderedArticle = {
  key: PaperArticleKey;
  section: string;
  paragraphs: string[];
  drivers: Array<{ driverId: string; displayName: string }>;
  absorbs: string[];
  link?: { href: string; label: string };
  /** The writer's name, when a writer's piece prints in place of the plain article. */
  byline?: string;
  /** Only in the games admin's answer. */
  trial?: {
    writer: string;
    state: "printed" | "failed" | "stale" | "pulled";
    /** The plain paragraphs, when a piece prints over them. */
    plain?: string[];
    /** For "failed". */
    reasons?: string[];
  };
};

/** The Driver of the week, as the weekly job stored it on the edition. */
export type PaperFeature = NonNullable<StoredPaperEdition["feature"]>;

// --- The bank ---

type Beat = { variants?: string[]; by?: string; one?: string; other?: string; needs?: string[] };
type ArticleSpec = { section: string; paragraphs?: string[][]; beats: Record<string, Beat> };
export type PaperArticleBank = {
  version: number;
  story_sentences: Record<string, Beat>;
  articles: Record<string, ArticleSpec>;
};

/** The articles A1 builds. "opinion" has no plain version. */
type PlainArticleKey = Exclude<PaperArticleKey, "opinion">;

const n = "number" as const;

/** Every slot the builder can fill, per article. A sentence may name no other. */
const ARTICLE_SLOTS: Record<PlainArticleKey, Record<string, SlotType>> = {
  lead: { drivers: n, loads: n, miles: n, firsts: n },
  driver_of_the_week: {
    driver: "driver", miles: n, deliveries: n, carrier: "carrier", on_time: n,
    longest_miles: n, longest_cargo: "cargo", longest_origin: "city", longest_destination: "city",
    heaviest_weight: n, heaviest_cargo: "cargo",
    firsts: n, first_city_a: "city", new_cities: n,
    rare_count: n, rare_achievement: "achievement", rare_holders: n,
    title: "title", level: n, promo_carrier: "carrier",
    mile_mark: n, delivery_mark: n, states_mark: n,
    endorsement: "endorsement", truck: "truck", lease_carrier: "carrier",
  },
  carrier_beat: {
    first: "carrier", first_miles: n, first_loads: n, first_drivers: n,
    second: "carrier", second_miles: n, margin: n,
    third: "carrier", margin_third: n,
    loads_leader: "carrier", loads_leader_loads: n,
    on_time_leader: "carrier", on_time_rate: n, on_time_floor: n,
  },
  road_and_weather: { weather: "weather", weather_loads: n, chain: n, zones: n, scales: n, inspections: n },
  blotter: { citations: n, out_of_service: n, crashes: n, claims: n, top_driver: "driver", top_count: n },
};

/** Every flag the builder sets, per article. A `needs` list may name no other. */
const ARTICLE_FLAGS: Record<PlainArticleKey, readonly string[]> = {
  lead: [],
  driver_of_the_week: ["holds_most_miles", "holds_most_deliveries", "no_firsts", "got_own_authority"],
  carrier_beat: ["single_carrier", "several_carriers"],
  road_and_weather: ["zones_only", "scales_only"],
  blotter: [],
};

/** The lead is laid out in code, from these beats. */
const LEAD_BEATS = ["totals_open", "totals_after", "firsts"];

/** A slot, or a plural form: {slot} or {slot|singular|plural}. */
const SLOT = /\{([a-z_]+)(?:\|([^{}|]*)\|([^{}|]*))?\}/g;

function sentenceSlots(text: string) {
  return [...text.matchAll(SLOT)].map((match) => ({ slot: match[1], plural: match[2] !== undefined }));
}

function beatSentences(beat: Beat) {
  return beat.variants ?? [beat.one, beat.other].filter((text): text is string => typeof text === "string");
}

/** Throws on a bank the builder could not fill. Run at build and in the tests. */
export function validatePaperArticles(raw: unknown): PaperArticleBank {
  const data = raw as PaperArticleBank;
  const fail = (message: string): never => {
    throw new Error(`freight-fate-paper-articles.json: ${message}`);
  };
  if (!data || typeof data !== "object" || !data.story_sentences || !data.articles) {
    fail("needs story_sentences and articles");
  }
  const checkBeat = (where: string, beat: Beat, slots: Record<string, SlotType>, flags: readonly string[]) => {
    if (!beat || typeof beat !== "object") fail(`${where} is not a beat`);
    if (beat.variants !== undefined) {
      if (beat.by !== undefined || beat.one !== undefined || beat.other !== undefined) {
        fail(`${where} has both variants and by/one/other`);
      }
      if (!Array.isArray(beat.variants) || beat.variants.length === 0) fail(`${where} has no variants`);
    } else {
      if (typeof beat.by !== "string" || typeof beat.one !== "string" || typeof beat.other !== "string") {
        fail(`${where} needs variants, or by with one and other`);
      }
      if (slots[beat.by!] !== "number") fail(`${where} picks by "${beat.by}", which is not a number slot`);
    }
    for (const flag of beat.needs ?? []) {
      if (!flags.includes(flag)) fail(`${where} needs the flag "${flag}", which the builder never sets`);
    }
    for (const text of beatSentences(beat)) {
      if (typeof text !== "string" || !text.trim()) fail(`${where} has an empty sentence`);
      for (const { slot, plural } of sentenceSlots(text)) {
        if (slot === WHEN_SLOT) {
          if (plural) fail(`${where} gives {when} a plural form`);
          continue;
        }
        const type = slots[slot];
        if (!type) fail(`${where} names the slot "${slot}", which it cannot have`);
        if (plural && type !== "number") fail(`${where} gives "${slot}" a plural form, but it is not a number`);
      }
      if (/[{}]/.test(text.replace(SLOT, ""))) fail(`${where} has a stray brace`);
    }
  };

  for (const [kind, beat] of Object.entries(data.story_sentences)) {
    const slots = KIND_SLOTS[kind];
    if (!slots) fail(`story_sentences names a kind the paper cannot build: "${kind}"`);
    checkBeat(`story sentence "${kind}"`, beat, slots, []);
  }

  const keys = Object.keys(ARTICLE_SLOTS) as PlainArticleKey[];
  for (const key of Object.keys(data.articles)) {
    if (!keys.includes(key as PlainArticleKey)) fail(`names an article the builder cannot build: "${key}"`);
  }
  for (const key of keys) {
    const spec = data.articles[key];
    if (!spec) fail(`has no article "${key}"`);
    if (!Object.hasOwn(PAPER_PHRASES.sections, spec.section)) {
      fail(`article "${key}" is in an unknown section "${spec.section}"`);
    }
    if (!spec.beats || typeof spec.beats !== "object") fail(`article "${key}" has no beats`);
    for (const [name, beat] of Object.entries(spec.beats)) {
      checkBeat(`article "${key}" beat "${name}"`, beat, ARTICLE_SLOTS[key], ARTICLE_FLAGS[key]);
    }
    if (key === "lead") {
      for (const name of LEAD_BEATS) if (!spec.beats[name]) fail(`article "lead" has no beat "${name}"`);
      continue;
    }
    if (!Array.isArray(spec.paragraphs) || spec.paragraphs.length === 0) fail(`article "${key}" has no paragraphs`);
    for (const paragraph of spec.paragraphs!) {
      if (!Array.isArray(paragraph) || paragraph.length === 0) fail(`article "${key}" has an empty paragraph`);
      for (const name of paragraph) {
        if (!spec.beats[name]) fail(`article "${key}" lists the beat "${name}", which it does not have`);
      }
    }
  }
  return data;
}

export const PAPER_ARTICLES = validatePaperArticles(articlesData);

// --- Filling sentences ---

/** What one article knows: slot values (a driver slot holds a driver id) and flags. */
type ArticleFacts = { types: Record<string, SlotType>; values: Record<string, FactValue>; flags: Set<string> };

function hasSlot(facts: ArticleFacts, slot: string) {
  if (slot === WHEN_SLOT) return true;
  const type = facts.types[slot];
  const value = facts.values[slot];
  if (!type || value === undefined) return false;
  return type === "driver" ? typeof value === "string" && value !== "" : factResolves(type, value);
}

function canFill(text: string, facts: ArticleFacts) {
  return sentenceSlots(text).every(({ slot }) => hasSlot(facts, slot));
}

function fill(text: string, facts: ArticleFacts, when: string) {
  return text.replace(SLOT, (_, slot: string, singular?: string, plural?: string) => {
    if (slot === WHEN_SLOT) return when;
    const value = facts.values[slot];
    if (singular !== undefined) return value === 1 ? singular : plural!;
    const type = facts.types[slot];
    if (type === "driver") return driverMarker(value as string);
    return slotText(type, value, []);
  });
}

/** One beat's sentence, or null when its facts or flags are missing. */
function beatSentence(beat: Beat, facts: ArticleFacts, when: string, seed: string) {
  if ((beat.needs ?? []).some((flag) => !facts.flags.has(flag))) return null;
  if (beat.by !== undefined) {
    const count = facts.values[beat.by];
    if (typeof count !== "number" || !hasSlot(facts, beat.by)) return null;
    const text = count === 1 ? beat.one! : beat.other!;
    return canFill(text, facts) ? fill(text, facts, when) : null;
  }
  const usable = (beat.variants ?? []).filter((text) => canFill(text, facts));
  if (usable.length === 0) return null;
  return fill(usable[fnv1a(seed) % usable.length], facts, when);
}

const MARKER = /\{@([a-z0-9_-]+)\}/g;

function articleOf(
  key: PlainArticleKey,
  section: string,
  paragraphs: PaperArticleSentence[][],
  absorbs: string[],
  link?: PaperArticle["link"],
): PaperArticle | null {
  const kept = paragraphs.filter((paragraph) => paragraph.length > 0);
  if (kept.length === 0) return null;
  const driverIds: string[] = [];
  for (const { text } of kept.flat()) {
    for (const match of text.matchAll(MARKER)) if (!driverIds.includes(match[1])) driverIds.push(match[1]);
  }
  return {
    key,
    section,
    paragraphs: kept,
    driverIds,
    absorbs,
    ...(link ? { link } : {}),
  };
}

/** Every sentence required: the lead, Road and weather and the Blotter stand in for stories. */
function allRequired(paragraphs: string[][]): PaperArticleSentence[][] {
  return paragraphs.map((paragraph) => paragraph.map((text) => ({ text, required: true })));
}

/**
 * Lays out an article with a `paragraphs` list, at most `cap` sentences a
 * paragraph, as the beats that printed and their sentences.
 */
function laidOut(
  key: PlainArticleKey,
  facts: ArticleFacts,
  context: BuildContext,
  cap = Infinity,
) {
  const spec = context.bank.articles[key];
  return (spec.paragraphs ?? []).map((names) => {
    const sentences: Array<{ beat: string; text: string }> = [];
    for (const name of names) {
      if (sentences.length >= cap) break;
      const text = beatSentence(spec.beats[name], facts, context.when, `${context.issue}:${key}:${name}`);
      if (text) sentences.push({ beat: name, text });
    }
    return sentences;
  });
}

function textsOf(paragraphs: Array<Array<{ text: string }>>) {
  return paragraphs.map((paragraph) => paragraph.map((sentence) => sentence.text));
}

type BuildContext = {
  bank: PaperArticleBank;
  issue: number;
  when: string;
  /** The stories that print now, in stored order. */
  stories: PaperStory[];
};

function factsOf(key: PlainArticleKey, values: Record<string, FactValue>, flags: string[] = []): ArticleFacts {
  return { types: ARTICLE_SLOTS[key], values, flags: new Set(flags) };
}

function firstOfKind(stories: PaperStory[], kind: string) {
  return stories.find((story) => story.kind === kind);
}

function count(story: PaperStory | undefined, fact = "count") {
  const value = story?.facts[fact];
  return typeof value === "number" ? value : undefined;
}

// --- The articles ---

function buildLead(context: BuildContext): PaperArticle | null {
  const spec = context.bank.articles.lead;
  const lead = context.stories.filter((story) => story.section === "front_page" && context.bank.story_sentences[story.kind]);
  const sentences: Array<{ story: PaperStory; text: string }> = [];
  for (const story of lead) {
    const facts: ArticleFacts = {
      types: KIND_SLOTS[story.kind],
      values: { ...story.facts, ...(story.driverIds[0] ? { driver: story.driverIds[0] } : {}) },
      flags: new Set(),
    };
    const text = beatSentence(context.bank.story_sentences[story.kind], facts, context.when,
      `${context.issue}:lead:${story.kind}`);
    if (text) sentences.push({ story, text });
  }
  const totals = context.stories.find((story) => story.kind === "week_totals");
  if (sentences.length === 0 && !totals) return null;
  const firsts = context.stories.filter((story) => story.kind === "first_into_city").length;
  const values: Record<string, FactValue> = {
    ...(totals ? { drivers: totals.facts.drivers, loads: totals.facts.loads, miles: totals.facts.miles } : {}),
    ...(firsts > 0 ? { firsts } : {}),
  };
  const facts = factsOf("lead", values);
  const beat = (name: string) => beatSentence(spec.beats[name], facts, context.when, `${context.issue}:lead:${name}`);
  const closing = [beat(sentences.length > 0 ? "totals_after" : "totals_open"), beat("firsts")]
    .filter((text): text is string => text !== null);
  const paragraphs = sentences.length > 0
    ? [[sentences[0].text], sentences.slice(1).map((row) => row.text), closing]
    : [closing];
  const release = sentences.map((row) => row.story).find((story) => story.kind === "game_release");
  const version = release?.facts.version;
  const link = typeof version === "string" && RELEASE_VERSION.test(version)
    ? { href: releaseNotesHref(version), label: `Release notes for Freight Fate ${version}` }
    : undefined;
  const absorbs = [...sentences.map((row) => row.story.id), ...(totals ? [totals.id] : [])];
  return articleOf("lead", spec.section, allRequired(paragraphs), absorbs, link);
}

/** A driver of the week paragraph holds at most this many sentences. */
export const FEATURE_SENTENCES_PER_PARAGRAPH = 4;

function buildDriverOfTheWeek(
  context: BuildContext,
  feature: PaperFeature | undefined,
  names: ReadonlyMap<string, string>,
): PaperArticle | null {
  if (!feature || !names.has(feature.driverId)) return null;
  const spec = context.bank.articles.driver_of_the_week;
  const mine = context.stories.filter((story) => story.driverIds.length === 1 && story.driverIds[0] === feature.driverId);
  const own = (kind: string) => firstOfKind(mine, kind);
  const values: Record<string, FactValue> = {
    driver: feature.driverId, miles: feature.miles, deliveries: feature.deliveries,
  };
  const flags: string[] = [];
  const set = (slot: string, value: FactValue | undefined) => {
    if (value !== undefined) values[slot] = value;
  };
  set("carrier", feature.carrierKey);
  if (own("most_miles") || own("record_week_miles")) flags.push("holds_most_miles");
  if (own("most_deliveries")) flags.push("holds_most_deliveries");
  set("on_time", count(own("best_on_time")));
  const longest = own("longest_haul");
  if (longest) {
    set("longest_miles", longest.facts.miles);
    set("longest_cargo", longest.facts.cargo);
    set("longest_origin", longest.facts.origin);
    set("longest_destination", longest.facts.destination);
  }
  const heaviest = own("heaviest_load");
  if (heaviest) {
    set("heaviest_weight", heaviest.facts.weight);
    set("heaviest_cargo", heaviest.facts.cargo);
  }
  const cityLabel = (story: PaperStory) => ALL_LINES.cityLabels[story.facts.city as string] ?? "";
  const firsts = mine.filter((story) => story.kind === "first_into_city")
    .sort((a, b) => (count(b, "miles") ?? 0) - (count(a, "miles") ?? 0) || cityLabel(a).localeCompare(cityLabel(b)));
  if (firsts.length > 0) {
    values.firsts = firsts.length;
    set("first_city_a", firsts[0].facts.city);
  } else {
    flags.push("no_firsts");
  }
  if (feature.newCities >= 1) values.new_cities = feature.newCities;
  const achievementLabel = (story: PaperStory) => ALL_LINES.achievementLabels[story.facts.achievement as string] ?? "";
  const rare = mine.filter((story) => story.kind === "rare_achievement")
    .sort((a, b) => (count(a, "holders") ?? 0) - (count(b, "holders") ?? 0)
      || achievementLabel(a).localeCompare(achievementLabel(b)));
  if (rare.length > 0) {
    values.rare_count = rare.length;
    set("rare_achievement", rare[0].facts.achievement);
    set("rare_holders", rare[0].facts.holders);
  }
  const promotion = own("promotion");
  if (promotion) {
    set("title", promotion.facts.title);
    set("level", promotion.facts.level);
    set("promo_carrier", promotion.facts.carrier);
  }
  set("mile_mark", own("mile_club")?.facts.mark);
  set("delivery_mark", own("delivery_club")?.facts.mark);
  set("states_mark", own("states_mark")?.facts.mark);
  const endorsementLabel = (story: PaperStory) => slotText("endorsement", story.facts.endorsement, []) ?? "";
  const endorsement = mine.filter((story) => story.kind === "endorsement")
    .sort((a, b) => endorsementLabel(a).localeCompare(endorsementLabel(b)))[0];
  set("endorsement", endorsement?.facts.endorsement);
  set("truck", own("new_truck_owned")?.facts.truck);
  set("lease_carrier", own("leased_on")?.facts.carrier);
  if (own("own_authority")) flags.push("got_own_authority");

  // A beat that tells a Driver news story stands in for it, so the story
  // leaves Driver news (director, 2026-12-11). Records rows, firsts and rare
  // achievements stay where they are.
  const standsIn: Record<string, PaperStory | undefined> = {
    promotion,
    mile_mark: own("mile_club"),
    delivery_mark: own("delivery_club"),
    states_mark: own("states_mark"),
    endorsement,
    truck: own("new_truck_owned"),
    leased_on: own("leased_on"),
  };

  const facts = factsOf("driver_of_the_week", values, flags);
  const week = beatSentence(spec.beats.week, facts, context.when, `${context.issue}:driver_of_the_week:week`);
  if (!week) return null;
  const laid = laidOut("driver_of_the_week", facts, context, FEATURE_SENTENCES_PER_PARAGRAPH);
  const absorbs = laid.flat().flatMap(({ beat }) => (standsIn[beat] ? [standsIn[beat].id] : []));
  const paragraphs = laid.map((paragraph) => paragraph.map(({ beat, text }) => ({ text, required: standsIn[beat] !== undefined })));
  return articleOf("driver_of_the_week", spec.section, paragraphs, absorbs);
}

/** The carrier beat names an on-time leader only among carriers with this many loads. */
export const CARRIER_ON_TIME_MIN_LOADS = 10;

function buildCarrierBeat(context: BuildContext, standings: StoredPaperEdition["standings"]): PaperArticle | null {
  const rows = standings.filter((row) => Object.hasOwn(ALL_LINES.carrierLabels, row.carrierKey));
  if (rows.length === 0) return null;
  const values: Record<string, FactValue> = {
    first: rows[0].carrierKey, first_miles: rows[0].miles, first_loads: rows[0].loads,
  };
  const flags: string[] = [];
  if (rows.length === 1) {
    flags.push("single_carrier");
  } else {
    flags.push("several_carriers");
    Object.assign(values, {
      first_drivers: rows[0].drivers,
      second: rows[1].carrierKey,
      second_miles: rows[1].miles,
      margin: rows[0].miles - rows[1].miles,
    });
    if (rows.length >= 3 && (rows[1].miles - rows[2].miles) * 10 <= rows[1].miles) {
      values.third = rows[2].carrierKey;
      values.margin_third = rows[1].miles - rows[2].miles;
    }
    const loadsLeader = [...rows].sort((a, b) => b.loads - a.loads || a.carrierKey.localeCompare(b.carrierKey))[0];
    if (loadsLeader !== rows[0]) {
      values.loads_leader = loadsLeader.carrierKey;
      values.loads_leader_loads = loadsLeader.loads;
    }
  }
  const qualified = rows.filter((row) => row.loads >= CARRIER_ON_TIME_MIN_LOADS && row.onTimeRate !== undefined);
  if (qualified.length >= 2) {
    const leader = [...qualified].sort((a, b) => b.onTimeRate! - a.onTimeRate! || b.loads - a.loads
      || a.carrierKey.localeCompare(b.carrierKey))[0];
    Object.assign(values, {
      on_time_leader: leader.carrierKey, on_time_rate: leader.onTimeRate!, on_time_floor: CARRIER_ON_TIME_MIN_LOADS,
    });
  }
  const facts = factsOf("carrier_beat", values, flags);
  const spec = context.bank.articles.carrier_beat;
  const paragraphs = textsOf(laidOut("carrier_beat", facts, context))
    .map((paragraph) => paragraph.map((text) => ({ text, required: false })));
  return articleOf("carrier_beat", spec.section, paragraphs, []);
}

function buildRoadAndWeather(context: BuildContext): PaperArticle | null {
  const story = (kind: string) => firstOfKind(context.stories, kind);
  const weather = story("road_weather");
  const chain = story("road_chain_law");
  const zones = story("road_work_zones");
  const scales = story("road_scales");
  const inspections = story("road_inspections");
  const used = [weather, chain, zones, scales, inspections].filter((row) => row !== undefined);
  if (used.length === 0) return null;
  const values: Record<string, FactValue> = {};
  if (weather) {
    values.weather = weather.facts.weather;
    values.weather_loads = weather.facts.count;
  }
  const put = (slot: string, row: PaperStory | undefined) => {
    const value = count(row);
    if (value !== undefined) values[slot] = value;
  };
  put("chain", chain);
  put("zones", zones);
  put("scales", scales);
  put("inspections", inspections);
  const flags = [
    ...(zones && !scales ? ["zones_only"] : []),
    ...(scales && !zones ? ["scales_only"] : []),
  ];
  const facts = factsOf("road_and_weather", values, flags);
  const spec = context.bank.articles.road_and_weather;
  return articleOf("road_and_weather", spec.section, allRequired(textsOf(laidOut("road_and_weather", facts, context))),
    used.map((row) => row.id));
}

function buildBlotter(context: BuildContext): PaperArticle | null {
  const story = (kind: string) => firstOfKind(context.stories, kind);
  const citations = story("blotter_citations");
  const outOfService = story("blotter_out_of_service");
  const crashes = story("blotter_crashes");
  const claims = story("blotter_cargo_claims");
  const used = [citations, outOfService, crashes, claims].filter((row) => row !== undefined);
  if (used.length === 0) return null;
  const values: Record<string, FactValue> = {};
  const put = (slot: string, row: PaperStory | undefined) => {
    const value = count(row);
    if (value !== undefined) values[slot] = value;
  };
  put("citations", citations);
  put("out_of_service", outOfService);
  put("crashes", crashes);
  put("claims", claims);
  const trouble = context.stories.filter((row) => row.kind === "trouble_citations" && row.driverIds.length === 1)
    .map((row) => ({ story: row, driverId: row.driverIds[0], count: count(row) ?? 0 }))
    .sort((a, b) => b.count - a.count);
  const top = trouble.length > 0 && trouble[0].count >= 2 && trouble[1]?.count !== trouble[0].count
    ? trouble[0] : undefined;
  if (top) {
    values.top_driver = top.driverId;
    values.top_count = top.count;
  }
  const facts = factsOf("blotter", values);
  const spec = context.bank.articles.blotter;
  const laid = laidOut("blotter", facts, context);
  // The top driver's own citations story is told by the article, so it
  // leaves the list (director, 2026-12-11).
  const toldTop = top !== undefined && laid.flat().some(({ beat }) => beat === "top");
  return articleOf("blotter", spec.section, allRequired(textsOf(laid)),
    [...used.map((row) => row.id), ...(toldTop ? [top.story.id] : [])]);
}

/**
 * The articles that can print for this edition now. `names` holds only the
 * drivers who are nameable now. Pure: the page, the game's reader and the
 * tests all call it.
 */
export function buildPaperArticles(
  edition: StoredPaperEdition,
  names: ReadonlyMap<string, string>,
  bank: PaperArticleBank = PAPER_ARTICLES,
): PaperArticle[] {
  const when = whenPhrase(weeksCovered(edition.periodStart, edition.periodEnd));
  const stories = edition.stories.filter((story) => renderPaperStory(story, names, PAPER_PHRASES, when) !== null);
  const context: BuildContext = { bank, issue: edition.issue, when, stories };
  return [
    buildLead(context),
    buildDriverOfTheWeek(context, edition.feature, names),
    buildCarrierBeat(context, edition.standings),
    buildRoadAndWeather(context),
    buildBlotter(context),
  ].filter((article) => article !== null);
}

/** An article with its paragraphs joined and its drivers' names as they are now. */
export function renderPaperArticle(article: PaperArticle, names: ReadonlyMap<string, string>): RenderedArticle {
  return {
    key: article.key,
    section: article.section,
    paragraphs: article.paragraphs.map((paragraph) => paragraph.map((sentence) => sentence.text).join(" ")),
    drivers: article.driverIds.map((driverId) => ({ driverId, displayName: names.get(driverId)! })),
    absorbs: article.absorbs,
    ...(article.link ? { link: article.link } : {}),
  };
}

/** renderPaperEdition's answer with the edition's articles added. */
export function renderPaperEditionWithArticles(
  edition: StoredPaperEdition,
  names: ReadonlyMap<string, string>,
) {
  return {
    ...renderPaperEdition(edition, names),
    articles: buildPaperArticles(edition, names).map((article) => renderPaperArticle(article, names)),
  };
}

// --- Picking the Driver of the week ---

/** Serious trouble that week keeps a driver out of the Driver of the week. */
export const FEATURE_SKIP_KINDS: ReadonlySet<string> = new Set([
  "trouble_major_offenses", "trouble_terminated", "trouble_repossessed", "trouble_out_of_service", "trouble_crashes",
]);
export const FEATURE_MIN_DELIVERIES = 3;
export const FEATURE_MIN_SCORE = 3;
const FEATURE_POINTS: Record<string, number> = {
  most_miles: 3, record_week_miles: 3, most_deliveries: 3, best_on_time: 3,
  longest_haul: 3, heaviest_load: 3, most_new_cities: 3,
  promotion: 2, mile_club: 2, delivery_club: 2, states_mark: 2, own_authority: 2,
  leased_on: 2, endorsement: 2, new_truck_owned: 2, first_delivery: 2,
};
/** first_into_city and rare_achievement score 1 each, up to this many. */
const FEATURE_CAPPED_KINDS = ["first_into_city", "rare_achievement"];
const FEATURE_CAP = 5;

export type FeatureCandidate = {
  driverId: string;
  week: { ranked: boolean; deliveries: number; miles: number };
  lastFeatureIssue?: number;
};

/** A candidate's score from this issue's stories. */
export function featureScore(driverId: string, stories: Array<Pick<PaperStory, "kind" | "driverIds">>) {
  let score = 0;
  const capped = new Map<string, number>();
  for (const story of stories) {
    if (story.driverIds.length !== 1 || story.driverIds[0] !== driverId) continue;
    if (FEATURE_CAPPED_KINDS.includes(story.kind)) {
      capped.set(story.kind, (capped.get(story.kind) ?? 0) + 1);
    } else {
      score += FEATURE_POINTS[story.kind] ?? 0;
    }
  }
  for (const value of capped.values()) score += Math.min(FEATURE_CAP, value);
  return score;
}

/**
 * The Driver of the week, or null: the ranked driver with three or more
 * deliveries and the highest score, if it is at least 3. A driver with
 * serious trouble this issue, and last issue's driver, are skipped. Ties go
 * to the driver featured longest ago (never counts as 0), then more miles,
 * then the lower driver id.
 */
export function pickFeatureDriver<T extends FeatureCandidate>(
  candidates: T[],
  stories: Array<Pick<PaperStory, "kind" | "driverIds">>,
  lastFeatureDriverId?: string,
): T | null {
  const troubled = new Set(stories.filter((story) => FEATURE_SKIP_KINDS.has(story.kind)).flatMap((story) => story.driverIds));
  const scored = candidates
    .filter((row) => row.week.ranked && row.week.deliveries >= FEATURE_MIN_DELIVERIES
      && !troubled.has(row.driverId) && row.driverId !== lastFeatureDriverId)
    .map((row) => ({ row, score: featureScore(row.driverId, stories) }))
    .filter((entry) => entry.score >= FEATURE_MIN_SCORE)
    .sort((a, b) => b.score - a.score
      || (a.row.lastFeatureIssue ?? 0) - (b.row.lastFeatureIssue ?? 0)
      || b.row.week.miles - a.row.week.miles
      || (a.row.driverId < b.row.driverId ? -1 : a.row.driverId > b.row.driverId ? 1 : 0));
  return scored[0]?.row ?? null;
}

/** What the edition stores about the pick, from the driver's week. */
export function featureOf(row: FeatureCandidate & { week: { onTime: number; newCities: number; carrierKey?: string } }): PaperFeature {
  return {
    driverId: row.driverId,
    miles: row.week.miles,
    deliveries: row.week.deliveries,
    onTime: row.week.onTime,
    newCities: row.week.newCities,
    ...(row.week.carrierKey ? { carrierKey: row.week.carrierKey } : {}),
  };
}
