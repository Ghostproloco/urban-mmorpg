// Authoritative game simulation: validates movement, doors, combat and chat.
import {
  CHAT_MAX, CollisionWorld, EMOTES, MAX_HP, PUNCH_COOLDOWN, PUNCH_DAMAGE, PUNCH_RANGE, RESPAWN_MS, SNAP_RATE, VIEW_RADIUS,
  pointInRect, validateMove,
  type Anim, type Appearance, type ClientMsg, type Dir, type MapData, type PlayerState, type ServerMsg, type SnapPlayer, type WorldMeta,
} from "@urban/shared";
import type { Store } from "./store";

export interface Conn { send(m: ServerMsg): void; close(code?: number, reason?: string): void }

const ANIMS: Anim[] = ["idle", "walk", "run", "attack", "hold", "sit", "dead"];
const DIRS: Dir[] = ["south", "north", "west", "east"];

export class Player {
  x: number; y: number; dir: Dir = "south"; anim: Anim = "idle";
  hp = MAX_HP; money = 0;
  lastMoveAt = Date.now();
  lastPunch = 0;
  lastChat = 0;
  lastEmote = 0;
  deadUntil = 0;
  tokens = 40;              // rate-limit bucket (messages)
  strikes = 0;              // anti-cheat corrections
  admin = false;
  constructor(public id: string, public name: string, public look: Appearance, public conn: Conn, x: number, y: number, public userId: string | null) {
    this.x = x; this.y = y;
  }
  state(): PlayerState { return { id: this.id, name: this.name, x: this.x, y: this.y, dir: this.dir, anim: this.anim, hp: this.hp, maxHp: MAX_HP, look: this.look, money: this.money }; }
  snap(): SnapPlayer { return { id: this.id, name: this.name, x: Math.round(this.x), y: Math.round(this.y), dir: this.dir, anim: this.anim, hp: this.hp, look: this.look }; }
}

export class Game {
  readonly world: CollisionWorld;
  readonly players = new Map<string, Player>();
  private timers: NodeJS.Timeout[] = [];

  constructor(readonly map: MapData, meta: WorldMeta, private store: Store) {
    this.world = new CollisionWorld(map, meta);
  }

  start() {
    this.timers.push(setInterval(() => this.broadcastSnapshots(), 1000 / SNAP_RATE));
    this.timers.push(setInterval(() => { for (const p of this.players.values()) p.tokens = Math.min(40, p.tokens + 20); }, 1000));
    this.timers.push(setInterval(() => this.saveAll(), 30_000));
  }
  stop() { this.timers.forEach(clearInterval); }

  spawnPoint() { return this.map.spawns[Math.floor(Math.random() * this.map.spawns.length)]; }

  inSafeZone(x: number, y: number) { return this.map.zones.some((z) => z.safe && pointInRect(x, y, z)); }

  join(p: Player) {
    const old = [...this.players.values()].find((o) => p.userId && o.userId === p.userId);
    if (old) { old.conn.send({ t: "error", code: "replaced", text: "Logged in from another device." }); this.leave(old.id); old.conn.close(4000, "replaced"); }
    if (this.world.playerBlocked(p.x, p.y)) { const s = this.spawnPoint(); p.x = s.x; p.y = s.y; }
    this.players.set(p.id, p);
    p.conn.send({ t: "welcome", you: p.state(), serverTime: Date.now() });
    this.broadcast({ t: "notice", text: `${p.name} joined the city.` }, p.id);
  }

