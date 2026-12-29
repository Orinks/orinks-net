/// <reference types="vite/client" />
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { convexTest } from "convex-test";
import schema from "./schema";
import { api } from "./_generated/api";
import { ACTIVATION_ALPHABET, ACTIVATION_CLAIM_LIMIT, hashDeviceCode } from "./freightFateActivation";
import { MAX_DEVICE_TOKENS } from "./freightFate";
import { sha256Hex } from "./games";

const SECRET = "test-games-secret-that-is-long-enough-0000";
const NOW = 1_760_000_000_000;
const SUBJECT = "user_connectpage";
const MACHINE = "a1b2c3d4e5f60718293a4b5c6d7e8f90";

function setup() {
  return convexTest(schema, import.meta.glob("./**/*.ts"));
}
type T = ReturnType<typeof setup>;

// Both claims read the server's clock, so the tests set it. Only Date is
// faked: convex-test's scheduler still runs on real timers.
beforeEach(() => {
  process.env.GAMES_SERVER_SECRET = SECRET;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  delete process.env.GAMES_SERVER_SECRET;
  vi.useRealTimers();
});

const signedIn = (t: T, subject = SUBJECT) => t.withIdentity({ subject });

async function startFreightFate(t: T, extra: { machineKey?: string; guestDriverId?: string; guestTokenHash?: string } = {}) {
  return await t.mutation(api.freightFateActivation.startActivation, { clientKey: "203.0.113.5", now: NOW, ...extra });
}

async function startShared(t: T, game = "wickets") {
  return await t.mutation(api.games.startActivation, { secret: SECRET, game, now: NOW });
}

async function redeem(t: T, deviceCode: string) {
  return await t.mutation(api.freightFateActivation.redeemActivation, {
    deviceCodeHash: await hashDeviceCode(deviceCode),
    now: NOW + 2_000,
  });
}

async function makeDriver(t: T, subject = SUBJECT, displayName = "Rig Hauler") {
  return await signedIn(t, subject).mutation(api.freightFate.provisionDriver, {
    displayName,
    visibility: "public",
    now: NOW,
  });
}

// A player made the way the shared page makes one: a shared game code
// claimed with a name.
async function makePlayer(t: T, subject = SUBJECT, displayName = "Ada Lovelace") {
  const started = await startShared(t);
  const claimed = await signedIn(t, subject).mutation(api.games.claimActivation, {
    userCode: started.userCode,
    displayName,
  });
  if (!claimed.ok) throw new Error("player not made");
}

