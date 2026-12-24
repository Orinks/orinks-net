// @vitest-environment node
// Studio Bridge as the Worker runs it: the route and the Durable Object in
// the local Workers runtime, with Clerk's keys made here.
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare, Response } from "miniflare";
import { afterAll, beforeAll, expect, test } from "vitest";
import snapshot from "./tools.json";

const ISSUER = "https://clerk.example.com";
const SITE = "https://example.com";
const API = `${SITE}/api/studio-bridge`;
const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const encode = (data: Uint8Array | string) => Buffer.from(data).toString("base64url");

let worker: Miniflare;
let key: CryptoKey;

async function token(typ: string, claims: object): Promise<string> {
  const full = { iss: ISSUER, exp: Math.floor(Date.now() / 1000) + 600, ...claims };
  const body = `${encode(JSON.stringify({ alg: "RS256", kid: "k1", typ }))}.${encode(JSON.stringify(full))}`;
  const signature = await crypto.subtle.sign(algorithm, key, new TextEncoder().encode(body));
  return `${body}.${encode(new Uint8Array(signature))}`;
}
const session = (sub: string) => token("JWT", { sub, sid: "s", azp: SITE });
const access = (sub: string) => token("at+jwt", { sub, aud: `${SITE}/mcp` });

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey(
    { ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  key = pair.privateKey;
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
  const bundle = await build({
    stdin: {
      contents: `import { studioBridge } from "./route";
        export { StudioBridge } from "./bridge-object.js";
        const handle = studioBridge(${JSON.stringify(ISSUER)});
        export default { fetch: async (request, env) => (await handle(request, env)) ?? new Response("the site") };`,
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    format: "esm",
    write: false,
    external: ["cloudflare:workers"],
    define: { "process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY": '""' },
  });
  worker = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: bundle.outputFiles[0].text,
      compatibilityDate: "2026-10-23",
      durableObjects: { STUDIO_BRIDGE: { className: "StudioBridge", useSQLite: true } },
      // Whatever the Worker fetches: only Clerk's keys.
      outboundService: () => new Response(JSON.stringify({ keys: [jwk] })),
    }),
  );
  await worker.ready;
}, 30_000);

afterAll(() => worker?.dispose());

async function call(method: string, url: string, bearer?: string, body?: unknown) {
  const response = await worker.dispatchFetch(url, {
    method,
    headers: { ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}), "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
}

const mcp = async (user: string, method: string, params?: object, id: number | string = 1) =>
  (await call("POST", `${SITE}/mcp`, await access(user), { jsonrpc: "2.0", id, method, params })).body;

/** Adds a computer to `user` the way `hearken connect` and the page do. */
async function pair(user: string, name: string): Promise<string> {
  const asked = (await call("POST", `${API}/pair`, undefined, { name })).body;
  const link = new URL(asked.url).searchParams.get("link");
  expect((await call("POST", `${API}/pair/poll`, undefined, { secret: asked.secret })).body.status).toBe("waiting");
  expect((await call("POST", `${API}/link`, await session(user), { link })).status).toBe(200);
  const found = (await call("POST", `${API}/pair/poll`, undefined, { secret: asked.secret })).body;
  expect(found.status).toBe("connected");
  return found.token;
}

/** A stand-in for Hearken, answering every request with what it was asked. */
async function computer(bearer: string) {
  const response = await worker.dispatchFetch(`${API}/connect`, {
    headers: { Upgrade: "websocket", Authorization: `Bearer ${bearer}` },
  });
  const socket = response.webSocket;
  if (!socket) return response.status;
  socket.addEventListener("message", (event) => {
    const { number, message } = JSON.parse(String(event.data));
    if (message.params?.name === "hang") return;
    const result = { content: [{ type: "text", text: `ran ${message.params?.name}` }] };
    socket.send(JSON.stringify({ number, message: { jsonrpc: "2.0", id: message.id, result } }));
  });
  socket.accept();
  return 101;
}

const said = (answer: { result: { content: { text: string }[] } }) => answer.result.content[0].text;

test("an AI app with no token is told where to sign in", async () => {
  const { status, headers } = await call("POST", `${SITE}/mcp`, undefined, { jsonrpc: "2.0", id: 1, method: "ping" });
  expect(status).toBe(401);
  const where = /resource_metadata="([^"]+)"/.exec(headers.get("WWW-Authenticate") ?? "")?.[1];
  expect((await call("GET", where ?? "")).body).toMatchObject({
    resource: `${SITE}/mcp`,
    authorization_servers: [ISSUER],
  });
  expect((await call("POST", `${SITE}/mcp`, await session("user_a"), {})).status).toBe(401);
  expect((await call("GET", `${SITE}/mcp`, await access("user_a"))).status).toBe(405);
});

