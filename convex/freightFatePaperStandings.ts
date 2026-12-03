// The paper's daily standings: every day, after the daily job, the open
// period's leading drivers by miles and the carriers by miles, put on the
// newest edition so the latest issue shows how the week is going.
//
// The numbers come from the same place the weekly records do: each nameable
// driver's verified snapshot against their ledger row, through driverWeek.
// The ledger is only read here; the weekly job alone moves it. So the
// standings on Sunday are what Monday's records will say, and a driver
// without a ledger row yet joins the standings when the weekly job gives
// them one.
//
// Run by runPaperSchedule as begin, one page of drivers per scan call, and
// finish, so no transaction reads more than a page of drivers.
import { internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { v } from "convex/values";
import { weekStartMs } from "../lib/freight-fate-paper";
import { ensurePaperState, paperModeNow, paperNameable } from "./freightFatePaper";
import { SCAN_PAGE, driverWeek } from "./freightFatePaperWeekly";

type StandingsBuild = NonNullable<Doc<"freightFatePaperState">["standingsBuild"]>;
type StandingDriver = StandingsBuild["drivers"][number];
type CarrierTotal = StandingsBuild["carriers"][number];

/**
 * Drivers kept per build. The page prints ten; the extra rows stand in for a
 * driver who stops being nameable before the page is read.
 */
export const STANDINGS_KEEP = 15;

/** Most miles first; equal miles go to more loads, then to the driver id, so the order never wobbles. */
export function compareStandingDrivers(a: StandingDriver, b: StandingDriver) {
  return b.miles - a.miles || b.deliveries - a.deliveries || a.driverId.localeCompare(b.driverId);
}

/** The leading drivers of two lists together. */
export function mergeStandingDrivers(kept: StandingDriver[], page: StandingDriver[], keep = STANDINGS_KEEP) {
  return [...kept, ...page].sort(compareStandingDrivers).slice(0, keep);
}

/** Two sets of carrier totals added together. */
export function mergeCarrierTotals(kept: CarrierTotal[], page: CarrierTotal[]) {
  const rows = new Map(kept.map((row) => [row.carrierKey, { ...row }]));
  for (const row of page) {
    const total = rows.get(row.carrierKey);
    if (!total) {
      rows.set(row.carrierKey, { ...row });
      continue;
    }
    total.drivers += row.drivers;
    total.loads += row.loads;
    total.miles += row.miles;
    total.onTime += row.onTime;
  }
  return [...rows.values()];
}

/** Carrier totals as the edition's standings rows, by miles: the weekly job's rule. */
export function carrierStandingsOf(totals: CarrierTotal[]) {
  return totals
    .filter((row) => row.loads > 0)
    .map((row) => ({
      carrierKey: row.carrierKey, drivers: row.drivers, loads: row.loads, miles: row.miles,
      onTimeRate: Math.round(row.onTime * 1000 / row.loads) / 10,
    }))
    .sort((a, b) => b.miles - a.miles || a.carrierKey.localeCompare(b.carrierKey));
}

export async function beginStandingsRun(ctx: MutationCtx, now: number) {
  if (paperModeNow() === "off") return { status: "off" as const };
  const state = await ensurePaperState(ctx, now);
  const periodStart = state.periodStart ?? weekStartMs(now);
  await ctx.db.patch(state._id, {
    standingsBuild: { periodStart, cursor: null, done: false, drivers: [], carriers: [] },
    updatedAt: now,
  });
  return { status: "building" as const, periodStart };
}

export const beginStandings = internalMutation({
  args: { now: v.number() },
  handler: (ctx, args) => beginStandingsRun(ctx, args.now),
});

export async function scanStandingsRun(ctx: MutationCtx, now: number) {
  const state = await ensurePaperState(ctx, now);
  const build = state.standingsBuild;
  if (!build) throw new Error("No standings build is open");
  if (build.done) return { done: true };
  const page = await ctx.db.query("freightFateDrivers")
    .paginate({ numItems: SCAN_PAGE, cursor: build.cursor });
  const drivers: StandingDriver[] = [];
  const carriers: CarrierTotal[] = [];
  for (const driver of page.page) {
    if (!paperNameable(driver)) continue;
    const [snapshot, ledger] = await Promise.all([
      ctx.db.query("freightFateProfileSnapshots")
        .withIndex("by_driver", (q) => q.eq("driverId", driver.driverId)).unique(),
      ctx.db.query("freightFatePaperLedger")
        .withIndex("by_driver", (q) => q.eq("driverId", driver.driverId)).unique(),
    ]);
    if (!snapshot || !ledger) continue;
    const week = driverWeek({
      driver, snapshot, ledger, tallies: [], weekKey: "",
      periodStart: build.periodStart, periodEnd: now, now,
    }).draft?.week;
    if (!week?.ranked) continue;
    if (week.miles > 0) drivers.push({ driverId: driver.driverId, miles: week.miles, deliveries: week.deliveries });
    if (week.deliveries > 0 && week.carrierKey) {
      carriers.push({
        carrierKey: week.carrierKey, drivers: 1, loads: week.deliveries, miles: week.miles, onTime: week.onTime,
      });
    }
  }
  await ctx.db.patch(state._id, {
    standingsBuild: {
      ...build,
      cursor: page.continueCursor,
      done: page.isDone,
      drivers: mergeStandingDrivers(build.drivers, drivers),
      carriers: mergeCarrierTotals(build.carriers, carriers),
    },
    updatedAt: now,
  });
  return { done: page.isDone };
}

export const scanStandings = internalMutation({
  args: { now: v.number() },
  handler: (ctx, args) => scanStandingsRun(ctx, args.now),
});

/** Puts the finished standings on the newest edition. */
export async function finishStandingsRun(ctx: MutationCtx, now: number) {
  const state = await ensurePaperState(ctx, now);
  const build = state.standingsBuild;
  if (!build) return { status: "no_build" as const };
  if (!build.done) throw new Error("The standings scan did not finish");
  await ctx.db.patch(state._id, { standingsBuild: undefined, updatedAt: now });
  const edition = await ctx.db.query("freightFatePaperEditions").withIndex("by_issue").order("desc").first();
  if (!edition) return { status: "no_edition" as const };
  const standingsSoFar = {
    periodStart: build.periodStart,
    asOf: now,
    drivers: build.drivers,
    carriers: carrierStandingsOf(build.carriers),
  };
  await ctx.db.patch(edition._id, { standingsSoFar });
  return { status: "done" as const, issue: edition.issue, drivers: build.drivers.length, carriers: standingsSoFar.carriers.length };
}

export const finishStandings = internalMutation({
  args: { now: v.number() },
  handler: (ctx, args) => finishStandingsRun(ctx, args.now),
});
