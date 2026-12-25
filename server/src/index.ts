// HTTP API (register/login), static client hosting and the WebSocket game server.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { WebSocketServer, type WebSocket } from "ws";
import { LAYOUT_ART, ensureBaseSiege, ensureSafehouses, ensureHalls, ensureJail, ensureUpperFloors, ensurePetShop, ensureRideShop, ensurePlazaBeds, ensureCozyCity, refreshHallArt, refreshBaseFronts, tidyStreetTrees, ensureHousing, ensureCombatZone, graftDistrict, graftNewShops, graftArmoryCases, refreshArmory, SOUTH_FROM_ROW, CITY_COLS, HATS, NAME_RE, START_MONEY, WEAPONS, START_WEAPONS, type Appearance, type ClientMsg, type MapData, type WorldMeta } from "@urban/shared";
import { hashPassword, newToken, verifyPassword } from "./auth";
import { makeStore } from "./store";
import { FirestoreStore } from "./firestore-store";
import { firebaseAdmin, firebasePublicConfig } from "./firebase";
import { AuthError, exchangeFirebase } from "./firebase-auth";
import { Game, Player } from "./game";

const ROOT = resolve(import.meta.dirname, "../..");
const PORT = Number(process.env.PORT ?? 2567);
const CLIENT_DIR = join(ROOT, "client/dist");
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? "").split(",").filter(Boolean);

// an edited map saved by admins (server/data) takes precedence over the generated one in the repo
const MAP_FILE = process.env.MAP_FILE ?? join(ROOT, "server/data/maps/city.json");
// the city was redesigned (map.art "layout2"): an older saved map is put aside as a backup and the new city is used
if (existsSync(MAP_FILE) && !(JSON.parse(readFileSync(MAP_FILE, "utf8")) as MapData).art?.includes(LAYOUT_ART)) {
  const backup = MAP_FILE.replace(/\.json$/, `.old-${Date.now()}.json`);
  renameSync(MAP_FILE, backup); console.log("map replaced by the new city layout; the previous saved map is kept at", backup);
}
const map = JSON.parse(readFileSync(existsSync(MAP_FILE) ? MAP_FILE : join(ROOT, "shared/maps/city.json"), "utf8")) as MapData;
ensureHousing(map);          // maps saved before player homes existed get the housing region
if (ensureCombatZone(map)) console.log("map grew: Combat Zone added");
if (existsSync(MAP_FILE)) {  // new shops (Hat Shop, PK Rewards...) also reach maps saved before they existed
  const gen = JSON.parse(readFileSync(join(ROOT, "shared/maps/city.json"), "utf8")) as MapData;
  const south = graftDistrict(map, gen, SOUTH_FROM_ROW, CITY_COLS);
  if (south.length) console.log("map grew: Southside added:", south.join(", "));
  if (refreshArmory(map, gen)) console.log("map upgraded: Armory has its own art now");
  const cases = graftArmoryCases(map, gen); if (cases) console.log("map upgraded: Armory display cases added:", cases);
  const added = graftNewShops(map, gen);
  if (added.length) console.log("map upgraded with new shops:", added.join(", "));
}
const meta = JSON.parse(readFileSync(join(ROOT, "client/public/assets/world/world.json"), "utf8")) as WorldMeta;
ensureSafehouses(map, meta);
if (ensureHalls(map, meta)) console.log("map grew: Admin House and Events Hall added");
if (ensureJail(map, meta)) console.log("map grew: Jail added");
if (ensurePetShop(map, meta)) console.log("map: Pet Corner added");
if (ensureRideShop(map, meta)) console.log("map: Wheels & Boards added");
if (ensureUpperFloors(map, meta)) console.log("map grew: upper floors added");
if (refreshBaseFronts(map, meta)) console.log("map upgraded: gang base facades");
if (refreshHallArt(map, meta)) console.log("map upgraded: art for the bases, Events Hall and Admin House");
ensureBaseSiege(map, meta);
if (ensurePlazaBeds(map)) console.log("map upgraded: lawn beds in the Central Plaza");
if (ensureCozyCity(map, meta)) console.log("map upgraded: furnished rooms and tiled roofs");
const movedTrees=tidyStreetTrees(map,meta);
if(movedTrees) console.log("Street trees repositioned:",movedTrees);
const store = makeStore();
const authConfig = firebasePublicConfig();
await store.init();
const game = new Game(map, meta, store);
await game.initializeBase();
await game.loadHomes();
game.start();
let mapSaveTimer: NodeJS.Timeout | null = null;
game.onMapChanged = (m) => {
  if (mapSaveTimer) clearTimeout(mapSaveTimer);
  mapSaveTimer = setTimeout(() => {
    mkdirSync(dirname(MAP_FILE), { recursive: true });
    writeFileSync(MAP_FILE + ".tmp", JSON.stringify(m));
    renameSync(MAP_FILE + ".tmp", MAP_FILE);
    console.log("map saved", MAP_FILE);
  }, 1500);
};

