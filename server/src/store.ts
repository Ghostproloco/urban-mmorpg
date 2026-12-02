// Persistence: PostgreSQL when DATABASE_URL is set, otherwise a JSON file (dev only).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Appearance } from "@urban/shared";

export interface UserRow {
  id: string; name: string; pass: string; role: "player" | "admin";
  x: number | null; y: number | null; hp: number; money: number; look: Appearance; created: number;
  inv?: Record<string, number>;
}
export interface Progress { x: number; y: number; hp: number; money: number; inv: Record<string, number>; look: Appearance }

export interface Store {
  init(): Promise<void>;
  userByName(name: string): Promise<UserRow | null>;
  userById(id: string): Promise<UserRow | null>;
  createUser(name: string, pass: string, look: Appearance): Promise<UserRow>;
  saveProgress(id: string, p: Progress): Promise<void>;
  topMoney(n: number): Promise<{ name: string; money: number }[]>;
  createSession(token: string, userId: string): Promise<void>;
  sessionUser(token: string): Promise<string | null>;
}

const SESSION_TTL = 30 * 24 * 3600 * 1000;

export class FileStore implements Store {
  private data = { users: [] as UserRow[], sessions: {} as Record<string, { user: string; exp: number }> };
  private timer: NodeJS.Timeout | null = null;
  constructor(private file: string) {}
  async init() {
    if (existsSync(this.file)) this.data = JSON.parse(readFileSync(this.file, "utf8"));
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
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires TIMESTAMPTZ NOT NULL);
    `);
  }
  private row(r: Record<string, unknown> | undefined): UserRow | null {
    if (!r) return null;
    return { id: r.id as string, name: r.name as string, pass: r.pass as string, role: r.role as UserRow["role"],
      x: r.x as number | null, y: r.y as number | null, hp: r.hp as number, money: Number(r.money),
      look: r.look as Appearance, created: new Date(r.created as string).getTime(), inv: (r.inv ?? {}) as Record<string, number> };
  }
  async userByName(name: string) { return this.row((await this.pool.query("SELECT * FROM users WHERE lower(name)=lower($1)", [name])).rows[0]); }
  async userById(id: string) { return this.row((await this.pool.query("SELECT * FROM users WHERE id=$1", [id])).rows[0]); }
  async createUser(name: string, pass: string, look: Appearance) {
    const id = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const r = await this.pool.query("INSERT INTO users (id,name,pass,look) VALUES ($1,$2,$3,$4) RETURNING *", [id, name, pass, look]);
    return this.row(r.rows[0])!;
  }
  async saveProgress(id: string, p: Progress) {
    await this.pool.query("UPDATE users SET x=$2,y=$3,hp=$4,money=$5,inv=$6,look=$7 WHERE id=$1", [id, p.x, p.y, p.hp, p.money, p.inv, p.look]);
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
}

export function makeStore(): Store {
  return process.env.DATABASE_URL ? new PgStore(process.env.DATABASE_URL) : new FileStore(process.env.DATA_FILE ?? "server/data/dev.json");
}
