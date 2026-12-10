// Persistence: PostgreSQL when DATABASE_URL is set, otherwise a JSON file (dev only).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { FirestoreStore } from "./firestore-store";
import type { Appearance } from "@urban/shared";

export interface UserRow {
  id: string; name: string; pass: string; firebaseUid?: string; role: "player" | "admin";
  x: number | null; y: number | null; hp: number; money: number; look: Appearance; created: number;
  inv?: Record<string, number>;
  kills?: number; deaths?: number; playSeconds?: number; weapons?: string[]; equipped?: string; status?: string; npcKills?: number;
  home?: { plot: number; type: string; style: string } | null;
}
export type Rank = "leader" | "officer" | "member";
export interface FriendRow { a: string; b: string; ok: boolean }          // a = who asked
export interface GangRow { id: string; name: string; tag: string; created: number; members: Record<string, Rank> }
export interface BaseOwner { gangId: string; tag: string }

export interface Progress { x: number; y: number; hp: number; money: number; inv: Record<string, number>; look: Appearance;
  kills: number; deaths: number; playSeconds: number; weapons: string[]; equipped: string; status: string; npcKills: number }

export interface Store {
  init(): Promise<void>;
  userByName(name: string): Promise<UserRow | null>;
  userById(id: string): Promise<UserRow | null>;
  createUser(name: string, pass: string, look: Appearance): Promise<UserRow>;
  saveProgress(id: string, p: Progress): Promise<void>;
  setHome(id: string, home: { plot: number; type: string; style: string } | null): Promise<void>;
  allHomes(): Promise<{ id: string; plot: number }[]>;
  topMoney(n: number): Promise<{ name: string; money: number }[]>;
  createSession(token: string, userId: string): Promise<void>;
  sessionUser(token: string): Promise<string | null>;
  // ---- friends & blocks ----
  friendRows(uid: string): Promise<FriendRow[]>;
  setFriend(a: string, b: string, ok: boolean | null): Promise<void>;   // null = delete (either direction)
  blocksOf(uid: string): Promise<string[]>;
  setBlock(by: string, who: string, on: boolean): Promise<void>;
  namesOf(ids: string[]): Promise<Record<string, string>>;
  // ---- gangs ----
  gangOf(uid: string): Promise<GangRow | null>;
  gangById(id: string): Promise<GangRow | null>;
  gangTaken(name: string, tag: string): Promise<boolean>;
  createGang(name: string, tag: string, leader: string): Promise<GangRow>;
  setRank(gangId: string, uid: string, rank: Rank | null): Promise<void>;
  deleteGang(id: string): Promise<void>;
  /** erase an account and everything tied to it (sessions, friends, blocks, gang membership); for the in-game "delete my account" */
  deleteUser(id: string): Promise<void>;
  topGangs(n: number): Promise<{ name: string; tag: string; members: number }[]>;
  loadBase(): Promise<BaseOwner | null>;
  saveBase(owner: BaseOwner | null): Promise<void>;
  /** small shared JSON values (gang turf, hold times) */
  loadKv(key: string): Promise<unknown | null>;
  saveKv(key: string, value: unknown): Promise<void>;
}

const SESSION_TTL = 30 * 24 * 3600 * 1000;

