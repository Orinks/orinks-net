// POST /api/freight-fate/news/write: a signed pass-through from the paper's
// backend to Workers AI. It holds no wording and judges no text; the backend
// builds the messages and checks the answer (lib/freight-fate-paper-writer.ts).
// The route file supplies the real secret and binding; tests pass fakes.
import { WRITER_MODEL } from "@/lib/freight-fate-paper-writer";
import { WRITER_SIGNATURE_HEADER, verifyWriterRequest } from "@/lib/freight-fate-paper-writer-sign";

export const WRITER_BODY_LIMIT = 16_384;
export const WRITER_TOKEN_CEILING = 600;

/** The part of the Workers AI binding this route uses. */
export type WriterAi = {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
};

export type WriterRouteDeps = {
  secret: string | undefined;
  ai: WriterAi | null;
  now: () => number;
  log?: (message: string, error: unknown) => void;
};

const ROLES = new Set(["system", "user", "assistant"]);

function answer(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

/** The body as text, or null once it passes the limit. */
async function readCapped(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

type WriterRequest = {
  model: string;
  messages: { role: string; content: string }[];
  max_tokens: number;
  temperature: number;
};

function parseBody(raw: string): WriterRequest | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;
  if (body.model !== WRITER_MODEL) return null;
  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length < 2 || messages.length > 4) return null;
  for (const message of messages) {
    if (typeof message !== "object" || message === null) return null;
    const { role, content } = message as Record<string, unknown>;
    if (typeof role !== "string" || !ROLES.has(role) || typeof content !== "string") return null;
  }
  const maxTokens = body.max_tokens;
  if (typeof maxTokens !== "number" || !Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > WRITER_TOKEN_CEILING) {
    return null;
  }
  const temperature = body.temperature;
  if (typeof temperature !== "number" || !Number.isFinite(temperature) || temperature < 0 || temperature > 1) return null;
  return {
    model: WRITER_MODEL,
    messages: (messages as { role: string; content: string }[]).map(({ role, content }) => ({ role, content })),
    max_tokens: maxTokens,
    temperature,
  };
}

/** The model's text: `response` on 2026-12-10, per the model's doc page. */
function textOf(result: unknown): string | null {
  if (typeof result !== "object" || result === null) return null;
  const response = (result as { response?: unknown }).response;
  return typeof response === "string" && response.trim() !== "" ? response : null;
}

export async function handleWriterRequest(request: Request, deps: WriterRouteDeps): Promise<Response> {
  if (!deps.secret || !deps.ai) return answer(503, { error: "unavailable" });

  const raw = await readCapped(request, WRITER_BODY_LIMIT);
  if (raw === null) return answer(413, { error: "too_large" });

  // The signature covers the raw text, so it is checked before parsing.
  const signed = await verifyWriterRequest(deps.secret, request.headers.get(WRITER_SIGNATURE_HEADER), raw, deps.now());
  if (!signed) return answer(401, { error: "unauthorized" });

  const body = parseBody(raw);
  if (!body) return answer(400, { error: "bad_request" });

  let text: string | null;
  try {
    text = textOf(
      await deps.ai.run(body.model, {
        messages: body.messages,
        max_tokens: body.max_tokens,
        temperature: body.temperature,
      }),
    );
  } catch (error) {
    (deps.log ?? console.error)("paper writer: the model call failed", error);
    return answer(502, { error: "writer_failed" });
  }
  if (text === null) {
    (deps.log ?? console.error)("paper writer: the model returned no text", null);
    return answer(502, { error: "writer_failed" });
  }
  return answer(200, { text });
}
