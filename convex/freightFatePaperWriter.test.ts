/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { SHARING_CONSENT_VERSION } from "./freightFate";
import { WRITER_CALLS_PER_DAY, WRITER_CALLS_PER_RUN, WRITER_URL } from "./freightFatePaperWriter";
import fixture from "../test-fixtures/freight-fate-paper-edition.json";
import { WRITER_SIGNATURE_HEADER, verifyWriterRequest } from "../lib/freight-fate-paper-writer-sign";
import { WRITER_MODEL } from "../lib/freight-fate-paper-writer";

const modules = import.meta.glob("./**/*.ts");
const ADMIN = { subject: "owner", email: "owner@example.com", emailVerified: true };
const SECRET = "test-secret";
const NOW = Date.UTC(2026, 10, 23, 14);

// Passes the checks for Road and weather; nothing else does.
const ROAD = "The weather drivers met most was heavy rain, on 9 loads. A chain law covered one load. "
  + "Drivers passed 21 work zones and 14 open scales. Inspectors found nothing wrong at 6 inspections.";
const BAD = "It rained a whole lot this week!";

type Call = { url: string; body: string; signature: string | null };
let calls: Call[] = [];

function answering(answer: (body: { messages: Array<{ content: string }> }) => Response) {
  calls = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const body = String(init.body);
    calls.push({ url, body, signature: new Headers(init.headers).get(WRITER_SIGNATURE_HEADER) });
    return answer(JSON.parse(body));
  }));
}

function text(value: string) {
  return new Response(JSON.stringify({ text: value }), { status: 200 });
}

/** Road and weather passes; every other piece fails its checks. */
function roadOnly() {
  answering((body) => text(body.messages[1].content.includes("heavy rain") && !body.messages[1].content.includes("Other facts")
    ? ROAD : BAD));
}

async function world() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    for (const [driverId, displayName] of Object.entries(fixture.drivers)) {
      await ctx.db.insert("freightFateDrivers", {
        driverId, displayName, authSubject: `user_${driverId}`, visibility: "public",
        sharingConsentVersion: SHARING_CONSENT_VERSION, createdAt: 0, updatedAt: 0,
      });
    }
    const stored = fixture.edition as unknown as Doc<"freightFatePaperEditions">;
    await ctx.db.insert("freightFatePaperEditions", {
      issue: 25, weekKey: stored.weekKey, periodStart: stored.periodStart, periodEnd: stored.periodEnd,
      state: "published", builtAt: NOW, publishedAt: NOW, stories: stored.stories, records: stored.records,
      standings: stored.standings, backPage: stored.backPage, ...(stored.feature ? { feature: stored.feature } : {}),
    });
  });
  return t;
}

async function pieces(t: ReturnType<typeof convexTest>) {
  return t.run((ctx) => ctx.db.query("freightFatePaperPieces").collect());
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("GAMES_ADMIN_EMAILS", ADMIN.email);
  vi.stubEnv("GAMES_SERVER_SECRET", SECRET);
  vi.stubEnv("FREIGHT_FATE_PAPER", "on");
  roadOnly();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the setting", () => {
  for (const value of [undefined, "off", "yes"]) {
    test(`${value ?? "unset"}: no call is made, by the job or by the button`, async () => {
      if (value !== undefined) vi.stubEnv("FREIGHT_FATE_PAPER_WRITER", value);
      const t = await world();
      expect(await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 }))
        .toMatchObject({ status: "off", calls: 0 });
      expect(await t.withIdentity(ADMIN).mutation(api.freightFatePaperWriter.requestWrite, { issue: 25 }))
        .toEqual({ ok: false });
      expect(calls).toHaveLength(0);
      expect(await pieces(t)).toHaveLength(0);
    });
  }

  test("the button answers only the games admin", async () => {
    vi.stubEnv("FREIGHT_FATE_PAPER_WRITER", "preview");
    const t = await world();
    expect(await t.mutation(api.freightFatePaperWriter.requestWrite, { issue: 25 })).toEqual({ ok: false });
    expect(await t.withIdentity({ ...ADMIN, email: "someone@example.com" })
      .mutation(api.freightFatePaperWriter.requestWrite, { issue: 25 })).toEqual({ ok: false });
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    expect(await t.withIdentity(ADMIN).mutation(api.freightFatePaperWriter.requestWrite, { issue: 25 }))
      .toEqual({ ok: true });
    // The press schedules the issue's run.
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(calls.length).toBeGreaterThan(0);
    expect(await pieces(t)).toHaveLength(6);
  });
});

