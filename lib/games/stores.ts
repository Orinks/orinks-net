// The storage @hearken/online needs, kept in Convex (convex/games.ts). Each
// call carries GAMES_SERVER_SECRET, which only this server holds, and every
// token and device code is hashed before it leaves here.
import { createHash } from "node:crypto";
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { guestName } from "@/lib/hearken-online";
import type { Accounts, Claim, Limiter, Runs, SaveStore } from "@/lib/hearken-online";

export function hashSecret(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function gamesServerSecret() {
  const secret = process.env.GAMES_SERVER_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

export type GameStores = { accounts: Accounts; runs: Runs; limiter: Limiter; saves?: SaveStore };

/** Synced files in Convex (convex/gamesSaves.ts). */
export function convexSaves(client: ConvexHttpClient, secret: string, game: string): SaveStore {
  return {
    head: (playerId, name) => client.query(anyApi.gamesSaves.head, { secret, game, playerId, name }),
    async read(playerId, name) {
      const row = await client.query(anyApi.gamesSaves.read, { secret, game, playerId, name });
      return row ? { ...row, content: new Uint8Array(row.content) } : null;
    },
    write: (playerId, name, save) =>
      client.mutation(anyApi.gamesSaves.store, {
        secret,
        game,
        playerId,
        name,
        base: save.base,
        format: save.format,
        hash: save.hash,
        content: save.content.slice().buffer,
        now: save.at,
      }),
  };
}

// How long a claimed run with no reply holds before it may be claimed
// again: a request that died partway frees its run after this.
const STALE_CLAIM_MS = 120_000;

export function convexStores(input: {
  client: ConvexHttpClient;
  secret: string;
  game: string;
  connectUrl: string;
}): GameStores {
  const { client, secret, game } = input;
  const now = () => Date.now();
  return {
    accounts: {
      player: (token) => client.query(anyApi.games.playerForToken, { secret, game, tokenHash: hashSecret(token) }),
      async startActivation({ guest }) {
        const started = await client.mutation(anyApi.games.startActivation, {
          secret,
          game,
          now: now(),
          guestId: guest?.guest ? guest.id : undefined,
        });
        return {
          device_code: started.deviceCode,
          user_code: started.userCode,
          verify_url: input.connectUrl,
          // The same page with the code filled in, which the game opens in
          // the player's browser. The game's id goes along, so the page can
          // ask a new player for a name before the first submit.
          verify_url_complete: `${input.connectUrl}?code=${encodeURIComponent(started.userCode)}&game=${encodeURIComponent(game)}`,
          expires_in: started.expiresIn,
          interval: 5,
        };
      },
      pollActivation: (deviceCode) =>
        client.mutation(anyApi.games.pollActivation, {
          secret,
          game,
          deviceCodeHash: hashSecret(deviceCode),
          now: now(),
        }),
      // Guests: the name is picked here, from Hearken's word lists, and
      // never typed by a player.
      async createGuest() {
        const name = guestName();
        const made = await client.mutation(anyApi.games.createGuest, { secret, game, name, now: now() });
        return { token: made.token, name, player: { id: made.playerId, name, guest: true } };
      },
      async renameGuest(player) {
        if (!player.guest) return null;
        const name = guestName();
        const done = await client.mutation(anyApi.games.renameGuest, { secret, game, playerId: player.id, name });
        return done ? name : null;
      },
    },
    runs: {
      async claim(key, record): Promise<Claim> {
        const answer = await client.mutation(anyApi.games.claimRun, {
          secret,
          game,
          key,
          playerId: record.player,
          kind: record.kind,
          staleMs: STALE_CLAIM_MS,
          now: now(),
        });
        if (answer.claimed) return answer;
        // A finished run's reply comes back as JSON text (see completeRun);
        // no reply at all means another request is still working on it.
        const { player, replyJson } = answer.existing;
        return { claimed: false, existing: replyJson === undefined ? { player } : { player, reply: JSON.parse(replyJson) } };
      },
      async complete(key, claim, reply) {
        if (!claim.claimed) return;
        await client.mutation(anyApi.games.completeRun, {
          secret,
          game,
          key,
          nonce: claim.nonce,
          replyJson: JSON.stringify(reply ?? null),
        });
      },
      async release(key, claim) {
        if (!claim.claimed) return;
        await client.mutation(anyApi.games.releaseRun, { secret, game, key, nonce: claim.nonce });
      },
    },
    limiter: {
      // convex/games.ts counts per minute, the only window the service asks for.
      allow: (key, limit) =>
        client.mutation(anyApi.games.consumeRateLimit, { secret, key: `${game}:${key}`, limit, now: now() }),
    },
  };
}
