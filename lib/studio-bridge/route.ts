// Studio Bridge: an MCP server at /mcp that passes an AI app's requests to
// Hearken on the user's own computer.
//
//   AI app  --POST /mcp, OAuth token-->  this Worker
//           --the user's own StudioBridge object-->  a WebSocket held open by
//           `hearken connect` or Hearken Studio on their computer
//
// A computer is added once: it asks for a link (POST pair), opens it in the
// browser, the signed-in user agrees there (POST link), and the computer
// collects its token (POST pair/poll).
//
// worker/index.js calls this before the site itself, because a WebSocket
// upgrade does not survive the framework's routing.
import { issuerFrom, tokenChecker } from "./auth";
import snapshot from "./tools.json";

type Rpc = { id: string | number; method: string; params?: Record<string, unknown> };
type Message = Record<string, unknown>;
export type Computer = { id: number; name: string; connected: boolean };

/** What the route asks of a StudioBridge object (bridge-object.js). */
export type BridgeStub = {
  startPair(name: string, address: string): Promise<{ link: string; secret: string } | null>;
  pairName(link: string): Promise<string | null>;
  approvePair(link: string, user: string): Promise<string | null>;
  pollPair(secret: string): Promise<"waiting" | "gone" | { user: string; name: string }>;
  addComputer(name: string): Promise<string>;
  listComputers(): Promise<Computer[]>;
  removeComputer(id: number): Promise<void>;
  removeBySecret(secret: string): Promise<void>;
  relay(message: Message): Promise<Message | "offline" | "lost" | "busy" | "slow">;
  fetch(request: Request): Promise<Response>;
};
export type BridgeEnv = { STUDIO_BRIDGE: { getByName(name: string): BridgeStub } };

const API = "/api/studio-bridge/";
const METADATA = "/.well-known/oauth-protected-resource";
const MAX_BODY = 2 * 1024 * 1024;
const VERSIONS = ["2025-03-26", "2025-06-18", "2025-11-25"];
/** Object names: one for links not yet used, and one per user. */
const PAIRING = "pairing";
const objectFor = (user: string) => `user:${user}`;

const FAILED = {
  offline:
    "No computer is connected. Ask the user to open Hearken Studio on their computer and choose Studio Bridge in its Game menu, or to run `hearken connect`, then try again.",
  lost: "The computer disconnected before it answered. The work may have been done. Check before trying again.",
  busy: "The computer is still working on earlier requests. Wait for one to finish.",
  slow: "The computer did not answer in time.",
};

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

function bearer(request: Request): string | null {
  return /^Bearer ([\x21-\x7e]{1,8192})$/i.exec(request.headers.get("Authorization") ?? "")?.[1] ?? null;
}

/** A computer's token names its user, whose object holds the rest. */
function computerToken(token: string | null): { user: string; secret: string } | null {
  const [, user, secret] = /^hb_([A-Za-z0-9_]{1,100})\.([a-f0-9]{64})$/.exec(token ?? "") ?? [];
  return user ? { user, secret } : null;
}