test("with no computer connected, the tools are listed and a call says so", async () => {
  expect((await mcp("user_off", "initialize", { protocolVersion: "2025-11-25" })).result.protocolVersion).toBe(
    "2025-11-25",
  );
  expect((await mcp("user_off", "tools/list")).result.tools).toHaveLength(snapshot.tools.length);
  const answer = await mcp("user_off", "tools/call", { name: "list_games" });
  expect(answer.result.isError).toBe(true);
  expect(said(answer)).toContain("No computer is connected");
  const note = { jsonrpc: "2.0", method: "notifications/initialized" };
  expect((await call("POST", `${SITE}/mcp`, await access("user_off"), note)).status).toBe(202);
});

test("a request reaches the user's own computer and nobody else's", async () => {
  await computer(await pair("user_a", "DESK"));
  const answers = await Promise.all(["one", "two"].map((name) => mcp("user_a", "tools/call", { name }, name)));
  expect(answers.map((answer) => [answer.id, said(answer)])).toEqual([
    ["one", "ran one"],
    ["two", "ran two"],
  ]);
  expect(said(await mcp("user_b", "tools/call", { name: "one" }))).toContain("No computer is connected");
  const seen = await call("GET", `${API}/computers`, await session("user_b"));
  expect(seen.body.computers).toEqual([]);
});

test("a link works once, and only for someone signed in", async () => {
  const asked = (await call("POST", `${API}/pair`, undefined, { name: "<b>DESK</b>\n" })).body;
  const link = new URL(asked.url).searchParams.get("link");
  expect((await call("POST", `${API}/link`, undefined, { link })).status).toBe(401);
  expect((await call("POST", `${API}/link`, await access("user_c"), { link })).status).toBe(401);
  expect((await call("GET", `${API}/link?link=${link}`, await session("user_c"))).body.name).toBe("bDESKb");
  expect((await call("POST", `${API}/link`, await session("user_c"), { link })).status).toBe(200);
  expect((await call("POST", `${API}/link`, await session("user_d"), { link })).status).toBe(410);
  const poll = () => call("POST", `${API}/pair/poll`, undefined, { secret: asked.secret });
  expect((await poll()).body.status).toBe("connected");
  expect((await poll()).body.status).toBe("gone");
});

test("a removed computer is cut off, and its token stops working", async () => {
  const bearer = await pair("user_e", "DESK");
  await computer(bearer);
  const waiting = mcp("user_e", "tools/call", { name: "hang" });
  const list = async () => (await call("GET", `${API}/computers`, await session("user_e"))).body.computers;
  const [{ id, connected }] = await list();
  expect(connected).toBe(true);
  await call("DELETE", `${API}/computers?id=${id}`, await session("user_e"));
  expect(said(await waiting)).toMatch(/disconnected before it answered|No computer is connected/);
  expect(await list()).toEqual([]);
  expect(await computer(bearer)).toBe(401);
  expect(await computer(bearer.replace("user_e", "user_a"))).toBe(401);
  expect(await computer("nonsense")).toBe(401);
});

test("the newest computer takes over, and a computer can remove itself", async () => {
  const [first, second] = [await pair("user_f", "DESK"), await pair("user_f", "LAPTOP")];
  await computer(first);
  await computer(second);
  const list = async () => (await call("GET", `${API}/computers`, await session("user_f"))).body.computers;
  expect((await list()).map((c: { name: string; connected: boolean }) => [c.name, c.connected])).toEqual([
    ["DESK", false],
    ["LAPTOP", true],
  ]);
  expect(said(await mcp("user_f", "tools/call", { name: "one" }))).toBe("ran one");
  await call("DELETE", `${API}/computer`, second);
  expect(await list()).toHaveLength(1);
});

test("everything else is the site's", async () => {
  expect(await (await worker.dispatchFetch(`${SITE}/games`)).text()).toBe("the site");
});