describe("a run", () => {
  beforeEach(() => vi.stubEnv("FREIGHT_FATE_PAPER_WRITER", "preview"));

  test("writes each piece, signs each body, and stores passes and failures", async () => {
    const t = await world();
    const result = await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    expect(result).toMatchObject({ status: "done", written: ["road_and_weather"] });
    expect(result.failed).toEqual(["lead", "driver_of_the_week", "carrier_beat", "blotter", "opinion"]);
    // One call for the piece that passed, two for each that failed.
    expect(calls).toHaveLength(11);
    for (const call of calls) {
      expect(call.url).toBe(WRITER_URL);
      expect(await verifyWriterRequest(SECRET, call.signature, call.body, Date.now())).toBe(true);
      const body = JSON.parse(call.body);
      expect(Object.keys(body)).toEqual(["model", "messages", "max_tokens", "temperature"]);
      expect(body.model).toBe(WRITER_MODEL);
      for (const name of Object.values(fixture.drivers)) expect(call.body).not.toContain(name);
    }
    const rows = await pieces(t);
    const road = rows.find((row) => row.article === "road_and_weather")!;
    expect(road).toMatchObject({ state: "written", writer: "ruth", paragraphs: [ROAD], attempts: 1, pulled: false });
    const lead = rows.find((row) => row.article === "lead")!;
    expect(lead).toMatchObject({ state: "failed", paragraphs: [], attempts: 2 });
    expect(lead.reasons.length).toBeGreaterThan(0);
  });

  test("tags in a written piece are stored as the paper's driver markers", async () => {
    answering((body) => text(body.messages[1].content.includes("most citations")
      ? "Troopers wrote 14 citations this week. Inspectors put 2 trucks out of service. "
        + "Troopers logged one crash on the accident register. Shippers filed 3 claims for damaged cargo. "
        + "[D1] picked up the most citations, 3."
      : BAD));
    const t = await world();
    await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    const blotter = (await pieces(t)).find((row) => row.article === "blotter")!;
    expect(blotter.state).toBe("written");
    expect(blotter.paragraphs[0]).toContain("{@pat-q} picked up the most citations, 3.");
    expect(blotter.driverIds).toEqual(["pat-q"]);
  });

  test("a second run skips a written piece and tries a failed one again; rewrite writes them all", async () => {
    const t = await world();
    await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    roadOnly();
    const second = await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    expect(second.written).toEqual([]);
    expect(second.failed).toEqual(["lead", "driver_of_the_week", "carrier_beat", "blotter", "opinion"]);
    expect(second.calls).toBe(10);
    expect(calls.some((call) => call.body.includes("heavy rain") && !call.body.includes("Other facts"))).toBe(false);
    roadOnly();
    const again = await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25, rewrite: true });
    expect(again.calls).toBe(11);
    expect(await pieces(t)).toHaveLength(6);
  });

  test("a pulled piece is skipped unless rewrite is true", async () => {
    const t = await world();
    await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    await t.mutation(internal.freightFatePaperWriter.pullPiece, { issue: 25, article: "road_and_weather" });
    await t.run(async (ctx) => {
      const lead = (await ctx.db.query("freightFatePaperPieces").collect()).find((row) => row.article === "lead")!;
      await ctx.db.patch(lead._id, { fingerprint: "changed" });
    });
    roadOnly();
    const result = await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    expect(result.written).toEqual([]);
    expect(result.failed).not.toContain("road_and_weather");
    expect((await pieces(t)).find((row) => row.article === "road_and_weather")!.pulled).toBe(true);
  });

  test("a bad status stores a failed row, with no retry", async () => {
    answering(() => new Response(JSON.stringify({ error: "writer_failed" }), { status: 502 }));
    const t = await world();
    await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    expect(calls).toHaveLength(6);
    for (const row of await pieces(t)) {
      expect(row).toMatchObject({ state: "failed", reasons: ["The writer could not be reached."], attempts: 0 });
    }
  });

  test("an answer without a text string counts as unreachable", async () => {
    answering(() => new Response(JSON.stringify({ response: "hi" }), { status: 200 }));
    const t = await world();
    await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    expect((await pieces(t))[0].reasons).toEqual(["The writer could not be reached."]);
  });

  test("no secret, no call", async () => {
    vi.stubEnv("GAMES_SERVER_SECRET", "");
    const t = await world();
    await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    expect(calls).toHaveLength(0);
  });

  test("a run makes at most 12 calls", async () => {
    answering(() => text(BAD));
    const t = await world();
    const result = await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    expect(WRITER_CALLS_PER_RUN).toBe(12);
    expect(result.calls).toBe(12);
    expect(calls).toHaveLength(12);
  });

  test("the day's limit stops the run; pieces it did not reach stay unwritten", async () => {
    answering(() => text(BAD));
    const t = await world();
    expect(WRITER_CALLS_PER_DAY).toBe(40);
    await t.run((ctx) => ctx.db.insert("freightFatePaperWriterCalls", { day: "2026-11-23", calls: 37 }));
    const result = await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    expect(result).toMatchObject({ status: "limit_day", calls: 3, failed: ["lead"] });
    expect(calls).toHaveLength(3);
    expect((await pieces(t)).map((row) => row.article)).toEqual(["lead"]);
    // The next UTC day has its own count.
    vi.setSystemTime(NOW + 24 * 60 * 60_000);
    roadOnly();
    expect((await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 })).status).toBe("done");
  });
});

