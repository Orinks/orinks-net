// StudioBridge: the Durable Object behind Studio Bridge (route.ts). One class,
// two uses: the object named "pairing" holds links that computers have asked
// for and nobody has agreed to yet, and each user has an object holding their
// computers and the open connection to one of them.
//
// Only hashes of secrets are stored. Requests waiting on the computer are kept
// in memory: the caller's own open request keeps the object awake.
import { DurableObject } from "cloudflare:workers";

const LINK_LIFE_MS = 10 * 60_000;
const MAX_LINKS = 1000;
const MAX_LINKS_PER_ADDRESS = 20;
const MAX_COMPUTERS = 10;
const MAX_WAITING = 16;
/** A playtest may run the game for 300 seconds in one call. */
const ANSWER_MS = 340_000;
/** A computer not seen for this long is forgotten. */
const FORGET_MS = 90 * 24 * 60 * 60_000;

// Close codes `hearken connect` knows (hearken-cli's bridge.rs).
const REMOVED = 4001;
const REPLACED = 4009;

const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (text) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

export class StudioBridge extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS links (
      link TEXT PRIMARY KEY, secret TEXT NOT NULL, name TEXT NOT NULL,
      address TEXT NOT NULL, user TEXT, expires INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS computers (
      id INTEGER PRIMARY KEY AUTOINCREMENT, secret TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL, seen INTEGER NOT NULL)`);
    /** Answers awaited from the computer, by the number sent with each. */
    this.waiting = new Map();
    // Answered without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  // Links.

  async startPair(name, address) {
    this.sql.exec("DELETE FROM links WHERE expires < ?", Date.now());
    const { all, mine } = this.sql
      .exec("SELECT COUNT(*) AS 'all', COALESCE(SUM(address = ?), 0) AS mine FROM links", address)
      .one();
    if (all >= MAX_LINKS || mine >= MAX_LINKS_PER_ADDRESS) return null;
    const made = { link: secret(), secret: secret() };
    const [link, hidden] = [await hash(made.link), await hash(made.secret)];
    this.sql.exec(
      "INSERT INTO links (link, secret, name, address, expires) VALUES (?, ?, ?, ?, ?)",
      link, hidden, name, address, Date.now() + LINK_LIFE_MS,
    );
    await this.ctx.storage.setAlarm(Date.now() + LINK_LIFE_MS + 1000);
    return made;
  }

  /** The computer a link is for, while nobody has agreed to it. */
  async pairName(link) {
    const rows = this.sql
      .exec("SELECT name FROM links WHERE link = ? AND user IS NULL AND expires >= ?", await hash(link), Date.now())
      .toArray();
    return rows[0]?.name ?? null;
  }

  async approvePair(link, user) {
    const rows = this.sql
      .exec(
        "UPDATE links SET user = ? WHERE link = ? AND user IS NULL AND expires >= ? RETURNING name",
        user, await hash(link), Date.now(),
      )
      .toArray();
    return rows[0]?.name ?? null;
  }

  async pollPair(asked) {
    const hidden = await hash(asked);
    const [row] = this.sql
      .exec("SELECT name, user FROM links WHERE secret = ? AND expires >= ?", hidden, Date.now())
      .toArray();
    if (!row) return "gone";
    if (!row.user) return "waiting";
    this.sql.exec("DELETE FROM links WHERE secret = ?", hidden);
    return { user: row.user, name: row.name };
  }

  // A user's computers.

  async addComputer(name) {
    const made = secret();
    const hidden = await hash(made);
    this.sql.exec("INSERT INTO computers (secret, name, seen) VALUES (?, ?, ?)", hidden, name, Date.now());
    const extra = this.sql
      .exec("SELECT id FROM computers ORDER BY seen DESC, id DESC LIMIT -1 OFFSET ?", MAX_COMPUTERS)
      .toArray();
    for (const { id } of extra) this.removeComputer(id);
    await this.ctx.storage.setAlarm(Date.now() + FORGET_MS);
    return made;
  }

  listComputers() {
    const open = this.socket();
    const connected = open ? this.idOf(open) : null;
    return this.sql
      .exec("SELECT id, name FROM computers ORDER BY name, id")
      .toArray()
      .map(({ id, name }) => ({ id, name, connected: id === connected }));
  }

  removeComputer(id) {
    this.sql.exec("DELETE FROM computers WHERE id = ?", id);
    for (const socket of this.ctx.getWebSockets(String(id))) this.drop(socket, REMOVED, "removed");
  }

  async removeBySecret(asked) {
    const [row] = this.sql.exec("SELECT id FROM computers WHERE secret = ?", await hash(asked)).toArray();
    if (row) this.removeComputer(row.id);
  }

  async alarm() {
    const now = Date.now();
    this.sql.exec("DELETE FROM links WHERE expires < ?", now);
    const open = this.socket();
    if (open) this.sql.exec("UPDATE computers SET seen = ? WHERE id = ?", now, this.idOf(open));
    this.sql.exec("DELETE FROM computers WHERE seen < ?", now - FORGET_MS + 60_000);
    const { left } = this.sql.exec("SELECT COUNT(*) AS left FROM links").one();
    const { kept } = this.sql.exec("SELECT COUNT(*) AS kept FROM computers").one();
    if (left) await this.ctx.storage.setAlarm(now + LINK_LIFE_MS);
    else if (kept) await this.ctx.storage.setAlarm(now + FORGET_MS / 3);
  }

  // The connection.

  /** A computer opening its WebSocket. */
  async fetch(request) {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response(null, { status: 426, headers: { Upgrade: "websocket" } });
    }
    const asked = (request.headers.get("Authorization") ?? "").split(".").pop();
    const [row] = this.sql.exec("SELECT id FROM computers WHERE secret = ?", await hash(asked)).toArray();
    if (!row) return new Response(null, { status: 401 });
    // One computer at a time: the newest.
    for (const old of this.ctx.getWebSockets()) this.drop(old, REPLACED, "replaced");
    this.sql.exec("UPDATE computers SET seen = ? WHERE id = ?", Date.now(), row.id);
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [String(row.id)]);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** The open connection. One being closed can linger in the list. */
  socket() {
    return this.ctx.getWebSockets().find((socket) => socket.readyState === WebSocket.OPEN);
  }

  idOf(socket) {
    return Number(this.ctx.getTags(socket)[0]);
  }

  drop(socket, code, reason) {
    try {
      socket.close(code, reason);
    } catch {
      // Already closed.
    }
    this.lose(socket);
  }

  /** Gives up on every answer awaited from `socket`. */
  lose(socket) {
    for (const entry of [...this.waiting.values()]) if (entry.socket === socket) entry.done("lost");
  }

  /** The computer's answer to `message`, or why there is none. */
  async relay(message) {
    const socket = this.socket();
    if (!socket) return "offline";
    if (this.waiting.size >= MAX_WAITING) return "busy";
    const number = crypto.randomUUID();
    return new Promise((resolve) => {
      const done = (answer) => {
        clearTimeout(timer);
        this.waiting.delete(number);
        resolve(answer);
      };
      const timer = setTimeout(() => done("slow"), ANSWER_MS);
      this.waiting.set(number, { socket, done });
      try {
        socket.send(JSON.stringify({ number, message }));
      } catch {
        done("lost");
      }
    });
  }

  webSocketMessage(socket, data) {
    let answer;
    try {
      answer = JSON.parse(data);
    } catch {
      return;
    }
    const entry = this.waiting.get(answer?.number);
    if (entry?.socket === socket && answer.message && typeof answer.message === "object") entry.done(answer.message);
  }

  webSocketClose(socket) {
    this.sql.exec("UPDATE computers SET seen = ? WHERE id = ?", Date.now(), this.idOf(socket));
    this.lose(socket);
  }

  webSocketError(socket) {
    this.lose(socket);
  }
}
