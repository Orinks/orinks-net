// The paper as the game reads it aloud: GET /api/freight-fate/news. One
// edition turned into sections of plain spoken lines, so the game needs no
// phrases file, catalog or table layout of its own. Built from the same view
// the page draws (lib/freight-fate-paper-view.ts), so the two never disagree
// about what an issue holds.
//
// Version 1. The game refuses any other version, any line over
// PAPER_SPEECH_MAX_LINE characters and any issue over PAPER_SPEECH_MAX_LINES
// lines, so the limits here match the game's.
import { formatPaperNumber, type PaperTextSegment } from "./freight-fate-paper-text";
import {
  buildPaperView,
  paperPeriodText,
  paperRecordResult,
  standingPlace,
  type PaperChrome,
  type PaperEditionData,
  type PaperViewSection,
  type PaperViewStory,
} from "./freight-fate-paper-view";

export const PAPER_SPEECH_VERSION = 1;
export const PAPER_SPEECH_MAX_LINE = 600;
export const PAPER_SPEECH_MAX_LINES = 400;

export type PaperSpeechSection = { heading: string; lines: string[] };

export type PaperSpeech = {
  version: typeof PAPER_SPEECH_VERSION;
  issue: number;
  masthead: string;
  /** The header's date text: "November 16 to 22, 2026". */
  dates: string;
  /** Present only when the page would show it. */
  sinceMonday?: { heading: string; sentence: string };
  sections: PaperSpeechSection[];
};

/**
 * Plain text a screen reader reads cleanly: no markup, no links, no percent
 * sign, no control characters, one space between words.
 */
export function paperSpeechText(text: string) {
  return text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[<>]/g, "")
    .replace(/(\d)\s*%/g, "$1 percent")
    .replace(/%/g, " percent")
    // Control characters (including tabs and line breaks) become spaces.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function plain(segments: PaperTextSegment[]) {
  return segments.map((segment) => ("text" in segment ? segment.text : segment.displayName)).join("");
}

/** A headline and its body as one spoken run: "Headline. Body." */
function storyLine(headline: string, body: string) {
  const head = paperSpeechText(headline);
  const rest = paperSpeechText(body);
  const ended = /[.!?]$/.test(head) ? head : `${head}.`;
  return rest ? `${ended} ${rest}` : ended;
}

function storyLines(sectionKey: string, story: PaperViewStory): string[] {
  const headline = plain(story.headline);
  if (story.list) {
    return [storyLine(headline, ""), ...story.list.map((driver) => storyLine(driver.displayName, ""))];
  }
  // Game news is the headline; its release notes are a web link.
  if (sectionKey === "game_news") return [storyLine(headline, "")];
  return [storyLine(headline, plain(story.body))];
}

function counted(value: number, one: string, other: string) {
  return `${formatPaperNumber(value)} ${value === 1 ? one : other}`;
}

/** "Most miles: Dana Rig, 4,210 miles." */
export function recordLine(row: PaperEditionData["records"][number]) {
  return `${paperSpeechText(row.label)}: ${paperSpeechText(row.displayName)}, ${paperRecordResult(row.record, row.value)}.`;
}

/** "Northstar Freight Lines: 26,400 miles, 58 loads, 12 drivers on the road, 96.5 percent on time." */
export function standingLine(row: PaperEditionData["standings"][number]) {
  const parts = [
    counted(row.miles, "mile", "miles"),
    counted(row.loads, "load", "loads"),
    `${counted(row.drivers, "driver", "drivers")} on the road`,
  ];
  if (row.onTimeRate !== undefined) parts.push(`${formatPaperNumber(row.onTimeRate)} percent on time`);
  return `${paperSpeechText(row.carrier)}: ${parts.join(", ")}.`;
}

/** "1. Dana Rig: 4,210 miles, 6 loads." */
export function standingDriverLine(place: number, row: NonNullable<PaperEditionData["standingsSoFar"]>["drivers"][number]) {
  return `${formatPaperNumber(place)}. ${paperSpeechText(row.displayName)}: `
    + `${counted(row.miles, "mile", "miles")}, ${counted(row.deliveries, "load", "loads")}.`;
}

/** Since Monday's standings tables as spoken sections, captions as headings. */
function standingsSections(section: PaperViewSection, edition: PaperEditionData): PaperSpeechSection[] {
  const standings = edition.standingsSoFar;
  if (!standings) return [];
  return (section.tables ?? []).flatMap((table) => {
    const lines = table.id === "paper-drivers-so-far-caption"
      ? standings.drivers.map((row) => standingDriverLine(standingPlace(standings.drivers, row), row))
      : standings.carriers.map(standingLine);
    return lines.length > 0 ? [{ heading: paperSpeechText(table.caption), lines }] : [];
  });
}

// Short words a period follows inside a sentence: "St. Louis".
const ABBREVIATION = /(?:^|\s)(?:St|Ste|Mt|Ft|Pt|Jr|Sr|Dr|Mr|Mrs|Ms|No|Inc|Co)\.$/;

/** A paragraph's sentences: a break is a sentence end followed by a space and a capital or a digit. */
export function paperSentences(text: string) {
  const sentences: string[] = [];
  let start = 0;
  for (const match of text.matchAll(/[.!?](\s+)(?=[A-Z0-9])/g)) {
    const end = match.index + 1;
    if (ABBREVIATION.test(text.slice(start, end))) continue;
    sentences.push(text.slice(start, end));
    start = end + match[1].length;
  }
  sentences.push(text.slice(start));
  return sentences.filter((sentence) => sentence !== "");
}