const DEFAULT_LOOK: Appearance = { head: "default", body: "default" };
const charMeta = JSON.parse(readFileSync(join(ROOT, "client/public/assets/characters/characters.json"), "utf8")) as { body: { list: string[] }; head: { list: string[] } };
/** Only accept appearances that exist on the server; anything else falls back to default. */
/** extra admins by username, from the server environment: ADMIN_USERS=name1,name2 (no secrets, just names) */
const ADMIN_NAMES = new Set((process.env.ADMIN_USERS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));

export function cleanLook(l: unknown): Appearance {
  const o = (l ?? {}) as Partial<Appearance>;
  return {
    head: typeof o.head === "string" && charMeta.head.list.includes(o.head) ? o.head : DEFAULT_LOOK.head,
    body: typeof o.body === "string" && charMeta.body.list.includes(o.body) ? o.body : DEFAULT_LOOK.body,
    ...(typeof o.hat === "string" && o.hat in HATS ? { hat: o.hat } : {}),
  };
}
game.looks = { head: charMeta.head.list, body: charMeta.body.list };
const loginAttempts = new Map<string, { n: number; reset: number }>();

function json(res: ServerResponse, code: number, body: unknown) {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(res.req) });
  res.end(JSON.stringify(body));
}
function cors(req: IncomingMessage): Record<string, string> {
  const o = req.headers.origin;
  if (!o) return {};
  if (ALLOWED_ORIGINS.length && !ALLOWED_ORIGINS.includes(o)) return {};
  return { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", Vary: "Origin" };
}
async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0; const chunks: Buffer[] = [];
  for await (const c of req) { size += (c as Buffer).length; if (size > 10_000) throw new Error("too large"); chunks.push(c as Buffer); }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return {}; }
}
function limited(ip: string) {
  const now = Date.now();
  if (loginAttempts.size > 10_000) for (const [k,v] of loginAttempts) if (v.reset < now) loginAttempts.delete(k);
  if (loginAttempts.size > 20_000 && !loginAttempts.has(ip)) return true;
  const e = loginAttempts.get(ip);
  if (!e || e.reset < now) { loginAttempts.set(ip, { n: 1, reset: now + 60_000 }); return false; }
  return ++e.n > 10;
}

