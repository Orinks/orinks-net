// @vitest-environment node
import { beforeAll, describe, expect, test } from "vitest";
import { issuerFrom, tokenChecker } from "./auth";

const ISSUER = "https://clerk.example.com";
const SITE = "https://example.com";
const RESOURCE = `${SITE}/mcp`;
const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };

const encode = (data: Uint8Array | string) => Buffer.from(data).toString("base64url");
const now = () => Math.floor(Date.now() / 1000);

let pair: CryptoKeyPair;
let stranger: CryptoKeyPair;
let check: ReturnType<typeof tokenChecker>;
let asked = 0;

async function token(header: object, claims: object, key = pair.privateKey): Promise<string> {
  const full = { iss: ISSUER, sub: "user_1", exp: now() + 60, ...claims };
  const body = `${encode(JSON.stringify({ alg: "RS256", kid: "k1", ...header }))}.${encode(JSON.stringify(full))}`;
  const signature = await crypto.subtle.sign(algorithm, key, new TextEncoder().encode(body));
  return `${body}.${encode(new Uint8Array(signature))}`;
}
const access = (claims: object, key?: CryptoKey) => token({ typ: "at+jwt" }, { aud: RESOURCE, ...claims }, key);
const session = (claims: object) => token({ typ: "JWT" }, { sid: "sess_1", azp: SITE, ...claims });

beforeAll(async () => {
  const make = () =>
    crypto.subtle.generateKey(
      { ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
      true,
      ["sign", "verify"],
    ) as Promise<CryptoKeyPair>;
  [pair, stranger] = await Promise.all([make(), make()]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  check = tokenChecker(ISSUER, async () => {
    asked += 1;
    return Response.json({ keys: [{ ...jwk, kid: "k1" }] });
  });
});

test("the issuer comes from the publishable key", () => {
  expect(issuerFrom(`pk_live_${btoa("clerk.orinks.net$")}`)).toBe("https://clerk.orinks.net");
  for (const bad of [undefined, "", "pk_live_", "sk_live_abc", `pk_live_${btoa("a/b$")}`]) {
    expect(issuerFrom(bad), bad).toBeNull();
  }
});

describe("an AI app's token", () => {
  test("names its user", async () => {
    expect(await check.access(await access({}), RESOURCE)).toBe("user_1");
    expect(await check.access(await access({ aud: ["x", RESOURCE] }), RESOURCE)).toBe("user_1");
  });

  test("is refused unless Clerk made it for this server, and lately", async () => {
    const refused = {
      "no audience": await access({ aud: undefined }),
      "another audience": await access({ aud: "https://example.com/other" }),
      expired: await access({ exp: now() - 60 }),
      "no expiry": await access({ exp: undefined }),
      "not yet valid": await access({ nbf: now() + 60 }),
      "another issuer": await access({ iss: "https://clerk.evil.com" }),
      "another key": await access({}, stranger.privateKey),
      "no signature": (await access({})).replace(/[^.]+$/, ""),
      "alg none": await token({ typ: "at+jwt", alg: "none" }, { aud: RESOURCE }),
      "a session": await session({ aud: RESOURCE }),
      opaque: "oat_abc",
    };
    for (const [why, bad] of Object.entries(refused)) {
      expect(await check.access(bad, RESOURCE), why).toBeNull();
    }
  });
});

test("a session counts only on the site it was made for", async () => {
  expect(await check.session(await session({}), SITE)).toBe("user_1");
  expect(await check.session(await session({ azp: "https://evil.com" }), SITE)).toBeNull();
  expect(await check.session(await session({ azp: undefined }), SITE)).toBeNull();
  expect(await check.session(await session({ sid: undefined }), SITE)).toBeNull();
  expect(await check.session(await access({ sid: "sess_1", azp: SITE }), SITE)).toBeNull();
});

test("made-up key names do not make it ask Clerk again and again", async () => {
  const before = asked;
  for (const kid of ["a", "b", "c"]) await check.access(await token({ typ: "at+jwt", kid }, {}), RESOURCE);
  expect(asked).toBe(before);
});