export class FileStore implements Store {
  private data = { users: [] as UserRow[], sessions: {} as Record<string, { user: string; exp: number }>,
    friends: [] as FriendRow[], blocks: [] as { by: string; who: string }[], gangs: [] as GangRow[], base: null as BaseOwner | null, kv: {} as Record<string, unknown> };
  private timer: NodeJS.Timeout | null = null;
  constructor(private file: string) {}
  async init() {
    if (existsSync(this.file)) this.data = { ...this.data, ...JSON.parse(readFileSync(this.file, "utf8")) };
  }
  private flush() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(this.file, JSON.stringify(this.data));
    }, 500);
  }
  async userByName(name: string) { return this.data.users.find((u) => u.name.toLowerCase() === name.toLowerCase()) ?? null; }
  async userById(id: string) { return this.data.users.find((u) => u.id === id) ?? null; }
  async createUser(name: string, pass: string, look: Appearance) {
    const u: UserRow = { id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, pass, role: this.data.users.length === 0 ? "admin" : "player",
      x: null, y: null, hp: 100, money: 250, look, created: Date.now() };
    this.data.users.push(u); this.flush();
    return u;
  }
  async setHome(id: string, home: { plot: number; type: string; style: string } | null) { const u = await this.userById(id); if (u) { u.home = home; this.flush(); } }
  async allHomes() { return this.data.users.filter((u) => u.home).map((u) => ({ id: u.id, plot: u.home!.plot })); }
  async saveProgress(id: string, p: Progress) {
    const u = await this.userById(id); if (!u) return;
    Object.assign(u, p); this.flush();
  }
  async topMoney(n: number) {
    return [...this.data.users].sort((a, b) => b.money - a.money).slice(0, n).map((u) => ({ name: u.name, money: u.money }));
  }
  async createSession(token: string, userId: string) { this.data.sessions[token] = { user: userId, exp: Date.now() + SESSION_TTL }; this.flush(); }
  async sessionUser(token: string) {
    const s = this.data.sessions[token];
    return s && s.exp > Date.now() ? s.user : null;
  }
  async friendRows(uid: string) { return this.data.friends.filter((f) => f.a === uid || f.b === uid).map((f) => ({ ...f })); }
  async setFriend(a: string, b: string, ok: boolean | null) {
    this.data.friends = this.data.friends.filter((f) => !((f.a === a && f.b === b) || (f.a === b && f.b === a)));
    if (ok !== null) this.data.friends.push({ a, b, ok });
    this.flush();
  }
  async blocksOf(uid: string) { return this.data.blocks.filter((x) => x.by === uid).map((x) => x.who); }
  async setBlock(by: string, who: string, on: boolean) {
    this.data.blocks = this.data.blocks.filter((x) => !(x.by === by && x.who === who));
    if (on) this.data.blocks.push({ by, who });
    this.flush();
  }
  async namesOf(ids: string[]) {
    const out: Record<string, string> = {};
    for (const u of this.data.users) if (ids.includes(u.id)) out[u.id] = u.name;
    return out;
  }
  async gangOf(uid: string) { const g = this.data.gangs.find((x) => uid in x.members); return g ? structuredClone(g) : null; }
  async gangById(id: string) { const g = this.data.gangs.find((x) => x.id === id); return g ? structuredClone(g) : null; }
  async gangTaken(name: string, tag: string) {
    return this.data.gangs.some((g) => g.name.toLowerCase() === name.toLowerCase() || g.tag === tag);
  }
  async createGang(name: string, tag: string, leader: string) {
    const g: GangRow = { id: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, tag, created: Date.now(), members: { [leader]: "leader" } };
    this.data.gangs.push(g); this.flush();
    return structuredClone(g);
  }
  async setRank(gangId: string, uid: string, rank: Rank | null) {
    const g = this.data.gangs.find((x) => x.id === gangId); if (!g) return;
    if (rank) g.members[uid] = rank; else delete g.members[uid];
    this.flush();
  }
  async deleteGang(id: string) { this.data.gangs = this.data.gangs.filter((g) => g.id !== id); this.flush(); }
  async deleteUser(id: string) {
    const d = this.data;
    d.users = d.users.filter((u) => u.id !== id);
    for (const [t, s] of Object.entries(d.sessions)) if (s.user === id) delete d.sessions[t];
    d.friends = d.friends.filter((f) => f.a !== id && f.b !== id);
    d.blocks = d.blocks.filter((b) => b.by !== id && b.who !== id);
    for (const g of d.gangs) delete g.members[id];
    d.gangs = d.gangs.filter((g) => Object.keys(g.members).length > 0);
    this.flush();
  }
  async topGangs(n: number) {
    return this.data.gangs.map((g) => ({ name: g.name, tag: g.tag, members: Object.keys(g.members).length }))
      .sort((a, b) => b.members - a.members).slice(0, n);
  }
  async loadBase() { return this.data.base; }
  async saveBase(owner: BaseOwner | null) { this.data.base = owner; this.flush(); }
  async loadKv(key: string) { return this.data.kv[key] ?? null; }
  async saveKv(key: string, value: unknown) { this.data.kv[key] = structuredClone(value); this.flush(); }
}

