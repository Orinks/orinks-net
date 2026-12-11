import { describe, expect, it } from "vitest";
import { signWriterRequest, verifyWriterRequest, writerSignatureHeader } from "./freight-fate-paper-writer-sign";

const SECRET = "test-secret";
const BODY = '{"model":"m","messages":[]}';
const NOW = 1_765_400_000_000;

describe("the writer request signature", () => {
  it("passes a round trip", async () => {
    const header = await writerSignatureHeader(SECRET, NOW, BODY);
    expect(header).toMatch(/^t=\d+;v1=[0-9a-f]{64}$/);
    expect(await verifyWriterRequest(SECRET, header, BODY, NOW + 1_000)).toBe(true);
  });

  it("signs the documented string", async () => {
    const a = await signWriterRequest(SECRET, NOW, BODY);
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
    ]);
    const raw = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`paper-writer.v1.${NOW}.${BODY}`)));
    expect(a).toBe(Array.from(raw, (b) => b.toString(16).padStart(2, "0")).join(""));
  });

  it("fails a changed body", async () => {
    const header = await writerSignatureHeader(SECRET, NOW, BODY);
    expect(await verifyWriterRequest(SECRET, header, `${BODY} `, NOW)).toBe(false);
  });

  it("fails a wrong secret", async () => {
    const header = await writerSignatureHeader("other-secret", NOW, BODY);
    expect(await verifyWriterRequest(SECRET, header, BODY, NOW)).toBe(false);
  });

  it("fails an old or future timestamp", async () => {
    const header = await writerSignatureHeader(SECRET, NOW, BODY);
    expect(await verifyWriterRequest(SECRET, header, BODY, NOW + 300_000)).toBe(true);
    expect(await verifyWriterRequest(SECRET, header, BODY, NOW + 300_001)).toBe(false);
    expect(await verifyWriterRequest(SECRET, header, BODY, NOW - 300_001)).toBe(false);
  });

  it("fails a missing or malformed header", async () => {
    const header = await writerSignatureHeader(SECRET, NOW, BODY);
    expect(await verifyWriterRequest(SECRET, null, BODY, NOW)).toBe(false);
    expect(await verifyWriterRequest(SECRET, "", BODY, NOW)).toBe(false);
    expect(await verifyWriterRequest(SECRET, header.replace("v1=", "v2="), BODY, NOW)).toBe(false);
    expect(await verifyWriterRequest(SECRET, header.slice(0, -1), BODY, NOW)).toBe(false);
    expect(await verifyWriterRequest("", header, BODY, NOW)).toBe(false);
  });
});