const MIME: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (req.method === "OPTIONS") { res.writeHead(204, cors(req)); return res.end(); }
  try {
    if (url.pathname === "/api/auth/config" && req.method === "GET") return json(res, 200, { firebase: authConfig });
    if (url.pathname === "/api/auth/firebase" && req.method === "POST") {
      if (!(store instanceof FirestoreStore)) return json(res, 503, { error: "Firebase aún no está activado." });
      const ip = (process.env.TRUST_PROXY === "1" ? req.headers["x-real-ip"] as string : undefined) ?? req.socket.remoteAddress ?? "?";
      if (limited(ip)) return json(res, 429, { error: "Demasiados intentos. Espera un minuto." });
      const origin = req.headers.origin;
      if (origin && ALLOWED_ORIGINS.length && !ALLOWED_ORIGINS.includes(origin)) return json(res, 403, { error: "Origen no permitido." });
      const body = await readBody(req);
      try { return json(res, 200, await exchangeFirebase(store, body, cleanLook(body.look), token => firebaseAdmin().auth.verifyIdToken(token, true))); }
      catch (e) { if (e instanceof AuthError) return json(res, e.status, { error: e.message }); throw e; }
    }
    if (url.pathname === "/api/health") return json(res, 200, { ok: true, players: game.players.size });
    if (url.pathname === "/api/map") { res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(req) }); return res.end(JSON.stringify(game.map)); }
    if (url.pathname === "/api/leaderboard") { game.saveAll(); return json(res, 200, { rich: await store.topMoney(10), gangs: await store.topGangs(5) }); }
    if ((url.pathname === "/api/register" || url.pathname === "/api/login") && req.method === "POST") {
      if (store instanceof FirestoreStore) return json(res, 409, { error: "Entra con Google/Firebase. Para conservar tu cuenta, utiliza Vincular cuenta anterior." });
      // behind nginx the real client address is in X-Real-IP (set by nginx, cannot be forged by the client)
      const ip = (process.env.TRUST_PROXY === "1" ? (req.headers["x-real-ip"] as string | undefined) : undefined) ?? req.socket.remoteAddress ?? "?";
      if (limited(ip)) return json(res, 429, { error: "Too many attempts, wait a minute." });
      const b = await readBody(req);
      const name = String(b.name ?? ""), password = String(b.password ?? "");
      if (!NAME_RE.test(name)) return json(res, 400, { error: "Username: 3-16 letters, numbers or _" });
      if (password.length < 8 || password.length > 200) return json(res, 400, { error: "Password must be 8+ characters" });
      let user = await store.userByName(name);
      if (url.pathname === "/api/register") {
        if (user) return json(res, 409, { error: "That username is taken" });
        user = await store.createUser(name, await hashPassword(password), cleanLook(b.look));
      } else if (!user || !(await verifyPassword(password, user.pass))) {
        return json(res, 401, { error: "Wrong username or password" });
      }
      const token = newToken();
      await store.createSession(token, user.id);
      return json(res, 200, { token, name: user.name });
    }
    // static client
    if (req.method === "GET" && existsSync(CLIENT_DIR)) {
      const rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, "");
      let file = join(CLIENT_DIR, rel || "index.html");
      if (!file.startsWith(CLIENT_DIR)) { res.writeHead(403); return res.end(); }
      if (!existsSync(file) || statSync(file).isDirectory()) file = join(CLIENT_DIR, "index.html");
      // always revalidate (ETag): a phone must never keep an old sprite sheet next to a new characters.json
      const st = statSync(file), etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
      const head = { "Content-Type": MIME[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-cache", ETag: etag, "Last-Modified": st.mtime.toUTCString() };
      if (req.headers["if-none-match"] === etag) { res.writeHead(304, head); return res.end(); }
      res.writeHead(200, head);
      return res.end(readFileSync(file));
    }
    json(res, 404, { error: "not found" });
  } catch (e) {
    console.error(e);
    json(res, 500, { error: "server error" });
  }
});

// big payloads are only accepted from admins (map editing / import), see the message handler
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4 * 1024 * 1024 });
let guestSeq = 0;
// A second device cannot load an old wallet while the first device is still saving it.
let admissions: Promise<void> = Promise.resolve();