async function sha256(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const drivers = (t: T) => t.run(async (ctx) => await ctx.db.query("freightFateDrivers").collect());
const devices = (t: T) => t.run(async (ctx) => await ctx.db.query("freightFateDeviceTokens").collect());
const spentUnits = (t: T) =>
  t.run(async (ctx) => (await ctx.db.query("freightFateRateLimits").collect()).reduce((sum, row) => sum + row.count, 0));

describe("a Freight Fate code on the shared page", () => {
  test("an account with a driver connects without being asked for a name", async () => {
    const t = setup();
    const { driverId } = await makeDriver(t);
    const started = await startFreightFate(t);
    const claimed = await signedIn(t).mutation(api.connect.claimCode, {
      userCode: started.userCode,
      displayName: "Someone Else",
      label: "Kitchen PC",
    });
    expect(claimed).toEqual({ ok: true, game: "freight-fate" });

    // The same device token as /activate gives, and no rename.
    const redeemed = await redeem(t, started.deviceCode);
    expect(redeemed).toMatchObject({ driverId, displayName: "Rig Hauler" });
    expect((await drivers(t)).map((d) => d.displayName)).toEqual(["Rig Hauler"]);
    expect((await devices(t)).map((d) => d.label)).toEqual(["Kitchen PC"]);
    const token = (redeemed as { token: string }).token;
    expect((await devices(t))[0]).toMatchObject({ driverId, tokenHash: await sha256(token) });
  });

  test("an account with a player but no driver gets a driver named after the player", async () => {
    const t = setup();
    await makePlayer(t, SUBJECT, "Ada Lovelace");
    const started = await startFreightFate(t);
    const claimed = await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode });
    expect(claimed).toEqual({ ok: true, game: "freight-fate" });
    expect(await redeem(t, started.deviceCode)).toMatchObject({ displayName: "Ada Lovelace" });
    const [driver] = await drivers(t);
    expect(driver).toMatchObject({ displayName: "Ada Lovelace", authSubject: SUBJECT, visibility: "private" });
  });

  test("a player name another driver holds asks for a name instead", async () => {
    const t = setup();
    await makeDriver(t, "user_someoneelse", "Ada Lovelace");
    await makePlayer(t, SUBJECT, "Ada Lovelace");
    const started = await startFreightFate(t);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: false,
      code: "name_needed",
      game: "freight-fate",
    });
    expect(await drivers(t)).toHaveLength(1);

    // The name the player then types becomes the driver, under driver rules.
    expect(
      await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode, displayName: "Ada Lovelace" }),
    ).toEqual({ ok: false, code: "name_taken" });
    expect(
      await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode, displayName: "Countess Ada" }),
    ).toEqual({ ok: true, game: "freight-fate" });
    expect((await drivers(t)).map((d) => d.displayName).sort()).toEqual(["Ada Lovelace", "Countess Ada"]);
  });

  test("an account with neither is asked for a name, and the typed name becomes the driver", async () => {
    const t = setup();
    const started = await startFreightFate(t);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: false,
      code: "name_needed",
      game: "freight-fate",
    });
    expect(
      await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode, displayName: "!!!" }),
    ).toMatchObject({ ok: false, code: "name_rejected" });
    expect(await drivers(t)).toHaveLength(0);
    expect(
      await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode, displayName: "Night Hauler" }),
    ).toEqual({ ok: true, game: "freight-fate" });
    expect((await drivers(t)).map((d) => d.displayName)).toEqual(["Night Hauler"]);
    // No player is made for a Freight Fate code.
    expect(await t.run(async (ctx) => await ctx.db.query("gamesPlayers").collect())).toHaveLength(0);
  });

  test("a dead code on an account with neither is refused before a name is asked", async () => {
    const t = setup();
    const started = await startFreightFate(t);
    vi.setSystemTime(NOW + 10 * 60_000 + 1);
    const before = await spentUnits(t);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: false,
      code: "unknown_code",
    });
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: "WKQR-3468" })).toEqual({
      ok: false,
      code: "unknown_code",
    });
    expect(await spentUnits(t)).toBe(before + 2);
    // /activate's claim still answers as it always has.
    expect(
      await signedIn(t).mutation(api.freightFateActivation.claimActivation, { userCode: "WKQR-3468" }),
    ).toEqual({ ok: false, code: "no_driver" });
  });

  test("a name typed for a hand-typed code is held to the driver rules", async () => {
    const t = setup();
    await makeDriver(t, "user_someoneelse", "Night Hauler");
    const started = await startFreightFate(t);
    expect(
      await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode, displayName: "night hauler" }),
    ).toEqual({ ok: false, code: "name_taken" });
  });

  test("a code typed by hand lists the computer as My computer, and one connecting again keeps its name", async () => {
    const t = setup();
    await makeDriver(t);
    const first = await startFreightFate(t, { machineKey: MACHINE });
    await signedIn(t).mutation(api.connect.claimCode, { userCode: first.userCode });
    await redeem(t, first.deviceCode);
    expect((await devices(t)).map((d) => d.label)).toEqual(["My computer"]);

    await t.run(async (ctx) => {
      const [row] = await ctx.db.query("freightFateDeviceTokens").collect();
      await ctx.db.patch(row._id, { label: "Den laptop" });
    });
    const again = await startFreightFate(t, { machineKey: MACHINE });
    await signedIn(t).mutation(api.connect.claimCode, { userCode: again.userCode });
    await redeem(t, again.deviceCode);
    expect((await devices(t)).map((d) => d.label)).toEqual(["Den laptop"]);
  });

  test("the ten-computer cap refuses with its own answer", async () => {
    const t = setup();
    const { driverId } = await makeDriver(t);
    await t.run(async (ctx) => {
      for (let i = 0; i < MAX_DEVICE_TOKENS; i += 1) {
        await ctx.db.insert("freightFateDeviceTokens", {
          driverId,
          tokenHash: `seeded-token-hash-${i}`,
          label: `PC ${i + 1}`,
          createdAt: NOW,
        });
      }
    });
    const started = await startFreightFate(t);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: false,
      code: "too_many_computers",
    });
    expect(await devices(t)).toHaveLength(MAX_DEVICE_TOKENS);
  });

  test("a guest's code is adopted by an account with no driver, even one with a player", async () => {
    for (const withPlayer of [false, true]) {
      const t = setup();
      if (withPlayer) await makePlayer(t);
      const guest = await t.mutation(api.freightFateGuests.createGuest, {
        clientKey: "203.0.113.5",
        name: "Copper Fox 12",
        now: NOW,
      });
      if (!guest.ok) throw new Error("guest not made");
      const started = await startFreightFate(t, {
        guestDriverId: guest.driverId,
        guestTokenHash: await sha256(guest.token),
      });
      expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
        ok: true,
        game: "freight-fate",
      });
      expect(await redeem(t, started.deviceCode)).toMatchObject({
        driverId: guest.driverId,
        displayName: "Copper Fox 12",
      });
      const [driver] = await drivers(t);
      expect(driver).toMatchObject({ driverId: guest.driverId, authSubject: SUBJECT });
      expect(driver.guest).toBeUndefined();
    }
  });

  test("an expired code and an unknown code get the same answer", async () => {
    const t = setup();
    await makeDriver(t);
    const started = await startFreightFate(t);
    vi.setSystemTime(NOW + 10 * 60_000 + 1);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: false,
      code: "unknown_code",
    });
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: "WKQR-3468" })).toEqual({
      ok: false,
      code: "unknown_code",
    });
  });

  test("signed out is its own answer", async () => {
    const t = setup();
    const started = await startFreightFate(t);
    expect(await t.mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: false,
      code: "not_signed_in",
    });
  });
});

