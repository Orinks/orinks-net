import { describe, expect, it, vi } from "vitest";
import { handleWriterRequest, type WriterAi } from "./freight-fate-paper-writer-route";
import { writerSignatureHeader } from "./freight-fate-paper-writer-sign";
import { WRITER_MODEL } from "./freight-fate-paper-writer";
import { POST } from "@/app/api/freight-fate/news/write/route";

const SECRET = "test-secret";
const NOW = 1_765_400_000_000;
const URL = "https://example.test/api/freight-fate/news/write";

function goodBody(fields: Record<string, unknown> = {}) {
  return JSON.stringify({
    model: WRITER_MODEL,
    messages: [
      { role: "system", content: "You write." },
      { role: "user", content: "Write the piece now." },
    ],
    max_tokens: 450,
    temperature: 0.6,
    ...fields,
  });
}

async function signed(body: string, at = NOW, secret = SECRET): Promise<Request> {
  return new Request(URL, {
    method: "POST",
    body,
    headers: { "content-type": "application/json", "x-paper-writer-signature": await writerSignatureHeader(secret, at, body) },
  });
}

/** A fake binding. No test reaches the real one. */
function fakeAi(result: unknown | (() => Promise<unknown>)) {
  const run = vi.fn(async () => (typeof result === "function" ? (result as () => Promise<unknown>)() : result));
  return { ai: { run } as WriterAi, run };
}

function deps(ai: WriterAi | null, secret: string | undefined = SECRET, noSecret = false) {
  return { secret: noSecret ? undefined : secret, ai, now: () => NOW, log: vi.fn() };
}

async function call(request: Request, d: ReturnType<typeof deps>) {
  const response = await handleWriterRequest(request, d);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

describe("POST /api/freight-fate/news/write", () => {
  it("answers 503 without the secret or the binding", async () => {
    const { ai, run } = fakeAi({ response: "Text." });
    expect(await call(await signed(goodBody()), deps(ai, undefined, true))).toEqual({ status: 503, body: { error: "unavailable" } });
    expect(await call(await signed(goodBody()), deps(null))).toEqual({ status: 503, body: { error: "unavailable" } });
    expect(run).not.toHaveBeenCalled();
  });

  it("answers 401 for a missing, wrong or old signature", async () => {
    const { ai, run } = fakeAi({ response: "Text." });
    const unsigned = new Request(URL, { method: "POST", body: goodBody() });
    expect((await call(unsigned, deps(ai))).status).toBe(401);
    expect((await call(await signed(goodBody(), NOW, "wrong"), deps(ai))).status).toBe(401);
    expect((await call(await signed(goodBody(), NOW - 301_000), deps(ai))).status).toBe(401);
    const tampered = await signed(goodBody());
    const changed = new Request(URL, { method: "POST", body: goodBody({ temperature: 0.5 }), headers: tampered.headers });
    expect((await call(changed, deps(ai))).status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("answers 413 for a body over 16,384 bytes", async () => {
    const { ai, run } = fakeAi({ response: "Text." });
    const body = goodBody({ messages: [{ role: "system", content: "x".repeat(16_400) }, { role: "user", content: "y" }] });
    expect((await call(await signed(body), deps(ai))).status).toBe(413);
    expect(run).not.toHaveBeenCalled();
  });

  it("answers 400 for a bad request", async () => {
    const { ai, run } = fakeAi({ response: "Text." });
    const bad = [
      "not json",
      goodBody({ model: "@cf/meta/llama-3.1-8b-instruct" }),
      goodBody({ messages: [{ role: "user", content: "only one" }] }),
      goodBody({ messages: Array.from({ length: 5 }, () => ({ role: "user", content: "x" })) }),
      goodBody({ messages: [{ role: "tool", content: "x" }, { role: "user", content: "x" }] }),
      goodBody({ messages: [{ role: "system", content: 1 }, { role: "user", content: "x" }] }),
      goodBody({ max_tokens: 601 }),
      goodBody({ max_tokens: "450" }),
      goodBody({ temperature: 1.1 }),
      goodBody({ temperature: -0.1 }),
    ];
    for (const body of bad) {
      expect(await call(await signed(body), deps(ai))).toEqual({ status: 400, body: { error: "bad_request" } });
    }
    expect(run).not.toHaveBeenCalled();
  });

  it("answers 502 when the model throws or returns no text, without the error", async () => {
    const thrown = fakeAi(() => Promise.reject(new Error("secret detail")));
    const d = deps(thrown.ai);
    expect(await call(await signed(goodBody()), d)).toEqual({ status: 502, body: { error: "writer_failed" } });
    expect(d.log).toHaveBeenCalled();
    for (const result of [{ response: "" }, { response: "   " }, {}, null, "text"]) {
      expect(await call(await signed(goodBody()), deps(fakeAi(result).ai))).toEqual({ status: 502, body: { error: "writer_failed" } });
    }
  });

  it("answers 200 with the model's text", async () => {
    const { ai, run } = fakeAi({ response: "Troopers wrote 23 citations this week.", usage: {} });
    expect(await call(await signed(goodBody()), deps(ai))).toEqual({
      status: 200,
      body: { text: "Troopers wrote 23 citations this week." },
    });
    expect(run).toHaveBeenCalledWith(WRITER_MODEL, {
      messages: [
        { role: "system", content: "You write." },
        { role: "user", content: "Write the piece now." },
      ],
      max_tokens: 450,
      temperature: 0.6,
    });
  });

  it("the route answers 503 outside a Worker with no secret", async () => {
    const before = process.env.GAMES_SERVER_SECRET;
    delete process.env.GAMES_SERVER_SECRET;
    try {
      const response = await POST(new Request(URL, { method: "POST", body: goodBody() }));
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
    } finally {
      if (before !== undefined) process.env.GAMES_SERVER_SECRET = before;
    }
  });
});