wss.on("connection", (ws: WebSocket, req) => {
  if (ALLOWED_ORIGINS.length && req.headers.origin && !ALLOWED_ORIGINS.includes(req.headers.origin)) { ws.close(4003, "origin"); return; }
  let player: Player | null = null;
  let admitting = false;
  let disconnected = false;
  const conn = {
    send: (m: unknown) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); },
    close: (code?: number, reason?: string) => ws.close(code, reason),
  };
  const helloTimer = setTimeout(() => { if (!player) ws.close(4002, "no hello"); }, 10_000);
  ws.on("message", async (raw) => {
    const size = (raw as Buffer).length;
    if (size > 8192 && !player?.admin) { ws.close(1009, "message too big"); return; }
    let m: ClientMsg;
    try { m = JSON.parse(raw.toString()); } catch { return; }
    if (!m || typeof m !== "object" || typeof m.t !== "string") return;
    if (!player) {
      if (m.t !== "hello" || admitting) return;
      admitting = true;
      const previous = admissions;
      let release!: () => void;
      admissions = new Promise<void>(resolve => { release = resolve; });
      await previous;
      try {
      if (disconnected) return;
      if (m.token) {
        const uid = await store.sessionUser(m.token);
        if (uid) {
          const old = [...game.players.values()].find(p => p.userId === uid);
          if (old) { old.conn.send({ t: "error", code: "replaced", text: "Logged in from another device." }); game.leave(old.id); old.conn.close(4000, "replaced"); }
          if (store instanceof FirestoreStore) await store.drain();
        }
        if (disconnected) return;
        const u = uid ? await store.userById(uid) : null;
        if (!u) { conn.send({ t: "error", code: "auth", text: "Session expired, please log in again." }); return ws.close(4004, "auth"); }
        const s = u.x != null && u.y != null ? { x: u.x, y: u.y } : game.spawnPoint();
        player = new Player(`p_${u.id}`, u.name, u.look, conn, s.x, s.y, u.id);
        player.hp = u.hp; player.money = u.money; player.admin = u.role === "admin" || (store instanceof FirestoreStore ? (process.env.FIREBASE_ADMIN_UIDS ?? "").split(",").includes(u.firebaseUid ?? "!") : ADMIN_NAMES.has(u.name.toLowerCase())); player.inv = { ...(u.inv ?? {}) };
        player.kills = u.kills ?? 0; player.deaths = u.deaths ?? 0; player.playSeconds = u.playSeconds ?? 0;
        player.weapons = Array.isArray(u.weapons) ? u.weapons.filter((id) => typeof id === "string" && id in WEAPONS) : [...START_WEAPONS];
        for (const id of START_WEAPONS) if (!player.weapons.includes(id)) player.weapons.push(id);
        player.equipped = player.weapons.includes(u.equipped ?? "") ? u.equipped! : "fists";
        player.look = cleanLook(u.look);
        player.home = u.home ?? null;
        player.status = typeof u.status === "string" ? u.status : "";
        player.npcKills = Number(u.npcKills) > 0 ? Math.floor(Number(u.npcKills)) : 0;
      } else {
        const want = m.guest?.name ?? "";
        const name = NAME_RE.test(want) ? want : `Guest${1000 + (guestSeq++ % 9000)}`;
        const s = game.spawnPoint();
        player = new Player(`g_${Date.now().toString(36)}${guestSeq++}`, name, cleanLook(m.guest?.look), conn, s.x, s.y, null);
        player.money = START_MONEY;
      }
      clearTimeout(helloTimer);
      if (game.isBanned(player.name)) { conn.send({ t: "error", code: "kicked", text: "You are banned for a while." }); ws.close(4005, "banned"); return; }
      if (disconnected) { player = null; return; }
      game.join(player);
      } catch { conn.send({ t: "error", code: "auth", text: "No se ha podido validar la sesión." }); ws.close(4004, "auth"); }
      finally { release(); }
      return;
    }
    game.handle(player, m);
  });
  ws.on("close", () => { clearTimeout(helloTimer); disconnected = true; if (player && game.players.get(player.id) === player) game.leave(player.id); });
});

server.listen(PORT, () => console.log(`server on :${PORT} (${store instanceof FirestoreStore ? "firestore" : process.env.DATABASE_URL ? "postgres" : "file store"})`));
let shuttingDown = false;
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => {
  if (shuttingDown) return; shuttingDown = true;
  game.stop(); wss.clients.forEach(ws => ws.close(1001, "server restarting")); server.close();
  for (const p of [...game.players.values()]) game.leave(p.id);
  game.saveAll();
  if (store instanceof FirestoreStore) void store.close().then(() => process.exit(0)).catch(() => process.exit(1));
  else setTimeout(() => process.exit(0), 600);
});
