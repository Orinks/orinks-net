// Runs Studio Bridge alone on this computer, to try `hearken connect` with no
// Clerk and no browser. The keys that sign its tokens are made here, and it
// answers only on 127.0.0.1.
//
//   node scripts/studio-bridge-local.mjs [port]
//
// Then, in another terminal:
//
//   HEARKEN_BRIDGE_SITE=http://127.0.0.1:8799 hearken connect <games folder>
//
// It agrees to every link by itself. POST /try with an MCP message sends that
// message as the AI app would; DELETE /try removes the computers.
import { createServer } from "node:http";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare, Response } from "miniflare";

const port = Number(process.argv[2] ?? 8799);
const site = `http://127.0.0.1:${port}`;
const issuer = "https://clerk.example.com";
const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const pair = await crypto.subtle.generateKey(
  { ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };

async function token(typ, claims) {
  const encode = (data) => Buffer.from(data).toString("base64url");
  const full = { iss: issuer, sub: "user_local", exp: Math.floor(Date.now() / 1000) + 600, ...claims };
  const body = `${encode(JSON.stringify({ alg: "RS256", kid: "k1", typ }))}.${encode(JSON.stringify(full))}`;
  const signature = await crypto.subtle.sign(algorithm, pair.privateKey, new TextEncoder().encode(body));
  return `${body}.${encode(new Uint8Array(signature))}`;
}
const session = () => token("JWT", { sid: "s", azp: site });
const access = () => token("at+jwt", { aud: `${site}/mcp` });

const bundle = await build({
  stdin: {
    contents: `import { studioBridge } from "./route";
      export { StudioBridge } from "./bridge-object.js";
      const handle = studioBridge(${JSON.stringify(issuer)});
      export default { fetch: async (request, env) => (await handle(request, env)) ?? new Response("not found", { status: 404 }) };`,
    resolveDir: new URL("../lib/studio-bridge", import.meta.url).pathname.replace(/^\/(\w:)/, "$1"),
  },
  bundle: true,
  format: "esm",
  write: false,
  external: ["cloudflare:workers"],
  define: { "process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY": '""' },
});
const worker = new Miniflare(
  convertV4MiniflareOptions({
    host: "127.0.0.1",
    port,
    modules: true,
    script: bundle.outputFiles[0].text,
    compatibilityDate: "2026-10-23",
    durableObjects: { STUDIO_BRIDGE: { className: "StudioBridge", useSQLite: true } },
    outboundService: () => new Response(JSON.stringify({ keys: [jwk] })),
  }),
);
await worker.ready;

const call = async (method, path, bearer, body) => {
  const response = await fetch(`${site}${path}`, {
    method,
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body,
  });
  return response.text();
};

// The stand-in for the person and the AI app, on the next port.
createServer(async (request, response) => {
  let body = "";
  for await (const part of request) body += part;
  if (request.method === "PUT") {
    response.end(await call("POST", "/api/studio-bridge/link", await session(), JSON.stringify({ link: body })));
  } else if (request.method === "DELETE") {
    const { computers } = JSON.parse(await call("GET", "/api/studio-bridge/computers", await session()));
    for (const { id } of computers) await call("DELETE", `/api/studio-bridge/computers?id=${id}`, await session());
    response.end(JSON.stringify(computers));
  } else {
    response.end(await call("POST", "/mcp", await access(), body));
  }
}).listen(port + 1, "127.0.0.1", () => console.log(`Studio Bridge on ${site}, tries on port ${port + 1}`));
