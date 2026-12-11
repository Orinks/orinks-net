import { describe, expect, test } from "vitest";
import fixture from "../test-fixtures/freight-fate-paper-edition.json";
import type { StoredPaperEdition } from "./freight-fate-paper";
import { renderPaperEditionWithArticles } from "./freight-fate-paper-articles";
import { applyPaperPieces, paperWriterPieces, type StoredPaperPiece } from "./freight-fate-paper-print";
import { buildPaperSheets } from "./freight-fate-paper-sheets";
import { PAPER_WRITERS, sheetFingerprint } from "./freight-fate-paper-writer";

const STORED = fixture.edition as unknown as StoredPaperEdition;
const NAMES = new Map(Object.entries(fixture.drivers));
const DISCLOSURE = "The writers and the people they quote are made up. An AI model writes their pieces from the week's records.";

function fingerprint(article: string, names: ReadonlyMap<string, string> = NAMES) {
  const found = buildPaperSheets(STORED, names).find((row) => row.sheet.article === article)!;
  return sheetFingerprint(found.sheet);
}

function piece(article: string, extra: Partial<StoredPaperPiece> = {}): StoredPaperPiece {
  const writer = PAPER_WRITERS.pieces[article].writer;
  return {
    article, writer, state: "written",
    paragraphs: article === "lead"
      ? ["{@dana-rig} crossed a million miles.", "{@sam-hollis} went out on their own authority."]
      : ["Rain again. I fixed the porch screen."],
    driverIds: article === "lead" ? ["dana-rig", "sam-hollis"] : [],
    reasons: [], fingerprint: fingerprint(article), pulled: false, ...extra,
  };
}

function render(pieces: StoredPaperPiece[], options: { print: boolean; admin: boolean }, names = NAMES) {
  return applyPaperPieces(renderPaperEditionWithArticles(STORED, names), STORED, names, pieces, options);
}

const article = (answer: ReturnType<typeof render>, key: string) => answer.articles.find((row) => row.key === key);

