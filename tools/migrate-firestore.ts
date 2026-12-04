/** Offline, repeatable migration. Never put database credentials on the command line. */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { firebaseAdmin } from "../server/src/firebase";
import type { BaseOwner, FriendRow, GangRow, UserRow } from "../server/src/store";

type Legacy = { users: UserRow[]; friends: FriendRow[]; blocks: { by: string; who: string }[]; gangs: GangRow[]; base: BaseOwner | null; kv: Record<string, unknown> };
const key = (s: string) => createHash("sha256").update(s).digest("hex");
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v !== null && typeof v === "object") return `{${Object.entries(v).sort(([a],[b]) => a.localeCompare(b)).map(([k,x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(",")}}`;
  return JSON.stringify(v);
}
const args = process.argv.slice(2), option = (k: string) => args[args.indexOf(k) + 1];
const source = option("--source"), project = option("--project"), apply = args.includes("--apply");
if (!args.includes("--source") || !["file", "postgres", "empty"].includes(source) || !args.includes("--project") || project !== process.env.FIREBASE_PROJECT_ID) {
  throw new Error("Use --source file|postgres|empty --project EXACT_FIREBASE_PROJECT_ID [--file path] [--apply]; project must match server environment");
}
let data: Legacy = { users: [], friends: [], blocks: [], gangs: [], base: null, kv: {} };
if (source === "file") {
  if (!args.includes("--file")) throw new Error("Missing --file");
  data = { ...data, ...JSON.parse(readFileSync(option("--file"), "utf8")) };
} else if (source === "postgres") {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL required in host environment");
  const { default: pg } = await import("pg"); const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const c = await pool.connect();
  try {
    await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const users = (await c.query("SELECT * FROM users")).rows;
    data.users = users.map(r => ({ id: r.id, name: r.name, pass: r.pass, role: r.role, x: r.x, y: r.y, hp: r.hp, money: Number(r.money), look: r.look,
      created: new Date(r.created).getTime(), inv: r.inv ?? {}, kills: r.kills ?? 0, deaths: r.deaths ?? 0, playSeconds: r.play_seconds ?? 0,
      weapons: r.weapons ?? ["fists", "knife"], equipped: r.equipped ?? "fists", status: r.status ?? "", npcKills: r.npc_kills ?? 0, home: r.home ?? null }));
    data.friends = (await c.query("SELECT a,b,ok FROM friends")).rows;
    data.blocks = (await c.query("SELECT by_id AS by,who_id AS who FROM blocks")).rows;
    const gangs = (await c.query("SELECT * FROM gangs")).rows, members = (await c.query("SELECT * FROM gang_members")).rows;
    data.gangs = gangs.map(g => ({ id: g.id, name: g.name, tag: g.tag, created: new Date(g.created).getTime(), members: Object.fromEntries(members.filter(m => m.gang_id === g.id).map(m => [m.user_id,m.rank])) }));
    const base = (await c.query("SELECT gang_id,tag FROM city_base WHERE id=1")).rows[0];
    data.base = base?.gang_id ? { gangId: base.gang_id, tag: base.tag } : null;
    data.kv = Object.fromEntries((await c.query("SELECT k,v FROM kv")).rows.map(r => [r.k,r.v]));
    await c.query("COMMIT");
  } finally { c.release(); await pool.end(); }
}
const docs = new Map<string, Record<string, unknown>>();
function add(collection: string, id: string, value: object) {
  const path = `${collection}/${id}`;
  if (docs.has(path)) throw new Error(`Duplicate record in ${collection}`);
  if (Buffer.byteLength(JSON.stringify(value)) > 900_000) throw new Error(`Record too large in ${collection}; split it before migration`);
  docs.set(path, value as Record<string, unknown>);
}
const ids = new Set(data.users.map(u => u.id));
for (const u of data.users) {
  if (!Number.isSafeInteger(u.money) || u.money < 0 || !["player", "admin"].includes(u.role)) throw new Error("Invalid legacy wallet/role");
  add("users", u.id, u); add("usernames", key(u.name.toLowerCase()), { userId: u.id });
  if (u.firebaseUid) add("identities", key(u.firebaseUid), { userId: u.id });
}
for (const f of data.friends) { if (!ids.has(f.a) || !ids.has(f.b)) throw new Error("Dangling friendship"); add("friends", key(JSON.stringify([f.a,f.b].sort())), f); }
for (const b of data.blocks) { if (!ids.has(b.by) || !ids.has(b.who)) throw new Error("Dangling block"); add("blocks", key(JSON.stringify([b.by,b.who])), b); }
for (const g of data.gangs) {
  add("gangs", g.id, g); add("gangNames", key(g.name.toLowerCase()), { gangId: g.id }); add("gangTags", key(g.tag), { gangId: g.id });
  for (const uid of Object.keys(g.members)) { if (!ids.has(uid)) throw new Error("Dangling gang member"); add("memberships", uid, { gangId: g.id }); }
}
for (const [k,v] of Object.entries({ ...data.kv, city_base: data.base })) add("kv", key(k), { key: k, value: v });
const fingerprint = key(canonical([...docs].sort(([a],[b]) => a.localeCompare(b))));
// Only counts and fingerprint are logged. No credentials, balances, usernames or password hashes.
console.log(JSON.stringify({ project, source, users: data.users.length, gangs: data.gangs.length, documents: docs.size, fingerprint, apply }));
if (apply) {
  const { db } = firebaseAdmin(), marker = db.doc("migrations/legacy"), authority = db.doc("runtime/authority");
  const collections = await db.listCollections();
  const old = (await marker.get()).data();
  if (old && old.fingerprint !== fingerprint) throw new Error("Different migration already exists; refusing overwrite");
  if (!old && collections.some(c => !["runtime"].includes(c.id))) throw new Error("Target is not empty; refusing overwrite");
  await db.runTransaction(async tx => {
    const [lease, migration] = await Promise.all([tx.get(authority), tx.get(marker)]);
    if (lease.exists && lease.data()!.until > Date.now()) throw new Error("Stop the game server before migration");
    if (migration.exists && migration.data()!.fingerprint !== fingerprint) throw new Error("Migration conflict");
    tx.set(marker, { fingerprint, status: "importing", count: docs.size });
  });
  for (const [path, value] of docs) {
    const ref = db.doc(path);
    await db.runTransaction(async tx => {
      const existing = await tx.get(ref);
      if (existing.exists) { if (canonical(existing.data()) !== canonical(value)) throw new Error("Target record differs; refusing overwrite"); }
      else tx.create(ref, value);
    });
  }
  // Verify every document before marking ready; interrupted runs can resume the same fingerprint.
  for (const [path, expected] of docs) if (canonical((await db.doc(path).get()).data()) !== canonical(expected)) throw new Error("Verification failed");
  await marker.set({ fingerprint, status: "complete", count: docs.size, verified: Date.now() });
  console.log("Migration verified. Legacy bearer sessions were deliberately not imported. Keep the original backup.");
  await db.terminate();
}
