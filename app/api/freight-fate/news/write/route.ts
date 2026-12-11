// The paper's writer endpoint: see lib/freight-fate-paper-writer-route.ts.
// Only the paper's backend calls it, signed with GAMES_SERVER_SECRET. The
// preview Worker holds no secret, so it answers 503.
import { handleWriterRequest, type WriterAi } from "@/lib/freight-fate-paper-writer-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The Workers AI binding, on Cloudflare Workers only. */
async function aiBinding(): Promise<WriterAi | null> {
  try {
    // A variable specifier keeps next build and vitest from resolving the
    // Workers-only module (as the games route does).
    const specifier = "cloudflare:workers";
    const mod = (await import(/* webpackIgnore: true */ /* @vite-ignore */ specifier)) as {
      env?: { AI?: WriterAi };
    };
    return mod.env?.AI ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  return handleWriterRequest(request, {
    secret: process.env.GAMES_SERVER_SECRET,
    ai: await aiBinding(),
    now: Date.now,
  });
}