export class PgStore implements Store {
  // pg is loaded lazily so the dev server works without a database
  private pool!: import("pg").Pool;
  constructor(private url: string) {}
  async init() {
    const pg = await import("pg");
    this.pool = new pg.default.Pool({ connectionString: this.url, max: 10 });
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, pass TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'player',
        x REAL, y REAL, hp INTEGER NOT NULL DEFAULT 100, money BIGINT NOT NULL DEFAULT 250,
        look JSONB NOT NULL, created TIMESTAMPTZ NOT NULL DEFAULT now());
      CREATE UNIQUE INDEX IF NOT EXISTS users_name_lower ON users (lower(name));
      ALTER TABLE users ADD COLUMN IF NOT EXISTS inv JSONB NOT NULL DEFAULT '{}';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS kills INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS weapons JSONB NOT NULL DEFAULT '["fists","knife"]';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS equipped TEXT NOT NULL DEFAULT 'fists';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS home JSONB;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT '';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS npc_kills INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS deaths INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS play_seconds INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires TIMESTAMPTZ NOT NULL);
      CREATE TABLE IF NOT EXISTS friends (
        a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        ok BOOLEAN NOT NULL DEFAULT false, PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS blocks (
        by_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, who_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (by_id, who_id));
      CREATE TABLE IF NOT EXISTS gangs (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, tag TEXT NOT NULL, created TIMESTAMPTZ NOT NULL DEFAULT now());
      CREATE UNIQUE INDEX IF NOT EXISTS gangs_name_lower ON gangs (lower(name));
      CREATE UNIQUE INDEX IF NOT EXISTS gangs_tag ON gangs (tag);
      CREATE TABLE IF NOT EXISTS gang_members (
        gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        rank TEXT NOT NULL, PRIMARY KEY (user_id));
      CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v JSONB NOT NULL);
      CREATE TABLE IF NOT EXISTS city_base (
        id INTEGER PRIMARY KEY CHECK (id = 1), gang_id TEXT, tag TEXT);
    `);
  }
  private row(r: Record<string, unknown> | undefined): UserRow | null {
    if (!r) return null;
    return { id: r.id as string, name: r.name as string, pass: r.pass as string, role: r.role as UserRow["role"],
      x: r.x as number | null, y: r.y as number | null, hp: r.hp as number, money: Number(r.money),
      look: r.look as Appearance, created: new Date(r.created as string).getTime(), inv: (r.inv ?? {}) as Record<string, number>,
      kills: Number(r.kills ?? 0), deaths: Number(r.deaths ?? 0), playSeconds: Number(r.play_seconds ?? 0),
      weapons: (r.weapons ?? ["fists", "knife"]) as string[], equipped: String(r.equipped ?? "fists"), home: (r.home ?? null) as UserRow["home"], status: String(r.status ?? ""), npcKills: Number(r.npc_kills ?? 0) };
  }
  async userByName(name: string) { return this.row((await this.pool.query("SELECT * FROM users WHERE lower(name)=lower($1)", [name])).rows[0]); }
  async userById(id: string) { return this.row((await this.pool.query("SELECT * FROM users WHERE id=$1", [id])).rows[0]); }
  async createUser(name: string, pass: string, look: Appearance) {
    const id = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const r = await this.pool.query("INSERT INTO users (id,name,pass,look) VALUES ($1,$2,$3,$4) RETURNING *", [id, name, pass, look]);
    return this.row(r.rows[0])!;
  }
  async setHome(id: string, home: { plot: number; type: string; style: string } | null) { await this.pool.query("UPDATE users SET home=$2 WHERE id=$1", [id, home ? JSON.stringify(home) : null]); }
  async allHomes() { return (await this.pool.query("SELECT id, home FROM users WHERE home IS NOT NULL")).rows.map((r) => ({ id: String(r.id), plot: Number(r.home.plot) })); }
  async saveProgress(id: string, p: Progress) {
    await this.pool.query("UPDATE users SET x=$2,y=$3,hp=$4,money=$5,inv=$6,look=$7,kills=$8,deaths=$9,play_seconds=$10,weapons=$11,equipped=$12,status=$13,npc_kills=$14 WHERE id=$1",
      [id, p.x, p.y, p.hp, p.money, p.inv, p.look, p.kills, p.deaths, p.playSeconds, JSON.stringify(p.weapons), p.equipped, p.status, p.npcKills]);
  }
  async topMoney(n: number) {
    const r = await this.pool.query("SELECT name, money FROM users ORDER BY money DESC LIMIT $1", [n]);
    return r.rows.map((x) => ({ name: x.name as string, money: Number(x.money) }));
  }
  async createSession(token: string, userId: string) {
    await this.pool.query("INSERT INTO sessions (token,user_id,expires) VALUES ($1,$2,$3)", [token, userId, new Date(Date.now() + SESSION_TTL)]);
  }
  async sessionUser(token: string) {
    const r = await this.pool.query("SELECT user_id FROM sessions WHERE token=$1 AND expires > now()", [token]);
    return (r.rows[0]?.user_id as string) ?? null;
  }
  async friendRows(uid: string) {
    const r = await this.pool.query("SELECT a, b, ok FROM friends WHERE a=$1 OR b=$1", [uid]);
    return r.rows as FriendRow[];
  }
  async setFriend(a: string, b: string, ok: boolean | null) {
    await this.pool.query("DELETE FROM friends WHERE (a=$1 AND b=$2) OR (a=$2 AND b=$1)", [a, b]);
    if (ok !== null) await this.pool.query("INSERT INTO friends (a, b, ok) VALUES ($1, $2, $3)", [a, b, ok]);
  }
  async blocksOf(uid: string) {
    return (await this.pool.query("SELECT who_id FROM blocks WHERE by_id=$1", [uid])).rows.map((x) => x.who_id as string);
  }
  async setBlock(by: string, who: string, on: boolean) {
    if (on) await this.pool.query("INSERT INTO blocks (by_id, who_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [by, who]);
    else await this.pool.query("DELETE FROM blocks WHERE by_id=$1 AND who_id=$2", [by, who]);
  }
  async namesOf(ids: string[]) {
    if (!ids.length) return {};
    const r = await this.pool.query("SELECT id, name FROM users WHERE id = ANY($1)", [ids]);
    return Object.fromEntries(r.rows.map((x) => [x.id as string, x.name as string]));
  }
  private async gangRow(id: string | undefined): Promise<GangRow | null> {
    if (!id) return null;
    const g = (await this.pool.query("SELECT * FROM gangs WHERE id=$1", [id])).rows[0];
    if (!g) return null;
    const m = await this.pool.query("SELECT user_id, rank FROM gang_members WHERE gang_id=$1", [id]);
    return { id: g.id, name: g.name, tag: g.tag, created: new Date(g.created).getTime(),
      members: Object.fromEntries(m.rows.map((x) => [x.user_id as string, x.rank as Rank])) };
  }
  async gangOf(uid: string) {
    const r = await this.pool.query("SELECT gang_id FROM gang_members WHERE user_id=$1", [uid]);
    return this.gangRow(r.rows[0]?.gang_id);
  }
  async gangById(id: string) { return this.gangRow(id); }
  async gangTaken(name: string, tag: string) {
    return (await this.pool.query("SELECT 1 FROM gangs WHERE lower(name)=lower($1) OR tag=$2", [name, tag])).rowCount! > 0;
  }
  async createGang(name: string, tag: string, leader: string) {
    const id = `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    await this.pool.query("INSERT INTO gangs (id, name, tag) VALUES ($1, $2, $3)", [id, name, tag]);
    await this.pool.query("INSERT INTO gang_members (gang_id, user_id, rank) VALUES ($1, $2, 'leader')", [id, leader]);
    return (await this.gangRow(id))!;
  }
  async setRank(gangId: string, uid: string, rank: Rank | null) {
    if (rank) await this.pool.query("INSERT INTO gang_members (gang_id, user_id, rank) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET gang_id=$1, rank=$3", [gangId, uid, rank]);
    else await this.pool.query("DELETE FROM gang_members WHERE gang_id=$1 AND user_id=$2", [gangId, uid]);
  }
  async deleteGang(id: string) { await this.pool.query("DELETE FROM gangs WHERE id=$1", [id]); }
  async deleteUser(id: string) {
    await this.pool.query("DELETE FROM users WHERE id=$1", [id]);
    await this.pool.query("DELETE FROM gangs g WHERE NOT EXISTS (SELECT 1 FROM gang_members m WHERE m.gang_id = g.id)");
  }
  async topGangs(n: number) {
    const r = await this.pool.query("SELECT g.name, g.tag, count(m.user_id)::int AS members FROM gangs g LEFT JOIN gang_members m ON m.gang_id=g.id GROUP BY g.id ORDER BY members DESC LIMIT $1", [n]);
    return r.rows.map((x) => ({ name: x.name as string, tag: x.tag as string, members: Number(x.members) }));
  }
  async loadBase(): Promise<BaseOwner | null> {
    const r = (await this.pool.query("SELECT gang_id, tag FROM city_base WHERE id=1")).rows[0];
    return r?.gang_id && r?.tag ? { gangId: r.gang_id, tag: r.tag } : null;
  }
  async loadKv(key: string) { return (await this.pool.query("SELECT v FROM kv WHERE k=$1", [key])).rows[0]?.v ?? null; }
  async saveKv(key: string, value: unknown) { await this.pool.query("INSERT INTO kv (k,v) VALUES ($1,$2) ON CONFLICT (k) DO UPDATE SET v=$2", [key, JSON.stringify(value)]); }
  async saveBase(owner: BaseOwner | null) {
    await this.pool.query("INSERT INTO city_base (id,gang_id,tag) VALUES (1,$1,$2) ON CONFLICT (id) DO UPDATE SET gang_id=$1,tag=$2",
      [owner?.gangId ?? null, owner?.tag ?? null]);
  }
}

export function makeStore(): Store {
  if (process.env.STORE_BACKEND === "firestore") return new FirestoreStore();
  if (process.env.STORE_BACKEND && process.env.STORE_BACKEND !== "legacy") throw new Error("Unknown STORE_BACKEND");
  return process.env.DATABASE_URL ? new PgStore(process.env.DATABASE_URL) : new FileStore(process.env.DATA_FILE ?? "server/data/dev.json");
}
