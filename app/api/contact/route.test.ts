import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

// The check itself runs on Convex; here the client calls the same code
// directly, so Cloudflare's answers still come through the fetch mock below.
let convexReachable = true;
vi.mock("@/lib/convex", async () => {
  const { humanCheck } = await import("@/convex/turnstile");
  return {
    getConvexClient: () =>
      convexReachable
        ? { action: (_ref: unknown, args: { token: string; remoteIp?: string }) => humanCheck(args.token, args.remoteIp) }
        : null,
  };
});

// No test reaches Workers AI: the binding is a fake when a test sets one.
let fakeAi: { run: (model: string, inputs: Record<string, unknown>) => Promise<unknown> } | null = null;
vi.mock("@/lib/message-translate", async () => {
  const actual = await vi.importActual<typeof import("@/lib/message-translate")>("@/lib/message-translate");
  return { ...actual, workersAiBinding: async () => fakeAi };
});

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const RESEND_SEND_URL = "https://api.resend.com/emails";

const valid = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  subject: "About AccessiWeather",
  message: "The forecast view reads beautifully in NVDA.",
  turnstileToken: "token-from-widget",
};

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://orinks.net/api/contact", {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...headers },
    method: "POST",
  });
}

/** Routes fetch by URL so a test can fail the captcha and the send separately. */
function mockFetch(options: {
  turnstile?: { ok?: boolean; status?: number; codes?: string[] };
  resend?: { status?: number };
}) {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    void init;
    const url = typeof input === "string" ? input : input.toString();

    if (url === TURNSTILE_VERIFY_URL) {
      const { ok = true, status = 200, codes = [] } = options.turnstile ?? {};
      return new Response(JSON.stringify({ "error-codes": codes, success: ok }), { status });
    }

    if (url === RESEND_SEND_URL) {
      const { status = 200 } = options.resend ?? {};
      return new Response(JSON.stringify({ id: "sent-id" }), { status });
    }

    throw new Error(`unexpected fetch to ${url}`);
  });
}