describe("reading the paper with pieces stored", () => {
  async function written(mode: string) {
    vi.stubEnv("FREIGHT_FATE_PAPER_WRITER", "preview");
    const t = await world();
    await t.action(internal.freightFatePaperWriter.writeIssue, { issue: 25 });
    vi.stubEnv("FREIGHT_FATE_PAPER_WRITER", mode);
    return t;
  }

  const road = (answer: unknown) =>
    (answer as { articles: Array<{ key: string; byline?: string; trial?: unknown }> }).articles
      .find((row) => row.key === "road_and_weather")!;

  test("on: every reader gets the piece with its byline and the disclosure; only the admin gets trial", async () => {
    const t = await written("on");
    const publicAnswer = await t.query(api.freightFatePaper.getEdition, {});
    expect(road(publicAnswer).byline).toBe("Ruth Calloway");
    expect(road(publicAnswer).trial).toBeUndefined();
    expect(publicAnswer).toMatchObject({ disclosure: expect.stringContaining("made up") });
    expect(publicAnswer).not.toHaveProperty("writerMode");
    const admin = await t.withIdentity(ADMIN).query(api.freightFatePaper.getEdition, {});
    expect(road(admin).trial).toMatchObject({ state: "printed", writer: "Ruth Calloway" });
    expect(admin).toMatchObject({ writerMode: "on" });
    const list = (admin as unknown as { writerPieces: Array<{ article: string; state: string }> }).writerPieces;
    expect(list.map((row) => row.article))
      .toEqual(["lead", "driver_of_the_week", "carrier_beat", "road_and_weather", "blotter", "opinion"]);
    expect(list.find((row) => row.article === "road_and_weather")!.state).toBe("printed");
    expect(list.find((row) => row.article === "lead")!.state).toBe("failed");
    expect(publicAnswer).not.toHaveProperty("writerPieces");
  });

  test("preview: the public gets the plain article; the admin gets the piece", async () => {
    const t = await written("preview");
    const publicAnswer = await t.query(api.freightFatePaper.getEdition, {});
    expect(road(publicAnswer).byline).toBeUndefined();
    expect(publicAnswer).not.toHaveProperty("disclosure");
    expect(JSON.stringify(publicAnswer)).not.toContain("trial");
    const admin = await t.withIdentity(ADMIN).query(api.freightFatePaper.getEdition, {});
    expect(road(admin).byline).toBe("Ruth Calloway");
  });

  test("off: nothing stored prints, for anyone", async () => {
    const t = await written("off");
    const admin = await t.withIdentity(ADMIN).query(api.freightFatePaper.getEdition, {});
    expect(road(admin).byline).toBeUndefined();
    expect(admin).not.toHaveProperty("writerMode");
    expect(admin).not.toHaveProperty("writerPieces");
    expect(admin).not.toHaveProperty("disclosure");
  });
});
