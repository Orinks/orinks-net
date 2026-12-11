// The signature on a request to the paper's writer endpoint
// (app/api/freight-fate/news/write). The backend signs, the site checks.
// Both hold GAMES_SERVER_SECRET; the preview Worker does not, so it cannot
// answer. Web Crypto only, so the Convex runtime and the Worker can both
// import this file.

export const WRITER_SIGNATURE_HEADER = "x-paper-writer-signature";
/** How far a signature's time may be from the checker's clock. */
export const WRITER_SIGNATURE_WINDOW_MS = 300_000;

const encoder = new TextEncoder();

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Hex HMAC-SHA256 of `paper-writer.v1.<timestampMs>.<body>`. */
export function signWriterRequest(secret: string, timestampMs: number, body: string): Promise<string> {
  return hmacHex(secret, `paper-writer.v1.${timestampMs}.${body}`);
}

/** The header value for a body signed now: `t=<ms>;v1=<hex>`. */
export async function writerSignatureHeader(secret: string, timestampMs: number, body: string): Promise<string> {
  return `t=${timestampMs};v1=${await signWriterRequest(secret, timestampMs, body)}`;
}

function equalInConstantTime(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** True when the header signs this body with this secret, within 300 seconds of now. */
export async function verifyWriterRequest(
  secret: string,
  header: string | null | undefined,
  body: string,
  nowMs: number,
): Promise<boolean> {
  if (!secret || !header) return false;
  const match = /^t=(\d{1,16});v1=([0-9a-f]{64})$/.exec(header.trim());
  if (!match) return false;
  const timestampMs = Number(match[1]);
  if (!Number.isSafeInteger(timestampMs) || Math.abs(nowMs - timestampMs) > WRITER_SIGNATURE_WINDOW_MS) return false;
  const expected = await signWriterRequest(secret, timestampMs, body);
  return equalInConstantTime(expected, match[2]);
}