describe("a shared game code on the shared page", () => {
  test("claims for the account's player, as games.claimActivation does", async () => {
    const t = setup();
    await makePlayer(t);
    const started = await startShared(t, "wickets");
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: true,
      game: "wickets",
    });
    const polled = await t.mutation(api.games.pollActivation, {
      secret: SECRET,
      game: "wickets",
      deviceCodeHash: await sha256Hex(started.deviceCode),
      now: NOW + 2_000,
    });
    expect(polled).toMatchObject({ status: "ready", name: "Ada Lovelace" });
    expect(await drivers(t)).toHaveLength(0);
  });

  test("an account with no player is asked for a name, then the name makes the player", async () => {
    const t = setup();
    await makeDriver(t);
    const started = await startShared(t, "wickets");
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: false,
      code: "name_needed",
      game: "wickets",
    });
    expect(
      await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode, displayName: "Ada Lovelace" }),
    ).toEqual({ ok: true, game: "wickets" });
    const players = await t.run(async (ctx) => await ctx.db.query("gamesPlayers").collect());
    expect(players.map((p) => p.displayName)).toEqual(["Ada Lovelace"]);
  });

  test("a dead code on an account with no player is refused before a name is asked", async () => {
    const t = setup();
    const expired = await startShared(t, "wickets");
    const claimed = await startShared(t, "wickets");
    await makePlayer(t, "user_other", "Bo Peep");
    await signedIn(t, "user_other").mutation(api.connect.claimCode, { userCode: claimed.userCode });
    vi.setSystemTime(NOW + 10 * 60_000 + 1);
    const before = await spentUnits(t);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: expired.userCode })).toEqual({
      ok: false,
      code: "unknown_code",
    });
    vi.setSystemTime(NOW);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: claimed.userCode })).toEqual({
      ok: false,
      code: "unknown_code",
    });
    expect(await spentUnits(t)).toBe(before + 2);
  });
});