async function bodyOf(request: Request): Promise<unknown> {
  if (Number(request.headers.get("Content-Length") ?? 0) > MAX_BODY) return undefined;
  const text = await request.text();
  if (text.length > MAX_BODY) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function field(body: unknown, name: string): string {
  const value = typeof body === "object" && body !== null ? (body as Message)[name] : undefined;
  return typeof value === "string" ? value : "";
}

/** A computer's name as shown to its owner: one short line of plain text. */
function cleanName(name: string): string {
  return name.replace(/[^\p{L}\p{N} ._'-]/gu, "").trim().slice(0, 60) || "Unnamed computer";
}

export function studioBridge(issuer: string | null) {
  const check = issuer ? tokenChecker(issuer) : null;

  async function mcp(request: Request, env: BridgeEnv, origin: string): Promise<Response> {
    const token = bearer(request);
    const user = token && check ? await check.access(token, `${origin}/mcp`) : null;
    if (!user) {
      const challenge = `Bearer ${token ? 'error="invalid_token", ' : ""}resource_metadata="${origin}${METADATA}/mcp"`;
      return json({ error: token ? "invalid_token" : "unauthorized" }, 401, { "WWW-Authenticate": challenge });
    }
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });

    const message = await bodyOf(request);
    const failed = (status: number, code: number, text: string) =>
      json({ jsonrpc: "2.0", id: null, error: { code, message: text } }, status);
    if (message === undefined) return failed(400, -32700, "parse error");
    if (typeof message !== "object" || message === null || Array.isArray(message)) {
      return failed(400, -32600, "one JSON-RPC message is expected");
    }
    const { id, method, params } = message as Rpc;
    // A notification, or an answer to a request this server never makes.
    if (id === undefined || id === null || typeof method !== "string") return new Response(null, { status: 202 });

    const answer = (result: unknown) => json({ jsonrpc: "2.0", id, result });
    if (method === "initialize") {
      const asked = String(params?.protocolVersion);
      return answer({
        protocolVersion: VERSIONS.includes(asked) ? asked : "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "hearken", title: "Hearken", version: "1.0.0" },
        instructions: snapshot.instructions,
      });
    }
    if (method === "ping") return answer({});
    if (method !== "tools/list" && method !== "tools/call") {
      return json({ jsonrpc: "2.0", id, error: { code: -32601, message: `no method ${method}` } });
    }
    const reply = await env.STUDIO_BRIDGE.getByName(objectFor(user)).relay({ jsonrpc: "2.0", id, method, params });
    if (typeof reply !== "string") return json({ ...reply, id });
    // An app may list the tools while the computer is off.
    if (method === "tools/list") return answer({ tools: snapshot.tools });
    return answer({ content: [{ type: "text", text: FAILED[reply] }], isError: true });
  }

  async function api(request: Request, env: BridgeEnv, url: URL): Promise<Response> {
    const bridge = env.STUDIO_BRIDGE;
    const what = `${request.method} ${url.pathname.slice(API.length)}`;

    // From a computer.
    if (what === "POST pair") {
      const address = request.headers.get("CF-Connecting-IP") ?? "";
      const name = cleanName(field(await bodyOf(request), "name"));
      const pair = await bridge.getByName(PAIRING).startPair(name, address);
      if (!pair) return json({ error: "busy" }, 429);
      return json({ url: `${url.origin}/studio-bridge?link=${pair.link}`, secret: pair.secret });
    }
    if (what === "POST pair/poll") {
      const found = await bridge.getByName(PAIRING).pollPair(field(await bodyOf(request), "secret"));
      if (typeof found === "string") return json({ status: found });
      const secret = await bridge.getByName(objectFor(found.user)).addComputer(found.name);
      return json({ status: "connected", token: `hb_${found.user}.${secret}` });
    }
    if (what === "GET connect" || what === "DELETE computer") {
      const computer = computerToken(bearer(request));
      if (!computer) return json({ error: "unauthorized" }, 401);
      const object = bridge.getByName(objectFor(computer.user));
      if (what === "GET connect") return object.fetch(request);
      await object.removeBySecret(computer.secret);
      return json({ ok: true });
    }

    // From the Studio Bridge page.
    const token = bearer(request);
    const user = token && check ? await check.session(token, url.origin) : null;
    if (!user) return json({ error: "unauthorized" }, 401);
    const object = bridge.getByName(objectFor(user));
    if (what === "GET link") {
      return json({ name: await bridge.getByName(PAIRING).pairName(url.searchParams.get("link") ?? "") });
    }
    if (what === "POST link") {
      const name = await bridge.getByName(PAIRING).approvePair(field(await bodyOf(request), "link"), user);
      return name === null ? json({ error: "expired" }, 410) : json({ name });
    }
    if (what === "GET computers") return json({ computers: await object.listComputers() });
    if (what === "DELETE computers") {
      await object.removeComputer(Number(url.searchParams.get("id")));
      return json({ ok: true });
    }
    return json({ error: "not_found" }, 404);
  }

  /** The answer to a request that is Studio Bridge's, or null. */
  return async function handle(request: Request, env: BridgeEnv): Promise<Response | null> {
    const url = new URL(request.url);
    if (url.pathname === METADATA || url.pathname === `${METADATA}/mcp`) {
      if (!issuer) return json({ error: "unavailable" }, 503);
      const metadata = {
        resource: `${url.origin}/mcp`,
        resource_name: "Hearken",
        authorization_servers: [issuer],
        scopes_supported: ["profile"],
        bearer_methods_supported: ["header"],
      };
      return json(metadata, 200, { "Access-Control-Allow-Origin": "*" });
    }
    if (url.pathname === "/mcp") return mcp(request, env, url.origin);
    if (url.pathname.startsWith(API)) return api(request, env, url);
    return null;
  };
}

/** For this build's Clerk account. */
export const handleStudioBridge = studioBridge(issuerFrom(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY));
