// The Mile Marker's writers: once a week the backend asks the model for each
// piece of a new edition, checks it, and stores the ones that pass. A stored
// piece prints in place of its plain article (renderEdition, through
// lib/freight-fate-paper-print.ts). The edition is already public with its
// plain articles before any of this runs, so the paper never waits on it.
//
// Everything is behind FREIGHT_FATE_PAPER_WRITER: unset, `off` or anything
// else writes nothing and prints nothing; `preview` writes and stores pieces
// only the games admin sees; `on` prints them for every reader. With it off,
// no code path reaches the writer endpoint.
//
// The model never sees a display name: sheets carry tags such as [D1], and
// the drivers come into this file as ids only.
import { internalAction, internalMutation, internalQuery, mutation } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { isGamesAdmin } from "./games";
import { nameableDrivers } from "./freightFatePaper";
import { paperMode, type StoredPaperEdition } from "../lib/freight-fate-paper";
import { buildPaperSheets, paperCatalogWords } from "../lib/freight-fate-paper-sheets";
import { writePiece } from "../lib/freight-fate-paper-write";
import {
  PAPER_WRITERS,
  WRITER_MAX_TOKENS,
  WRITER_MODEL,
  WRITER_TEMPERATURE,
  sheetFingerprint,
  type WriterMessage,
} from "../lib/freight-fate-paper-writer";
import { WRITER_SIGNATURE_HEADER, writerSignatureHeader } from "../lib/freight-fate-paper-writer-sign";
import type { StoredPaperPiece } from "../lib/freight-fate-paper-print";

/** FREIGHT_FATE_PAPER_WRITER: unset or anything unknown is off. */
export function paperWriterModeNow() {
  return paperMode(process.env.FREIGHT_FATE_PAPER_WRITER);
}

// Both limits hold even when the setting is on. 40 calls a day is under half
// of Workers AI's free daily allowance, so the writers can never cause a
// charge. Do not raise either number.
export const WRITER_CALLS_PER_RUN = 12;
export const WRITER_CALLS_PER_DAY = 40;
export const WRITER_CALL_TIMEOUT_MS = 45_000;
export const WRITER_URL = "https://www.orinks.net/api/freight-fate/news/write";

/** The issue's stored pieces, as renderEdition reads them. */
export async function issuePieces(ctx: QueryCtx, issue: number): Promise<StoredPaperPiece[]> {
  const rows = await ctx.db.query("freightFatePaperPieces")
    .withIndex("by_issue", (q) => q.eq("issue", issue)).take(20);
  return rows.map((row) => ({
    article: row.article,
    writer: row.writer,
    state: row.state,
    paragraphs: row.paragraphs,
    driverIds: row.driverIds,
    reasons: row.reasons,
    fingerprint: row.fingerprint,
    pulled: row.pulled,
  }));
}

function storedEdition(edition: Doc<"freightFatePaperEditions">): StoredPaperEdition {
  return {
    issue: edition.issue,
    weekKey: edition.weekKey,
    periodStart: edition.periodStart,
    periodEnd: edition.periodEnd,
    state: edition.state,
    ...(edition.publishedAt === undefined ? {} : { publishedAt: edition.publishedAt }),
    stories: edition.stories,
    records: edition.records,
    standings: edition.standings,
    backPage: edition.backPage,
    ...(edition.feature ? { feature: edition.feature } : {}),
  };
}

/**
 * What a run needs: the edition, the ids of the drivers nameable now, and the
 * issue's stored pieces. Display names stay here: the action gets ids only.
 */
export const writeInputs = internalQuery({
  args: { issue: v.number() },
  handler: async (ctx, args) => {
    const edition = await ctx.db.query("freightFatePaperEditions")
      .withIndex("by_issue", (q) => q.eq("issue", args.issue)).unique();
    if (!edition) return null;
    const names = await nameableDrivers(ctx, edition);
    const pieces = await issuePieces(ctx, args.issue);
    return {
      edition: storedEdition(edition),
      driverIds: [...names.keys()],
      pieces: pieces.map((piece) => ({
        article: piece.article, state: piece.state, fingerprint: piece.fingerprint, pulled: piece.pulled,
      })),
    };
  },
});

function utcDay(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Reserves one call for today, or refuses once the day is full. */
export const reserveWriterCall = internalMutation({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const day = utcDay(args.now);
    const row = await ctx.db.query("freightFatePaperWriterCalls")
      .withIndex("by_day", (q) => q.eq("day", day)).unique();
    const calls = row?.calls ?? 0;
    if (calls >= WRITER_CALLS_PER_DAY) return false;
    if (row) await ctx.db.patch(row._id, { calls: calls + 1 });
    else await ctx.db.insert("freightFatePaperWriterCalls", { day, calls: 1 });
    return true;
  },
});

const pieceFields = {
  issue: v.number(),
  article: v.string(),
  writer: v.string(),
  state: v.union(v.literal("written"), v.literal("failed")),
  paragraphs: v.array(v.string()),
  driverIds: v.array(v.string()),
  reasons: v.array(v.string()),
  fingerprint: v.string(),
  model: v.string(),
  attempts: v.number(),
  writtenAt: v.number(),
};

/** Stores a piece, replacing any earlier row for the same issue and piece. */
export const storePiece = internalMutation({
  args: pieceFields,
  handler: async (ctx, args) => {
    const rows = await ctx.db.query("freightFatePaperPieces")
      .withIndex("by_issue", (q) => q.eq("issue", args.issue).eq("article", args.article)).collect();
    for (const row of rows) await ctx.db.delete(row._id);
    await ctx.db.insert("freightFatePaperPieces", { ...args, pulled: false });
  },
});

