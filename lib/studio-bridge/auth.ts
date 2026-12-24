// Checks the two kinds of Clerk token Studio Bridge accepts: the access token
// an AI app got through OAuth, and the session token of someone signed in on
// this site.
//
// Checked here rather than with @clerk/backend because that library lets an
// access token with no audience through. A token made for some other app of
// this Clerk account must never reach a person's computer.

type Json = Record<string, unknown>;

const KEYS_LIFE_MS = 60 * 60_000;
const KEYS_RETRY_MS = 60_000;
/** Clocks differ a little. */
const SKEW_S = 10;

/** Clerk's address, as its publishable key spells it. */
export function issuerFrom(publishableKey: string | undefined): string | null {
  const encoded = /^pk_(?:live|test)_(.+)$/.exec(publishableKey ?? "")?.[1];
  if (!encoded) return null;
  try {
    const host = atob(encoded).replace(/\$$/, "");
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
  } catch {
    return null;
  }
}

function bytes(part: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}

function decode(part: string): Json {
  const value: unknown = JSON.parse(new TextDecoder().decode(bytes(part)));
  if (typeof value !== "object" || value === null) throw new Error("not an object");
  return value as Json;
}

export function tokenChecker(issuer: string, get: (url: string) => Promise<Response> = (url) => fetch(url)) {
  let keys = new Map<string, CryptoKey>();
  let fetchedAt = 0;

  async function keyFor(kid: string): Promise<CryptoKey | undefined> {
    const age = Date.now() - fetchedAt;
    // An unknown key may be a new one, but asking is limited: anyone can
    // send a token naming a key that does not exist.
    if (age > KEYS_LIFE_MS || (!keys.has(kid) && age > KEYS_RETRY_MS)) {
      const response = await get(`${issuer}/.well-known/jwks.json`);
      if (!response.ok) throw new Error(`Clerk's keys answered ${response.status}`);
      const body = (await response.json()) as { keys: (JsonWebKey & { kid: string })[] };
      const found = new Map<string, CryptoKey>();
      for (const jwk of body.keys) {
        if (jwk.kty !== "RSA") continue;
        const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
        found.set(jwk.kid, await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]));
      }
      keys = found;
      fetchedAt = Date.now();
    }
    return keys.get(kid);
  }

  /** The token's header and claims, if Clerk signed it and it is current. */
  async function verified(token: string): Promise<{ header: Json; claims: Json } | null> {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    let header: Json;
    let claims: Json;
    let signature: Uint8Array<ArrayBuffer>;
    try {
      [header, claims, signature] = [decode(parts[0]), decode(parts[1]), bytes(parts[2])];
    } catch {
      return null;
    }
    if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
    const key = await keyFor(header.kid);
    if (!key) return null;
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signed))) return null;
    const now = Date.now() / 1000;
    if (claims.iss !== issuer) return null;
    if (typeof claims.exp !== "number" || claims.exp + SKEW_S < now) return null;
    if (typeof claims.nbf === "number" && claims.nbf - SKEW_S > now) return null;
    if (typeof claims.sub !== "string" || !claims.sub) return null;
    return { header, claims };
  }

  const isAccess = (header: Json) => /^(application\/)?at\+jwt$/i.test(String(header.typ));

  return {
    /** The user an AI app acts for, if its token was made for `resource`. */
    async access(token: string, resource: string): Promise<string | null> {
      const found = await verified(token);
      if (!found || !isAccess(found.header)) return null;
      const audience = found.claims.aud;
      const meant = Array.isArray(audience) ? audience.includes(resource) : audience === resource;
      return meant ? String(found.claims.sub) : null;
    },
    /** The user signed in on `origin`. */
    async session(token: string, origin: string): Promise<string | null> {
      const found = await verified(token);
      if (!found || isAccess(found.header)) return null;
      const { sid, azp, sub } = found.claims;
      return typeof sid === "string" && azp === origin ? String(sub) : null;
    },
  };
}