beforeEach(() => {
  convexReachable = true;
  fakeAi = null;
  vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("CONTACT_FROM_EMAIL", "orinks.net <contact@orinks.net>");
  vi.stubEnv("CONTACT_TO_EMAIL", "orin8722@gmail.com");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/contact", () => {
  it("verifies the captcha and sends the mail for a good submission", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(post(valid));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });

    const sendCall = fetchMock.mock.calls.find(([url]) => url === RESEND_SEND_URL);
    expect(sendCall).toBeDefined();

    const sent = JSON.parse(sendCall![1]!.body as string);
    expect(sent.to).toEqual(["orin8722@gmail.com"]);
    expect(sent.from).toBe("orinks.net <contact@orinks.net>");
    // The sender's address must ride on Reply-To, never on From.
    expect(sent.reply_to).toBe("Ada Lovelace <ada@example.com>");
    expect(sent.subject).toBe("[orinks.net] About AccessiWeather");
  });

  it("passes the caller's IP to Cloudflare when a proxy supplied one", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);

    await POST(post(valid, { "x-forwarded-for": "203.0.113.7, 70.41.3.18" }));

    const verifyCall = fetchMock.mock.calls.find(([url]) => url === TURNSTILE_VERIFY_URL);
    const body = verifyCall![1]!.body as URLSearchParams;
    expect(body.get("remoteip")).toBe("203.0.113.7");
    expect(body.get("response")).toBe("token-from-widget");
  });

  it("rejects an invalid submission with per-field errors and never sends", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(post({ ...valid, email: "nope", message: "" }));

    expect(response.status).toBe(400);
    const payload = await response.json();
    expect(payload.fieldErrors.email).toBeTruthy();
    expect(payload.fieldErrors.message).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("names each refusal with a code beside its English text, for the translated form", async () => {
    vi.stubGlobal("fetch", mockFetch({}));

    const payload = await (await POST(post({ ...valid, email: "nope", message: "" }))).json();

    expect(payload).toEqual({
      code: "fields",
      error: "Some details need fixing before this can send.",
      fieldCodes: { email: "email.shape", message: "message.missing" },
      fieldErrors: {
        email: "Enter a complete email address, for example name@example.com.",
        message: "Enter your message.",
      },
    });

    const noToken = await (await POST(post({ ...valid, turnstileToken: "" }))).json();
    expect(noToken).toEqual({ captcha: true, code: "captchaMissing", error: "Confirm you are human, then send again." });
  });

  it("re-validates on the server even when the client would have passed", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);

    // A header-injection attempt that never went through the browser form.
    const response = await POST(post({ ...valid, subject: "Hi\nBcc: victim@example.com" }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for the captcha when no token was supplied", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(post({ ...valid, turnstileToken: "" }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ captcha: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not send when the captcha fails", async () => {
    const fetchMock = mockFetch({ turnstile: { ok: false } });
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(post(valid));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ captcha: true });
    expect(fetchMock.mock.calls.some(([url]) => url === RESEND_SEND_URL)).toBe(false);
  });

  it("tells the sender to retry when the token merely expired or was reused", async () => {
    vi.stubGlobal("fetch", mockFetch({ turnstile: { codes: ["timeout-or-duplicate"], ok: false } }));

    const payload = await (await POST(post(valid))).json();

    expect(payload.captcha).toBe(true);
    expect(payload.code).toBe("captchaExpired");
    expect(payload.error).toContain("expired");
  });

  it("reports a configuration problem instead of failing silently", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubGlobal("fetch", mockFetch({}));

    const response = await POST(post(valid));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      code: "unconfigured",
      error: "The contact form is not configured yet. Please email orin8722@gmail.com instead.",
    });
  });

  it("reports a configuration problem when the human check has no secret", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "[SENSITIVE]");
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(post(valid));

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a configuration problem when there is no backend to check with", async () => {
    convexReachable = false;
    vi.stubGlobal("fetch", mockFetch({}));

    expect((await POST(post(valid))).status).toBe(503);
  });

  it("reports a send failure rather than claiming the message went through", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", mockFetch({ resend: { status: 422 } }));

    const response = await POST(post(valid));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.not.toMatchObject({ ok: true });
  });

  it("survives a body that is not JSON", async () => {
    vi.stubGlobal("fetch", mockFetch({}));

    const response = await POST(
      new Request("https://orinks.net/api/contact", { body: "not json", method: "POST" }),
    );

    expect(response.status).toBe(400);
  });

  it("mails a Spanish message with the English first and the original below", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);
    fakeAi = {
      run: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                language: "Spanish",
                subject: "Question about Freight Fate",
                message: "Does the game work on Linux?",
              }),
            },
          },
        ],
      }),
    };

    const response = await POST(
      post({ ...valid, subject: "Pregunta sobre Freight Fate", message: "¿El juego funciona en Linux?" }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    const sendCall = fetchMock.mock.calls.find(([url]) => url === RESEND_SEND_URL);
    const sent = JSON.parse(sendCall![1]!.body as string);
    expect(sent.subject).toBe("[orinks.net] Question about Freight Fate");
    expect(sent.reply_to).toBe("Ada Lovelace <ada@example.com>");
    expect(sent.text).toMatch(/^Translated from Spanish by AI\./);
    expect(sent.text.indexOf("Does the game work on Linux?")).toBeLessThan(sent.text.indexOf("¿El juego funciona en Linux?"));
    expect(sent.text).toContain("Subject: Pregunta sobre Freight Fate");
  });

  it("sends the message as written when the model fails", async () => {
    const fetchMock = mockFetch({});
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeAi = { run: async () => { throw new Error("daily allocation used"); } };

    const response = await POST(post(valid));

    expect(response.status).toBe(200);
    const sendCall = fetchMock.mock.calls.find(([url]) => url === RESEND_SEND_URL);
    const sent = JSON.parse(sendCall![1]!.body as string);
    expect(sent.subject).toBe("[orinks.net] About AccessiWeather");
    expect(sent.text).toContain("The AI translation was not available");
    expect(sent.text).toContain(valid.message);
  });

  it("sends an English message exactly as before", async () => {
    const plain = mockFetch({});
    vi.stubGlobal("fetch", plain);
    await POST(post(valid));
    const before = JSON.parse(plain.mock.calls.find(([url]) => url === RESEND_SEND_URL)![1]!.body as string);

    const withModel = mockFetch({});
    vi.stubGlobal("fetch", withModel);
    fakeAi = { run: async () => ({ response: '{"language": "English", "subject": "", "message": ""}' }) };
    await POST(post(valid));
    const after = JSON.parse(withModel.mock.calls.find(([url]) => url === RESEND_SEND_URL)![1]!.body as string);

    expect(after).toEqual(before);
  });

  it("never asks the model before the human check passes", async () => {
    const fetchMock = mockFetch({ turnstile: { ok: false, codes: ["invalid-input-response"] } });
    vi.stubGlobal("fetch", fetchMock);
    const run = vi.fn();
    fakeAi = { run };

    const response = await POST(post(valid));

    expect(response.status).toBe(400);
    expect(run).not.toHaveBeenCalled();
  });
});