/**
 * An article paragraph as spoken lines: one line when it fits, otherwise
 * whole sentences packed into lines up to PAPER_SPEECH_MAX_LINE, so nothing
 * is cut mid-paragraph (design consult, 2026-12-10). A single sentence past
 * the limit is cut by fitPaperSpeech.
 */
export function articleLines(paragraph: string) {
  const text = paperSpeechText(paragraph);
  if (text.length <= PAPER_SPEECH_MAX_LINE) return text ? [text] : [];
  const lines: string[] = [];
  for (const sentence of paperSentences(text)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + sentence.length <= PAPER_SPEECH_MAX_LINE) {
      lines[lines.length - 1] = `${last} ${sentence}`;
    } else {
      lines.push(sentence);
    }
  }
  return lines;
}

function sectionLines(section: PaperViewSection, edition: PaperEditionData): string[] {
  // The article comes first, after its byline. Its release notes link is a
  // web link, not spoken.
  const paragraphs = (section.article?.paragraphs ?? []).flatMap((paragraph) => articleLines(plain(paragraph)));
  const byline = section.article?.byline && paragraphs.length > 0
    ? [paperSpeechText(`By ${section.article.byline}.`)] : [];
  const article = [...byline, ...paragraphs];
  if (section.key === "records") return [...article, ...edition.records.map(recordLine)];
  if (section.key === "carrier_standings") return [...article, ...edition.standings.map(standingLine)];
  return [...article, ...section.stories.flatMap((story) => storyLines(section.key, story))];
}

/** One edition as the game's spoken body. `latest` as for the page: only the latest carries Since Monday. */
export function paperSpeech(edition: PaperEditionData, chrome: PaperChrome, options: { latest: boolean }): PaperSpeech {
  const view = buildPaperView(edition, chrome, options);
  const speech: PaperSpeech = {
    version: PAPER_SPEECH_VERSION,
    issue: edition.issue,
    masthead: paperSpeechText(chrome.masthead),
    dates: paperPeriodText(edition.periodStart, edition.periodEnd),
    sections: [],
  };
  for (const section of view.sections) {
    if (section.key === "since_monday") {
      const sentence = plain(section.paragraphs?.[0] ?? []);
      const asOf = section.asOf ? `As of ${section.asOf.label}` : "";
      if (sentence || asOf) {
        speech.sinceMonday = {
          heading: paperSpeechText(`${section.heading}${section.headingDay ? `, ${section.headingDay.label}` : ""}`),
          sentence: paperSpeechText(sentence ? (asOf ? `${asOf}: ${sentence}` : sentence) : `${asOf}.`),
        };
      }
      speech.sections.push(...standingsSections(section, edition));
      continue;
    }
    const lines = sectionLines(section, edition).filter((line) => line !== "" && line !== ".");
    if (lines.length > 0) speech.sections.push({ heading: paperSpeechText(section.heading), lines });
  }
  if (view.backPage) {
    const lines = view.backPage.pieces.flatMap((piece) => [
      storyLine(piece.title, ""),
      ...piece.body.map((paragraph) => paperSpeechText(paragraph)).filter(Boolean),
    ]);
    if (lines.length > 0) speech.sections.push({ heading: paperSpeechText(view.backPage.heading), lines });
  }
  // The disclosure is the one line of a final section of its own, added
  // after the cut so it is never dropped (director, 2026-12-11).
  const disclosure = view.disclosure ? paperSpeechText(view.disclosure) : "";
  const title = view.disclosureTitle ? paperSpeechText(view.disclosureTitle) : "";
  const fitted = fitPaperSpeech(speech, disclosure && title ? 1 : 0);
  if (disclosure && title) {
    fitted.sections.push({
      heading: title.slice(0, PAPER_SPEECH_MAX_LINE),
      lines: [disclosure.slice(0, PAPER_SPEECH_MAX_LINE)],
    });
  }
  return fitted;
}

/**
 * Keep the body inside the game's limits rather than have the game refuse
 * the whole issue: a line too long is cut at the last word boundary that
 * fits, and lines past the issue's limit are dropped from the end, so the
 * back page goes before the front page.
 */
function fitPaperSpeech(speech: PaperSpeech, reserved = 0): PaperSpeech {
  const fit = (line: string) => {
    if (line.length <= PAPER_SPEECH_MAX_LINE) return line;
    const cut = line.slice(0, PAPER_SPEECH_MAX_LINE - 1);
    const space = cut.lastIndexOf(" ");
    return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[,;:]$/, "")}.`;
  };
  let budget = PAPER_SPEECH_MAX_LINES - (speech.sinceMonday ? 1 : 0) - reserved;
  const sections: PaperSpeechSection[] = [];
  for (const section of speech.sections) {
    if (budget <= 0) break;
    const lines = section.lines.slice(0, budget).map(fit);
    budget -= lines.length;
    sections.push({ heading: fit(section.heading), lines });
  }
  return {
    ...speech,
    ...(speech.sinceMonday
      ? { sinceMonday: { heading: fit(speech.sinceMonday.heading), sentence: fit(speech.sinceMonday.sentence) } }
      : {}),
    sections,
  };
}