describe("the rate limit", () => {
  test("every call spends exactly one unit, whichever table answers", async () => {
    const t = setup();
    const shared = await startShared(t);
    const ours = await startFreightFate(t);
    const before = await spentUnits(t);
    // No player, no driver, no name: both kinds ask for a name.
    await signedIn(t).mutation(api.connect.claimCode, { userCode: shared.userCode });
    expect(await spentUnits(t)).toBe(before + 1);
    await signedIn(t).mutation(api.connect.claimCode, { userCode: ours.userCode });
    expect(await spentUnits(t)).toBe(before + 2);
    await signedIn(t).mutation(api.connect.claimCode, { userCode: "WKQR-3468" });
    expect(await spentUnits(t)).toBe(before + 3);
    await signedIn(t).mutation(api.connect.claimCode, { userCode: shared.userCode, displayName: "Ada Lovelace" });
    expect(await spentUnits(t)).toBe(before + 4);
    await signedIn(t).mutation(api.connect.claimCode, { userCode: ours.userCode, displayName: "Night Hauler" });
    expect(await spentUnits(t)).toBe(before + 5);
  });

  test("peeking at a guest's code spends one unit too", async () => {
    for (const withPlayer of [false, true]) {
      const t = setup();
      if (withPlayer) await makePlayer(t);
      const guest = await t.mutation(api.freightFateGuests.createGuest, {
        clientKey: "203.0.113.5",
        name: "Copper Fox 12",
        now: NOW,
      });
      if (!guest.ok) throw new Error("guest not made");
      const started = await startFreightFate(t, {
        guestDriverId: guest.driverId,
        guestTokenHash: await sha256(guest.token),
      });
      const before = await spentUnits(t);
      expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
        ok: true,
        game: "freight-fate",
      });
      expect(await spentUnits(t)).toBe(before + 1);
    }
  });

  test("a player's name standing in for a typed one spends one unit", async () => {
    const t = setup();
    await makePlayer(t);
    const started = await startFreightFate(t);
    const before = await spentUnits(t);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: true,
      game: "freight-fate",
    });
    expect(await spentUnits(t)).toBe(before + 1);
  });

  test("guessing codes runs out", async () => {
    const t = setup();
    await makeDriver(t);
    for (let i = 0; i < ACTIVATION_CLAIM_LIMIT; i += 1) {
      expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: "WKQR-3468" })).toEqual({
        ok: false,
        code: "unknown_code",
      });
    }
    const started = await startFreightFate(t);
    expect(await signedIn(t).mutation(api.connect.claimCode, { userCode: started.userCode })).toEqual({
      ok: false,
      code: "rate_limited",
    });
  });
});

// Makes the first code drawn repeat `taken`, and every later draw fresh.
function repeatOnce(taken: string) {
  let calls = 0;
  const fake = (array: Uint8Array) => {
    calls += 1;
    if (calls === 1 && array.length === taken.length) {
      for (let i = 0; i < array.length; i += 1) array[i] = ACTIVATION_ALPHABET.indexOf(taken[i]);
      return array;
    }
    for (let i = 0; i < array.length; i += 1) array[i] = (i * 7 + calls) % 256;
    return array;
  };
  const spy = vi
    .spyOn(globalThis.crypto, "getRandomValues")
    .mockImplementation(fake as unknown as typeof crypto.getRandomValues);
  return { calls: () => calls, restore: () => spy.mockRestore() };
}

describe("minting", () => {
  test("a Freight Fate code is never one a shared game code already holds", async () => {
    const t = setup();
    const taken = (await startShared(t)).userCode.replace("-", "");
    const draws = repeatOnce(taken);
    try {
      const started = await startFreightFate(t);
      expect(started.userCode).not.toBe(taken);
      expect(draws.calls()).toBeGreaterThanOrEqual(2);
    } finally {
      draws.restore();
    }
  });

  test("a shared game code is never one a Freight Fate code already holds", async () => {
    const t = setup();
    const taken = (await startFreightFate(t)).userCode;
    const draws = repeatOnce(taken);
    try {
      const started = await startShared(t);
      expect(started.userCode.replace("-", "")).not.toBe(taken);
      expect(draws.calls()).toBeGreaterThanOrEqual(2);
    } finally {
      draws.restore();
    }
  });
});