  leave(id: string) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    this.save(p);
    this.broadcast({ t: "left", id });
  }

  private save(p: Player) {
    if (p.userId) this.store.saveProgress(p.userId, { x: p.x, y: p.y, hp: Math.max(1, p.hp), money: p.money }).catch(() => {});
  }
  saveAll() { for (const p of this.players.values()) this.save(p); }

  handle(p: Player, m: ClientMsg) {
    if (--p.tokens < 0) { if (p.tokens < -40) p.conn.close(4001, "rate limit"); return; }
    switch (m.t) {
      case "move": return this.onMove(p, m);
      case "chat": return this.onChat(p, m.text);
      case "attack": return this.onAttack(p);
      case "emote": return this.onEmote(p, m.e);
      case "door": return this.onDoor(p, m.id);
      case "ping": return p.conn.send({ t: "pong", c: m.c, s: Date.now() });
    }
  }

  private onMove(p: Player, m: Extract<ClientMsg, { t: "move" }>) {
    if (p.deadUntil) return;
    const now = Date.now();
    const dt = now - p.lastMoveAt;
    const check = validateMove(this.world, p.x, p.y, m.x, m.y, dt);
    p.lastMoveAt = now;
    if (!check.ok) {
      p.strikes++;
      p.conn.send({ t: "correct", x: p.x, y: p.y, seq: m.seq });
      return;
    }
    p.x = m.x; p.y = m.y;
    if (DIRS.includes(m.dir)) p.dir = m.dir;
    if (ANIMS.includes(m.anim) && m.anim !== "dead") p.anim = m.anim;
  }

  private onChat(p: Player, text: unknown) {
    if (typeof text !== "string") return;
    const now = Date.now();
    if (now - p.lastChat < 800) return;
    p.lastChat = now;
    if (text.startsWith("/")) return this.command(p, text.slice(1).trim().split(/\s+/));
    const clean = filterChat(text.slice(0, CHAT_MAX).replace(/[\u0000-\u001f]/g, "").trim());
    if (!clean) return;
    const msg: ServerMsg = { t: "chat", from: p.id, name: p.name, text: clean };
    for (const o of this.players.values()) if (Math.hypot(o.x - p.x, o.y - p.y) < VIEW_RADIUS) o.conn.send(msg);
  }

  /** Admin commands. Permission is checked on the server, never trusted from the client. */
  private command(p: Player, args: string[]) {
    const allowed = p.admin || process.env.DEV_COMMANDS === "1";
    if (!allowed) return p.conn.send({ t: "notice", text: "Unknown command." });
    const [cmd, a, b] = args;
    const tp = (x: number, y: number) => {
      p.x = x; p.y = y; p.lastMoveAt = Date.now();
      p.conn.send({ t: "teleport", x, y, dir: p.dir });
    };
    switch (cmd) {
      case "tp": if (Number.isFinite(+a) && Number.isFinite(+b) && !this.world.playerBlocked(+a, +b)) tp(+a, +b); else p.conn.send({ t: "notice", text: "Blocked or invalid position." }); break;
      case "goto": {
        const z = this.map.zones.find((z) => z.name.toLowerCase().startsWith(args.slice(1).join(" ").toLowerCase()));
        if (!z) return p.conn.send({ t: "notice", text: "Zone not found." });
        // nearest free spot to the zone centre
        for (let r = 0; r < 400; r += 12) for (let k = 0; k < 16; k++) {
          const x = z.x + z.w / 2 + Math.cos(k / 16 * Math.PI * 2) * r, y = z.y + z.h / 2 + Math.sin(k / 16 * Math.PI * 2) * r;
          if (!this.world.playerBlocked(x, y)) return tp(x, y);
        }
        break;
      }
      case "where": p.conn.send({ t: "notice", text: `x=${Math.round(p.x)} y=${Math.round(p.y)}` }); break;
      case "heal": p.hp = MAX_HP; p.conn.send({ t: "hit", target: p.id, from: p.id, dmg: 0, hp: p.hp }); break;
      default: p.conn.send({ t: "notice", text: "Commands: /tp x y, /goto zone, /where, /heal" });
    }
  }

  private onEmote(p: Player, e: unknown) {
    const now = Date.now();
    if (!Number.isInteger(e) || (e as number) < 0 || (e as number) >= EMOTES.length || now - p.lastEmote < 700) return;
    p.lastEmote = now;
    this.broadcastNear(p.x, p.y, { t: "emote", from: p.id, e: e as number });
  }

  private onAttack(p: Player) {
    const now = Date.now();
    if (p.deadUntil || now - p.lastPunch < PUNCH_COOLDOWN) return;
    p.lastPunch = now;
    if (this.inSafeZone(p.x, p.y)) { p.conn.send({ t: "notice", text: "Combat is disabled in safe zones." }); return; }
    const fx = p.dir === "west" ? -1 : p.dir === "east" ? 1 : 0;
    const fy = p.dir === "north" ? -1 : p.dir === "south" ? 1 : 0;
    let best: Player | null = null, bestD = Infinity;
    for (const o of this.players.values()) {
      if (o === p || o.deadUntil || this.inSafeZone(o.x, o.y)) continue;
      const dx = o.x - p.x, dy = o.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > PUNCH_RANGE) continue;
      if (dx * fx + dy * fy < -4) continue;           // must be in front
      if (d < bestD) { best = o; bestD = d; }
    }
    if (!best) return;
    best.hp = Math.max(0, best.hp - PUNCH_DAMAGE);
    // knockback, validated against collision
    const kb = this.world.move(best.x, best.y, fx * 14, fy * 14);
    best.x = kb.x; best.y = kb.y; best.lastMoveAt = Date.now();
    best.conn.send({ t: "correct", x: best.x, y: best.y, seq: -1 });
    this.broadcastNear(best.x, best.y, { t: "hit", target: best.id, from: p.id, dmg: PUNCH_DAMAGE, hp: best.hp });
    if (best.hp <= 0) this.kill(best);
  }

  private kill(p: Player) {
    p.anim = "dead";
    p.deadUntil = Date.now() + RESPAWN_MS;
    this.broadcastNear(p.x, p.y, { t: "died", id: p.id });
    const id = p.id;
    setTimeout(() => {
      const q = this.players.get(id);
      if (!q) return;
      const hospital = this.map.doors.find((d) => d.label === "Hospital");
      const s = hospital ? { x: hospital.to.x, y: hospital.to.y } : this.spawnPoint();
      q.x = s.x; q.y = s.y; q.hp = MAX_HP; q.anim = "idle"; q.deadUntil = 0;
      this.broadcastNear(q.x, q.y, { t: "respawn", id: q.id, x: q.x, y: q.y, hp: q.hp });
      q.conn.send({ t: "respawn", id: q.id, x: q.x, y: q.y, hp: q.hp });
    }, RESPAWN_MS);
  }

  private onDoor(p: Player, id: string) {
    const d = this.map.doors.find((x) => x.id === id);
    if (!d || p.deadUntil) return;
    const r = d.rect, pad = 24;
    if (!pointInRect(p.x, p.y, { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad })) return;
    p.x = d.to.x; p.y = d.to.y; p.dir = d.to.dir;
    p.lastMoveAt = Date.now();
    p.conn.send({ t: "teleport", x: p.x, y: p.y, dir: p.dir });
  }

  /** Interest management: each player only receives players within VIEW_RADIUS. */
  private broadcastSnapshots() {
    const time = Date.now();
    const all = [...this.players.values()];
    for (const p of all) {
      const near = all.filter((o) => Math.abs(o.x - p.x) < VIEW_RADIUS && Math.abs(o.y - p.y) < VIEW_RADIUS).map((o) => o.snap());
      p.conn.send({ t: "snap", time, players: near });
    }
  }

  broadcast(m: ServerMsg, except?: string) { for (const p of this.players.values()) if (p.id !== except) p.conn.send(m); }
  broadcastNear(x: number, y: number, m: ServerMsg) {
    for (const p of this.players.values()) if (Math.abs(p.x - x) < VIEW_RADIUS && Math.abs(p.y - y) < VIEW_RADIUS) p.conn.send(m);
  }
}

const BLOCKED = ["nigger", "faggot", "retard"];
export function filterChat(s: string): string {
  let out = s;
  for (const w of BLOCKED) out = out.replace(new RegExp(w, "gi"), (m) => "*".repeat(m.length));
  return out;
}