describe("printing a stored piece", () => {
  test("the disclosure in the writers file is the brief's line", () => {
    expect(PAPER_WRITERS.disclosure).toBe(DISCLOSURE);
  });

  test("a written piece prints with its byline when the setting is on", () => {
    const answer = render([piece("lead")], { print: true, admin: false });
    const lead = article(answer, "lead")!;
    expect(lead.paragraphs).toEqual(["{@dana-rig} crossed a million miles.", "{@sam-hollis} went out on their own authority."]);
    expect(lead.byline).toBe("Ruth Calloway");
    expect(lead.trial).toBeUndefined();
    expect(lead.drivers.map((row) => row.driverId)).toEqual(expect.arrayContaining(["dana-rig", "sam-hollis"]));
    // absorbs and the link stay as the plain article had them.
    const plain = renderPaperEditionWithArticles(STORED, NAMES).articles.find((row) => row.key === "lead")!;
    expect(lead.absorbs).toEqual(plain.absorbs);
    expect(lead.link).toEqual(plain.link);
    expect(answer.disclosure).toBe(DISCLOSURE);
    expect(answer.disclosureTitle).toBe("About the writers");
  });

  test("the public answer in preview is the plain article, with no trial and no disclosure", () => {
    const plain = renderPaperEditionWithArticles(STORED, NAMES);
    const answer = render([piece("lead"), piece("opinion")], { print: false, admin: false });
    expect(answer).toEqual(plain);
    expect(JSON.stringify(answer)).not.toContain("trial");
  });

  test("the admin's answer in preview carries the piece and how it fared, with the plain paragraphs", () => {
    const plain = renderPaperEditionWithArticles(STORED, NAMES).articles.find((row) => row.key === "lead")!;
    const lead = article(render([piece("lead")], { print: true, admin: true }), "lead")!;
    expect(lead.byline).toBe("Ruth Calloway");
    expect(lead.trial).toEqual({ writer: "Ruth Calloway", state: "printed", plain: plain.paragraphs });
  });

  test("a driver no longer nameable makes the piece stale, and the plain article returns", () => {
    const names = new Map(NAMES);
    names.delete("sam-hollis");
    const plain = renderPaperEditionWithArticles(STORED, names).articles.find((row) => row.key === "lead")!;
    const publicAnswer = render([piece("lead")], { print: true, admin: false }, names);
    expect(article(publicAnswer, "lead")).toEqual(plain);
    expect(publicAnswer.disclosure).toBeUndefined();
    const admin = article(render([piece("lead")], { print: true, admin: true }, names), "lead")!;
    expect(admin.paragraphs).toEqual(plain.paragraphs);
    expect(admin.trial).toEqual({ writer: "Ruth Calloway", state: "stale" });
  });

  test("a changed sheet makes the piece stale", () => {
    const lead = article(render([piece("lead", { fingerprint: "0000000000000000" })], { print: true, admin: true }), "lead")!;
    expect(lead.byline).toBeUndefined();
    expect(lead.trial?.state).toBe("stale");
  });

  test("a pulled piece does not print", () => {
    const answer = render([piece("lead", { pulled: true })], { print: true, admin: true });
    expect(article(answer, "lead")!.byline).toBeUndefined();
    expect(article(answer, "lead")!.trial).toEqual({ writer: "Ruth Calloway", state: "pulled" });
    expect(answer.disclosure).toBeUndefined();
  });

  test("a failed piece gives its reasons to the admin only", () => {
    const failed = piece("blotter", { state: "failed", paragraphs: [], reasons: ["Do not use dashes."] });
    expect(article(render([failed], { print: true, admin: true }), "blotter")!.trial)
      .toEqual({ writer: "Gus Bracken", state: "failed", reasons: ["Do not use dashes."] });
    expect(article(render([failed], { print: true, admin: false }), "blotter")!.trial).toBeUndefined();
  });

  test("From the Porch prints as an article of its own in the opinion section", () => {
    const answer = render([piece("opinion")], { print: true, admin: false });
    expect(article(answer, "opinion")).toEqual({
      key: "opinion", section: "opinion", paragraphs: ["Rain again. I fixed the porch screen."],
      drivers: [], absorbs: [], byline: "Wendell Akers",
    });
    expect(answer.disclosure).toBe(DISCLOSURE);
  });

  test("From the Porch that did not print is only in the admin's answer, with no paragraphs", () => {
    const failed = piece("opinion", { state: "failed", paragraphs: [], reasons: ["Too long."] });
    expect(article(render([failed], { print: true, admin: false }), "opinion")).toBeUndefined();
    expect(article(render([failed], { print: true, admin: true }), "opinion")).toEqual({
      key: "opinion", section: "opinion", paragraphs: [], drivers: [], absorbs: [],
      trial: { writer: "Wendell Akers", state: "failed", reasons: ["Too long."] },
    });
  });

  test("the disclosure appears only when a piece prints", () => {
    expect(render([], { print: true, admin: true }).disclosure).toBeUndefined();
    const failed = piece("lead", { state: "failed", paragraphs: [], reasons: ["x"] });
    expect(render([failed], { print: true, admin: true }).disclosure).toBeUndefined();
  });
});

describe("the admin's list of pieces", () => {
  test("one entry per sheet, in sheet order, with none for a piece not stored", () => {
    const failed = piece("blotter", { state: "failed", paragraphs: [], reasons: ["x"] });
    const stale = piece("carrier_beat", { fingerprint: "0000000000000000" });
    const pulled = piece("road_and_weather", { pulled: true });
    expect(paperWriterPieces(STORED, NAMES, [failed, piece("lead"), stale, pulled])).toEqual([
      { article: "lead", section: "front_page", writer: "Ruth Calloway", state: "printed" },
      { article: "driver_of_the_week", section: "driver_of_the_week", writer: "Lottie Bainbridge", state: "none" },
      { article: "carrier_beat", section: "carrier_standings", writer: "Mickey Duval", state: "stale" },
      { article: "road_and_weather", section: "road_report", writer: "Ruth Calloway", state: "pulled" },
      { article: "blotter", section: "blotter", writer: "Gus Bracken", state: "failed" },
      { article: "opinion", section: "opinion", writer: "Wendell Akers", state: "none" },
    ]);
  });
});
