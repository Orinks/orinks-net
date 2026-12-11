import { describe, expect, test, vi } from "vitest";

vi.mock("next/cache", () => ({
  unstable_cache: <Args extends unknown[], Result>(callback: (...args: Args) => Promise<Result>) =>
    (...args: Args) => callback(...args),
}));
vi.mock("@/lib/convex", () => ({ getConvexClient: () => null }));

import fixture from "../test-fixtures/freight-fate-paper-edition.json";
import type { StoredPaperEdition } from "./freight-fate-paper";
import { renderPaperEditionWithArticles } from "./freight-fate-paper-articles";
import { PAPER_CHROME, fixtureEdition } from "./freight-fate-paper-page";
import { applyPaperPieces, type StoredPaperPiece } from "./freight-fate-paper-print";
import { buildPaperSheets } from "./freight-fate-paper-sheets";
import { PAPER_SPEECH_MAX_LINES, paperSpeech } from "./freight-fate-paper-speech";
import { buildPaperView, type PaperEditionData } from "./freight-fate-paper-view";
import { sheetFingerprint } from "./freight-fate-paper-writer";

const STORED = fixture.edition as unknown as StoredPaperEdition;
const NAMES = new Map(Object.entries(fixture.drivers));
const DISCLOSURE = "The writers and the people they quote are made up. An AI model writes their pieces from the week's records.";

function piece(article: string, writer: string, paragraphs: string[], extra: Partial<StoredPaperPiece> = {}): StoredPaperPiece {
  const sheet = buildPaperSheets(STORED, NAMES).find((row) => row.sheet.article === article)!.sheet;
  return {
    article, writer, state: "written", paragraphs, driverIds: [], reasons: [],
    fingerprint: sheetFingerprint(sheet), pulled: false, ...extra,
  };
}

const ROAD = piece("road_and_weather", "ruth", ["Heavy rain met 9 loads."]);
const PORCH = piece("opinion", "wendell", ["Biscuit slept through the rain.", "Coffee was hot."]);

/** The fixture as a reader gets it with these pieces stored and the writers on. */
function answer(pieces: StoredPaperPiece[], admin = false): PaperEditionData {
  const base = fixtureEdition()!;
  const applied = applyPaperPieces(renderPaperEditionWithArticles(STORED, NAMES), STORED, NAMES, pieces, { print: true, admin });
  return {
    ...base, articles: applied.articles,
    ...(applied.disclosure ? { disclosure: applied.disclosure, disclosureTitle: applied.disclosureTitle } : {}),
  };
}

