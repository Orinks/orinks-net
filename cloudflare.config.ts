import { bindings, defineConfig, defineWorker, exports } from "cf/config";

// Runtime configuration for the Worker. Only names declared under `env` reach
// the Worker (as `env.X` and, with nodejs_compat, as `process.env.X`).
//
// NEXT_PUBLIC_* values are NOT read here: they are inlined into the bundle at
// build time, so they must be present in the build environment instead (see
// CLOUDFLARE.md).
//
// Secrets are declared without a value. Locally they come from .dev.vars;
// in a deployed Worker they are set with `cf workers secrets put NAME` /
// `wrangler secret put NAME` (or the dashboard). A declared secret that is
// missing only produces a warning.
//
// Two targets, picked with the Vite/cf mode:
//
//   --mode preview     -> Worker "orinks-net-preview" on workers.dev.
//                         Not indexed (robots.txt disallows everything) and
//                         counts visits under its own "cloudflare-preview"
//                         key, never the production counter.
//   --mode production  -> Worker "orinks-net", the real site. This is what
//                         orinks.net is attached to at cutover.
//
// Any other mode (including `vite dev`'s "development") is treated as a
// non-production preview so nothing outside the explicit production deploy
// can claim the production counter or be indexed.
export default defineConfig(({ mode }) => {
  const production = mode === "production";
  // Secrets only the production Worker requires. The preview leaves them
  // out on purpose: without RESEND_API_KEY it cannot send contact email,
  // without VAPID_PRIVATE_KEY / BUILD_NOTIFICATION_TOKEN it cannot send push
  // notifications, and the GitHub / Last.fm / Spotify panels fall back to
  // their signed-out or empty states. (A secret set later in the dashboard
  // still reaches the Worker; declaring it here only makes deploys insist
  // on it.)
  const productionSecret = () => (production ? bindings.secret() : undefined);

  return {
    worker: defineWorker({
      name: production ? "orinks-net" : "orinks-net-preview",
      // The site (vinext) and the Durable Object classes it exports.
      entrypoint: "./worker/index.js",
      exports: {
        // Hearken games' rooms: matches and chat between players, one
        // object per game, in SQLite (lib/games/rooms-object.js).
        GameRooms: exports.durableObject({ storage: "sqlite" }),
        // Studio Bridge: each user's computers and the connection to one
        // (lib/studio-bridge/bridge-object.js).
        StudioBridge: exports.durableObject({ storage: "sqlite" }),
      },
      // Keep this at or below the date the installed workerd supports.
      compatibilityDate: "2026-10-23",
      compatibilityFlags: ["nodejs_compat"],
      // The production Worker is served only on orinks.net / www.orinks.net;
      // a workers.dev copy would be one more indexable mirror of the site.
      workersDev: !production,
      // No per-version preview URLs: each would be one more public copy of
      // the site for crawlers to find.
      previewUrls: false,
      observability: { enabled: true },
      assets: {
        htmlHandling: "none",
        notFoundHandling: "none",
        runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
      },
      env: {
        ASSETS: bindings.assets(),
        // Backs unstable_cache / ISR (vinext's KV data cache).
        VINEXT_KV_CACHE: bindings.kv(),
        // The rooms of each Hearken game (lib/games/rooms-object.js).
        GAME_ROOMS: bindings.durableObject({
          worker: production ? "orinks-net" : "orinks-net-preview",
          exportName: "GameRooms",
        }),
        STUDIO_BRIDGE: bindings.durableObject({
          worker: production ? "orinks-net" : "orinks-net-preview",
          exportName: "StudioBridge",
        }),

        // Workers AI. Two users: the paper's writers, through the signed
        // endpoint app/api/freight-fate/news/write, and the translation of
        // contact form mail and problem reports (lib/message-translate.ts).
        // No `dev.remote`: a local run has no model, so it can never spend
        // the account's allowance.
        AI: bindings.ai(),

        // Plain, non-secret runtime values.
        // The site reads VERCEL_ENV for robots.txt (only "production" is
        // indexed) and the visit counter's bucket.
        VERCEL_ENV: bindings.text(production ? "production" : "preview"),
        VISITOR_COUNTER_ENV: bindings.text(production ? "production" : "cloudflare-preview"),
        MASTODON_PROFILE_URL: bindings.text("https://mastodon.stickbear.me/@Orinks/"),
        VAPID_SUBJECT: bindings.text("mailto:notifications@orinks.net"),
        CONTACT_FROM_EMAIL: bindings.text("orinks.net contact <contact@orinks.net>"),
        CONTACT_TO_EMAIL: bindings.text("orin8722@gmail.com"),
        // Client addresses and IPv4 ranges whose problem reports
        // (/api/problem-reports) are refused, separated by commas or spaces.
        PROBLEM_REPORT_BLOCK: bindings.text(""),
        // Public Vercel Blob URL of the Freight Fate music pack
        // (/downloads/music.pak redirects to it).
        FREIGHT_FATE_MUSIC_BLOB_URL: bindings.secret(),

        // Secrets every Worker needs.
        CONVEX_URL: bindings.secret(),
        CLERK_SECRET_KEY: bindings.secret(),
        GITHUB_TOKEN: productionSecret(),
        LASTFM_API_KEY: productionSecret(),
        LASTFM_USERNAME: productionSecret(),
        SPOTIFY_CLIENT_ID: productionSecret(),
        SPOTIFY_CLIENT_SECRET: productionSecret(),
        SPOTIFY_REFRESH_TOKEN: productionSecret(),
        SPOTIFY_REDIRECT_URI: productionSecret(),
        SPOTIFY_LOGIN_KEY: productionSecret(),
        VAPID_PRIVATE_KEY: productionSecret(),
        RESEND_API_KEY: productionSecret(),
        // The Hearken games' secrets (lib/games/stores.ts, lib/wickets-online),
        // made and set by the deploy workflow's "games-secrets" run. The
        // games service and the problem-report relay's daily counters call
        // Convex with GAMES_SERVER_SECRET. The preview has none, so its
        // /api/games/ answers 503: it shares the production Convex
        // deployment, and must not write to it.
        GAMES_SERVER_SECRET: productionSecret(),
        WICKETS_SEED_SECRET: productionSecret(),
        BUILD_NOTIFICATION_TOKEN: productionSecret(),
      },
    }),
  };
});
