import { describe, expect, test, vi } from "vitest";
import fixture from "../test-fixtures/freight-fate-paper-edition.json";
import type { StoredPaperEdition } from "./freight-fate-paper";
import { buildPaperSheets, paperCatalogWords } from "./freight-fate-paper-sheets";
import { WRITER_UNREACHABLE, writePiece } from "./freight-fate-paper-write";
import { checkWriterPiece, type WriterMessage } from "./freight-fate-paper-writer";

const SHEET = buildPaperSheets(
  fixture.edition as unknown as StoredPaperEdition,
  new Map(Object.entries(fixture.drivers)),
).find((row) => row.sheet.article === "road_and_weather")!.sheet;

const GOOD = "The weather drivers met most was heavy rain, on 9 loads. A chain law covered one load. "
  + "Drivers passed 21 work zones and 14 open scales. Inspectors found nothing wrong at 6 inspections.";
const BAD = "It rained a whole lot this week!";

function fake(...answers: Array<string | null>) {
  const calls: WriterMessage[][] = [];
  const send = vi.fn(async (messages: WriterMessage[]) => {
    calls.push(messages);
    return answers[calls.length - 1] ?? null;
  });
  return { send, calls };
}

describe("writing one piece", () => {
  test("the fixtures behave as the tests need", () => {
    expect(checkWriterPiece(SHEET, [GOOD], { catalogWords: paperCatalogWords() }).ok).toBe(true);
    expect(checkWriterPiece(SHEET, [BAD], { catalogWords: paperCatalogWords() }).ok).toBe(false);
  });

  test("passes on the first try", async () => {
    const { send, calls } = fake(GOOD);
    const result = await writePiece(SHEET, send, paperCatalogWords());
    expect(result).toEqual({ ok: true, paragraphs: [GOOD], attempts: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0].map((message) => message.role)).toEqual(["system", "user"]);
  });

  test("passes on the second try, after the reasons go back with the draft", async () => {
    const { send, calls } = fake(BAD, GOOD);
    const result = await writePiece(SHEET, send, paperCatalogWords());
    expect(result).toMatchObject({ ok: true, attempts: 2 });
    expect(calls).toHaveLength(2);
    expect(calls[1].map((message) => message.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(calls[1][2].content).toBe(BAD);
    expect(calls[1][3].content).toMatch(/^That draft cannot print\. Problems: /);
  });

  test("fails twice and keeps the last attempt's reasons", async () => {
    const { send, calls } = fake(BAD, BAD);
    const result = await writePiece(SHEET, send, paperCatalogWords());
    expect(result.ok).toBe(false);
    expect(result.attempts).toBe(2);
    if (!result.ok) expect(result.reasons.length).toBeGreaterThan(0);
    expect(calls).toHaveLength(2);
  });

  test("a call that could not be made stops at once, with no retry", async () => {
    const { send, calls } = fake(null);
    expect(await writePiece(SHEET, send, paperCatalogWords()))
      .toEqual({ ok: false, reasons: [WRITER_UNREACHABLE], attempts: 0 });
    expect(calls).toHaveLength(1);
  });

  test("a retry that could not be made stops too", async () => {
    const { send, calls } = fake(BAD, null);
    expect(await writePiece(SHEET, send, paperCatalogWords()))
      .toEqual({ ok: false, reasons: ["The writer could not be reached."], attempts: 1 });
    expect(calls).toHaveLength(2);
  });
});