describe("the view with writers' pieces", () => {
  test("a printed piece carries its byline; the view holds the disclosure", () => {
    const view = buildPaperView(answer([ROAD]), PAPER_CHROME, { latest: true });
    const road = view.sections.find((section) => section.key === "road_report")!;
    expect(road.article!.byline).toBe("Ruth Calloway");
    expect(road.article!.paragraphs).toEqual([[{ text: "Heavy rain met 9 loads." }]]);
    expect(view.disclosure).toBe(DISCLOSURE);
  });

  test("From the Porch is its own section, right before the back page", () => {
    const view = buildPaperView(answer([PORCH]), PAPER_CHROME, { latest: true });
    const keys = view.sections.map((section) => section.key);
    expect(keys.at(-1)).toBe("opinion");
    const porch = view.sections.at(-1)!;
    expect(porch.heading).toBe("From the Porch");
    expect(porch.article!.byline).toBe("Wendell Akers");
    expect(porch.stories).toEqual([]);
    expect(view.backPage).not.toBeNull();
  });

  test("the admin's view carries how each piece fared", () => {
    const failed = piece("blotter", "gus", [], { state: "failed", reasons: ["Do not use dashes."] });
    const view = buildPaperView(answer([ROAD, failed], true), PAPER_CHROME, { latest: true });
    const road = view.sections.find((section) => section.key === "road_report")!;
    expect(road.article!.trial).toMatchObject({ writer: "Ruth Calloway", state: "printed" });
    expect(road.article!.trial!.plain![0][0]).toEqual({ text: "The weather drivers met most was heavy rain, on 9 loads. A chain law covered one load. Drivers passed 21 work zones and 14 open scales. Inspectors found nothing wrong at 6 inspections." });
    const blotter = view.sections.find((section) => section.key === "blotter")!;
    expect(blotter.article!.byline).toBeUndefined();
    expect(blotter.article!.trial).toEqual({ writer: "Gus Bracken", state: "failed", reasons: ["Do not use dashes."] });
  });

  test("From the Porch that did not print keeps its heading in the admin's view, with no paragraphs", () => {
    const view = buildPaperView(answer([{ ...PORCH, pulled: true }], true), PAPER_CHROME, { latest: true });
    const porch = view.sections.find((section) => section.key === "opinion")!;
    expect(porch.article!.paragraphs).toEqual([]);
    expect(porch.article!.trial).toEqual({ writer: "Wendell Akers", state: "pulled" });
    expect(view.disclosure).toBeUndefined();
  });

  test("an answer without bylines, trial or disclosure draws as before", () => {
    const view = buildPaperView(fixtureEdition()!, PAPER_CHROME, { latest: true });
    expect(view.disclosure).toBeUndefined();
    expect(view).not.toHaveProperty("disclosure");
    for (const section of view.sections) {
      expect(section.article?.byline).toBeUndefined();
      expect(section.article?.trial).toBeUndefined();
    }
    expect(view.sections.map((section) => section.key)).not.toContain("opinion");
  });
});

describe("the game's reader with writers' pieces", () => {
  test("the byline is one line before the article's lines", () => {
    const speech = paperSpeech(answer([ROAD]), PAPER_CHROME, { latest: true });
    const road = speech.sections.find((section) => section.heading === "Road report")!;
    expect(road.lines.slice(0, 2)).toEqual(["By Ruth Calloway.", "Heavy rain met 9 loads."]);
  });

  test("From the Porch is read before the back page, and the disclosure is a final section of its own", () => {
    const speech = paperSpeech(answer([PORCH]), PAPER_CHROME, { latest: true });
    const headings = speech.sections.map((section) => section.heading);
    expect(headings.indexOf("From the Porch")).toBe(headings.indexOf("Back page: fiction") - 1);
    expect(speech.sections.at(-1)).toEqual({ heading: "About the writers", lines: [DISCLOSURE] });
    expect(speech.sections.find((section) => section.heading === "From the Porch")!.lines)
      .toEqual(["By Wendell Akers.", "Biscuit slept through the rain.", "Coffee was hot."]);
    expect(speech.sections.at(-1)!.lines.at(-1)).toBe(DISCLOSURE);
    expect(speech.version).toBe(1);
  });

  test("the disclosure survives an issue cut to the line limit", () => {
    const long = answer([ROAD]);
    long.stories = [...long.stories, ...Array.from({ length: 500 }, (_, index) => ({
      id: `extra.${index}`, section: "achievements", kind: "rare_achievement",
      headline: `Line ${index}`, body: "", drivers: [],
    }))];
    const speech = paperSpeech(long, PAPER_CHROME, { latest: true });
    const lines = speech.sections.reduce((sum, section) => sum + section.lines.length, 0) + (speech.sinceMonday ? 1 : 0);
    expect(lines).toBeLessThanOrEqual(PAPER_SPEECH_MAX_LINES);
    expect(speech.sections.at(-1)).toEqual({ heading: "About the writers", lines: [DISCLOSURE] });
  });

  test("no disclosure and no byline line without the new fields", () => {
    const speech = paperSpeech(fixtureEdition()!, PAPER_CHROME, { latest: true });
    const all = speech.sections.flatMap((section) => section.lines);
    expect(all).not.toContain(DISCLOSURE);
    expect(all.some((line) => line.startsWith("By "))).toBe(false);
    expect(speech.sections.map((section) => section.heading)).not.toContain("About the writers");
  });
});