/** Takes a piece down. Run from the owner's PC: `npx convex run freightFatePaperWriter:pullPiece`. */
export const pullPiece = internalMutation({
  args: { issue: v.number(), article: v.string() },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query("freightFatePaperPieces")
      .withIndex("by_issue", (q) => q.eq("issue", args.issue).eq("article", args.article)).collect();
    if (rows.length === 0) throw new Error(`Issue ${args.issue} has no ${args.article} piece`);
    for (const row of rows) await ctx.db.patch(row._id, { pulled: true });
  },
});

/** The preview page's button: writes the issue's pieces. Games admin only, and only with the writers on. */
export const requestWrite = mutation({
  args: { issue: v.number() },
  handler: async (ctx, args) => {
    if (!isGamesAdmin(await ctx.auth.getUserIdentity())) return { ok: false as const };
    if (paperWriterModeNow() === "off") return { ok: false as const };
    await ctx.scheduler.runAfter(0, internal.freightFatePaperWriter.writeIssue, { issue: args.issue });
    return { ok: true as const };
  },
});

class LimitReached extends Error {}

const TAG = /\[D\d+\]/g;

/**
 * Writes the issue's pieces in order. A piece is skipped when it was pulled,
 * or was written from the same facts, unless `rewrite` is true. A failed
 * piece gets another try on any run (director, 2026-12-11). A run
 * stops at the per-run or per-day limit; the pieces it did not reach stay
 * unwritten.
 */
export const writeIssue = internalAction({
  args: { issue: v.number(), rewrite: v.optional(v.boolean()) },
  handler: async (ctx, args): Promise<{ status: string; calls: number; written: string[]; failed: string[] }> => {
    const outcome = { calls: 0, written: [] as string[], failed: [] as string[] };
    if (paperWriterModeNow() === "off") return { status: "off", ...outcome };
    const inputs = await ctx.runQuery(internal.freightFatePaperWriter.writeInputs, { issue: args.issue });
    if (!inputs) return { status: "no_edition", ...outcome };

    // Ids only: a sheet is built from markers and never reads a name.
    const names = new Map(inputs.driverIds.map((id) => [id, id]));
    const sheets = buildPaperSheets(inputs.edition, names);
    const stored = new Map(inputs.pieces.map((piece) => [piece.article, piece]));
    const catalogWords = paperCatalogWords();
    const secret = process.env.GAMES_SERVER_SECRET;

    const send = async (messages: WriterMessage[]): Promise<string | null> => {
      if (outcome.calls >= WRITER_CALLS_PER_RUN) throw new LimitReached("run");
      if (!secret) return null;
      if (!(await ctx.runMutation(internal.freightFatePaperWriter.reserveWriterCall, { now: Date.now() }))) {
        throw new LimitReached("day");
      }
      outcome.calls += 1;
      const body = JSON.stringify({
        model: WRITER_MODEL, messages, max_tokens: WRITER_MAX_TOKENS, temperature: WRITER_TEMPERATURE,
      });
      try {
        const response = await fetch(WRITER_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            [WRITER_SIGNATURE_HEADER]: await writerSignatureHeader(secret, Date.now(), body),
          },
          body,
          signal: AbortSignal.timeout(WRITER_CALL_TIMEOUT_MS),
        });
        if (response.status !== 200) return null;
        const answer = await response.json() as { text?: unknown };
        return typeof answer.text === "string" ? answer.text : null;
      } catch {
        return null;
      }
    };

    for (const { sheet, drivers } of sheets) {
      const fingerprint = sheetFingerprint(sheet);
      const earlier = stored.get(sheet.article);
      if (earlier && !args.rewrite
        && (earlier.pulled || (earlier.state === "written" && earlier.fingerprint === fingerprint))) continue;
      const writer = PAPER_WRITERS.pieces[sheet.article].writer;
      let result;
      try {
        result = await writePiece(sheet, send, catalogWords);
      } catch (error) {
        if (!(error instanceof LimitReached)) throw error;
        console.log(`Paper writer: issue ${args.issue}, ${sheet.article}: stopped at the ${error.message} limit`);
        return { status: `limit_${error.message}`, ...outcome };
      }
      const paragraphs = result.ok
        ? result.paragraphs.map((paragraph) => paragraph.replace(TAG, (tag) => `{@${drivers[tag]}}`))
        : [];
      const driverIds = result.ok
        ? [...new Set(result.paragraphs.flatMap((paragraph) => paragraph.match(TAG) ?? []))].map((tag) => drivers[tag])
        : [];
      await ctx.runMutation(internal.freightFatePaperWriter.storePiece, {
        issue: args.issue,
        article: sheet.article,
        writer,
        state: result.ok ? "written" : "failed",
        paragraphs,
        driverIds,
        reasons: result.ok ? [] : result.reasons,
        fingerprint,
        model: WRITER_MODEL,
        attempts: result.attempts,
        writtenAt: Date.now(),
      });
      (result.ok ? outcome.written : outcome.failed).push(sheet.article);
      console.log(`Paper writer: issue ${args.issue}, ${sheet.article}: ${result.ok ? "written" : "failed"}`
        + ` after ${result.attempts} attempt${result.attempts === 1 ? "" : "s"}`);
    }
    return { status: "done", ...outcome };
  },
});
