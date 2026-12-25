// Fighting NPCs: they patrol their district, chase nearby players, hit them and respawn after being beaten.
import { advanceContract, SWAT_STARS, SWAT_HP_MULT, CIVILIAN_ZONES, CIVILIANS_PER_ZONE, CIVILIAN_RESPAWN_MS, MUG_LOOT, MUG_RANGE, MUG_STARS, CIVILIAN_KILL_STARS, DEFAULT_WEAPON, MOB_KINDS, MOB_CAMPS, MOB_LEASH, MOB_RESPAWN_MS, VIEW_RADIUS, homeAreaAt, type Dir, type MobSnap } from "@urban/shared";
import type { Game, Player } from "./game";

interface Mob {
  burnUntil?: number; curseUntil?: number;
  id: number; kind: string; x: number; y: number; hx: number; hy: number; dir: Dir; hp: number; maxHp: number;
  robbed?: boolean; fearUntil?: number; fleeX?: number; fleeY?: number; wanderAt?: number; wx?: number; wy?: number;
  raid?: number; cop?: string; head: string; body: string; atk: number; mv: boolean; deadUntil: number; lastAtk: number; zone: { x: number; y: number; w: number; h: number };
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pickOf = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];

export const RAID_REWARD_X = 3;
export const RAID_MS = 4 * 60_000;

export class MobWorld {
  mobs = new Map<number, Mob>();
  raidZone: string | null = null;
  raidUntil = 0;
  private seq = 1;
  constructor(private g: Game) {}

  spawnAll() {
    this.mobs.clear();
    for (const camp of MOB_CAMPS) {
      const zone = this.g.map.zones.find((z) => z.name === camp.zone);
      if (zone) for (const k of camp.kinds) this.spawn(k, zone);
    }
    for (const name of CIVILIAN_ZONES) {
      const zone = this.g.map.zones.find((z) => z.name === name);
      if (zone && !zone.safe) for (let i = 0; i < CIVILIANS_PER_ZONE; i++) this.spawn("civilian", zone);
    }
  }

  /** admin: remove every fighter (no reward) / drop one next to a point */
  clear() { const n = this.mobs.size; this.mobs.clear(); return n; }
  count() { let n = 0; for (const m of this.mobs.values()) if (!m.deadUntil) n++; return n; }
  spawnNear(kind: string, x: number, y: number) {
    const def = MOB_KINDS[kind]; if (!def) return false;
    const zone = { x: x - 120, y: y - 120, w: 240, h: 240 };
    const before = this.mobs.size; this.spawn(kind, zone); return this.mobs.size > before;
  }

  /** A gang raid: a pack (with a boss) takes over a district for a few minutes; kills pay triple. */
  startRaid(zoneName?: string): string | null {
    if (this.raidZone) return null;
    const camps = MOB_CAMPS.map((c) => this.g.map.zones.find((z) => z.name === c.zone)).filter((z): z is NonNullable<typeof z> => !!z && !z.safe);
    const zone = zoneName ? this.g.map.zones.find((z) => z.name.toLowerCase() === zoneName.toLowerCase() && !z.safe) : pickOf(camps);
    if (!zone) return null;
    this.raidUntil = Date.now() + RAID_MS; this.raidZone = zone.name;
    for (const k of ["thug", "thug", "thug", "thug", "enforcer", "enforcer", "boss"]) {
      const before = this.seq; this.spawn(k, zone);
      const m = this.mobs.get(before); if (m && m.id === before) m.raid = this.raidUntil;
    }
    this.g.broadcast({ t: "notice", text: `🚨 GANG RAID in ${zone.name}! Beat them within 4 minutes: kills pay x${RAID_REWARD_X}.` });
    return zone.name;
  }
  private endRaid(won: boolean) {
    for (const [id, m] of this.mobs) if (m.raid) this.mobs.delete(id);
    this.g.broadcast({ t: "notice", text: won ? `✅ The raid on ${this.raidZone} was crushed!` : `The gang left ${this.raidZone}.` });
    this.raidZone = null; this.raidUntil = 0;
  }

  private freeSpot(zone: Mob["zone"]) {
    for (let i = 0; i < 120; i++) {
      const x = rand(zone.x + 40, zone.x + zone.w - 40), y = rand(zone.y + 40, zone.y + zone.h - 40);
      if (!this.g.world.playerBlocked(x, y) && !this.g.world.isWater(x, y) && !this.g.inSafeZone(x, y)) return { x, y };
    }
    return null;
  }

  private spawn(kind: string, zone: Mob["zone"], keep?: Mob) {
    const spot = this.freeSpot(zone), def = MOB_KINDS[kind];
    if (!spot || !def) return;
    const look = this.g.looks;
    const m: Mob = keep ?? { id: this.seq++, kind, x: 0, y: 0, hx: 0, hy: 0, dir: "south", hp: 0, maxHp: def.hp, head: pickOf(look.head), body: kind === "civilian" ? pickOf(look.body.filter((b) => !/police|cop|guard|firefighter|hitman|judge/i.test(b))) : pickOf(look.body), atk: 0, mv: false, deadUntil: 0, lastAtk: 0, zone };
    m.robbed = false; m.fearUntil = 0; m.wanderAt = 0;
    m.x = m.hx = spot.x; m.y = m.hy = spot.y; m.hp = def.hp; m.deadUntil = 0; m.burnUntil=0; m.mv = false;
    this.mobs.set(m.id, m);
  }

  /** officers currently after a player */
  copsOf(id: string) { let n = 0; for (const m of this.mobs.values()) if (m.cop === id && !m.deadUntil) n++; return n; }
  dropCops(id: string) { for (const [k, m] of [...this.mobs]) if (m.cop === id) this.mobs.delete(k); }
  /** an officer appears out of sight of the wanted player (400-560 px away) and runs at them */
  spawnCop(p: Player) {
    if (!this.g.police) return false;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(400, 560), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (this.g.world.playerBlocked(x, y) || this.g.world.isWater(x, y) || this.g.inSafeZone(x, y) || homeAreaAt(this.g.map, x, y) >= 0) continue;
      const look = this.g.looks, def = MOB_KINDS.cop;
      const heavy = p.wanted >= SWAT_STARS;
      const body = (heavy ? look.body.find((b) => /guard|swat/i.test(b)) : null) ?? look.body.find((b) => /police|cop|uniform/i.test(b)) ?? pickOf(look.body);
      const hp = heavy ? def.hp * SWAT_HP_MULT : def.hp;
      const m: Mob = { id: this.seq++, kind: "cop", x, y, hx: x, hy: y, dir: "south", hp, maxHp: hp, head: pickOf(look.head), body, atk: 0, mv: false, deadUntil: 0, lastAtk: 0, zone: { x: x - 100, y: y - 100, w: 200, h: 200 }, cop: p.id };
      this.mobs.set(m.id, m); return true;
    }
    return false;
  }
  /** an officer appears at an exact spot (e.g. through the door of a bank being robbed) and goes for `p` */
  spawnCopAt(p: Player, x: number, y: number) {
    if (!this.g.police) return;
    const look = this.g.looks, def = MOB_KINDS.cop;
    const heavy = p.wanted >= SWAT_STARS;
    const body = (heavy ? look.body.find((b) => /guard|swat/i.test(b)) : null) ?? look.body.find((b) => /police|cop|uniform/i.test(b)) ?? pickOf(look.body);
    const hp = heavy ? def.hp * SWAT_HP_MULT : def.hp;
    const m: Mob = { id: this.seq++, kind: "cop", x, y, hx: x, hy: y, dir: "south", hp, maxHp: hp, head: pickOf(look.head), body, atk: 0, mv: false, deadUntil: 0, lastAtk: 0, zone: { x: x - 100, y: y - 100, w: 200, h: 200 }, cop: p.id };
    this.mobs.set(m.id, m);
  }
  /** Mobs a player can see (the city only: homes are private spaces). */
  snapFor(p: Player): MobSnap[] {
    if (homeAreaAt(this.g.map, p.x, p.y) >= 0) return [];
    const out: MobSnap[] = [];
    for (const m of this.mobs.values()) {
      if (m.deadUntil || Math.abs(m.x - p.x) > VIEW_RADIUS || Math.abs(m.y - p.y) > VIEW_RADIUS) continue;
      out.push({ id: m.id, burnUntil:m.burnUntil, k: m.kind, x: Math.round(m.x), y: Math.round(m.y), dir: m.dir, hp: m.hp, maxHp: m.maxHp, head: m.head, body: m.body, atk: m.atk, mv: m.mv });
    }
    return out;
  }

  /** nearest mob in front of a melee swing */
  pick(p: Player, fx: number, fy: number, range: number, tol: number): { mob: Mob; d: number } | null {
    let best: { mob: Mob; d: number } | null = null;
    for (const m of this.mobs.values()) {
      if (m.deadUntil) continue;
      const dx = m.x - p.x, dy = m.y - p.y, forward = dx * fx + dy * fy, lateral = Math.abs(dx * fy - dy * fx), d = Math.hypot(dx, dy);
      if (d > range || forward < 0 || lateral > tol + 8) continue;
      if (!best || d < best.d) best = { mob: m, d };
    }
    return best;
  }

  /** the mob a bullet is touching, if any */
  at(x: number, y: number): Mob | null {
    for (const m of this.mobs.values()) if (!m.deadUntil && Math.hypot(m.x - x, m.y - (y + 16)) < 22) return m;
    return null;
  }

  /** a citizen is scared of `p`: runs away from them for a while */
  private scare(m: Mob, p: Player, ms = 9000) { m.fearUntil = Date.now() + ms; m.fleeX = p.x; m.fleeY = p.y; }

  /** GTA-style mugging: an armed player next to a citizen empties their pockets once; the citizen runs and a star goes up. */
  mug(p: Player, id?: number): string {
    if (p.deadUntil || this.g.inSafeZone(p.x, p.y)) return "Not here.";
    if (p.equipped === DEFAULT_WEAPON) return "Pull out a weapon to rob someone.";
    let best: Mob | null = null, bd = MUG_RANGE;
    for (const m of this.mobs.values()) {
      if (m.kind !== "civilian" || m.deadUntil || (id !== undefined && m.id !== id)) continue;
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < bd) { best = m; bd = d; }
    }
    if (!best) return "Get closer to someone.";
    this.scare(best, p, 12000);
    if (best.robbed) return "Their pockets are empty.";
    best.robbed = true;
    const loot = Math.round(rand(MUG_LOOT[0], MUG_LOOT[1]));
    p.money += loot; this.g.wallet(p, loot); this.g.addXp(p, 4); if (p.userId) advanceContract(p.inv, "mugger");
    this.g.addWanted(p, MUG_STARS);
    this.g.broadcastNear(best.x, best.y, { t: "mugged", id: best.id, loot, by: p.id });
    return `Mugged: +$${loot}`;
  }

  /** a citizen was hurt: runs; killing one is a serious crime (no reward) */
  private hurtCivilian(p: Player, m: Mob, dmg: number) {
    m.hp = Math.max(0, m.hp - dmg); this.scare(m, p, 15000);
    this.g.broadcastNear(m.x, m.y, { t: "mobhit", id: m.id, dmg, hp: m.hp, from: p.id });
    if (m.hp > 0) return;
    m.deadUntil = Date.now() + CIVILIAN_RESPAWN_MS; this.g.addWanted(p, CIVILIAN_KILL_STARS);
    this.g.broadcastNear(m.x, m.y, { t: "mobdie", id: m.id, by: p.id, reward: 0 });
  }

  damage(p: Player, m: Mob, dmg: number) {
    if (m.deadUntil) return;
    if (m.kind === "civilian") return this.hurtCivilian(p, m, dmg);
    m.hp = Math.max(0, m.hp - dmg);
    if (m.cop) this.g.addWanted(p, m.hp <= 0 ? 2 : 1);
    this.g.broadcastNear(m.x, m.y, { t: "mobhit", id: m.id, dmg, hp: m.hp, from: p.id });
    if (m.hp > 0) return;
    const def = MOB_KINDS[m.kind], reward = Math.round(rand(def.reward[0], def.reward[1])) * (m.raid ? RAID_REWARD_X : 1);
    m.deadUntil = Date.now() + MOB_RESPAWN_MS; m.burnUntil=0;
    p.npcKills++; p.money += reward; this.g.addXp(p, Math.max(8, Math.round(reward / 3)));
    if (p.userId) { advanceContract(p.inv, "fighter"); if (m.raid) advanceContract(p.inv, "raid"); }
    this.g.wallet(p, reward); this.g.intro.event(p, "fight");
    this.g.broadcastNear(m.x, m.y, { t: "mobdie", id: m.id, by: p.id, reward });
  }

  tick(dt: number) {
    const now = Date.now(), players = [...this.g.players.values()];
    if (this.raidZone) {
      const left = [...this.mobs.values()].filter((m) => m.raid && !m.deadUntil).length;
      if (!left) this.endRaid(true); else if (now >= this.raidUntil) this.endRaid(false);
    }
    for (const m of this.mobs.values()) {
      if (m.cop) {
        const t0 = this.g.players.get(m.cop);
        if (m.deadUntil || !t0 || t0.wanted <= 0) { this.mobs.delete(m.id); continue; }
      }
      if (m.deadUntil) { if (m.raid) continue; if (now >= m.deadUntil) this.spawn(m.kind, m.zone, m); continue; }
      const def = MOB_KINDS[m.kind];
      if (m.kind === "civilian") { this.tickCivilian(m, dt, now); continue; }
      let target: Player | null = null, td = def.aggro;
      for (const p of m.cop ? players.filter((q) => q.id === m.cop) : players) {
        if (m.cop) { if (p.deadUntil || p.god || p.invisible || homeAreaAt(this.g.map, p.x, p.y) >= 0 || this.g.inSafeZone(p.x, p.y)) continue; target = p; td = Math.hypot(p.x - m.x, p.y - m.y); continue; }
        if (p.deadUntil || p.invisible || p.god || homeAreaAt(this.g.map, p.x, p.y) >= 0 || this.g.inSafeZone(p.x, p.y)) continue;
        const d = Math.hypot(p.x - m.x, p.y - m.y);
        if (d < td && Math.hypot(p.x - m.hx, p.y - m.hy) < MOB_LEASH) { target = p; td = d; }
      }
      let gx: number | null = null, gy: number | null = null, speed = def.speed * (Date.now() < (m.curseUntil ?? 0) ? 0.55 : 1);
      if (target) {
        if (td > 36) { gx = target.x; gy = target.y; }
        else {
          m.dir = Math.abs(target.x - m.x) > Math.abs(target.y - m.y) ? (target.x < m.x ? "west" : "east") : (target.y < m.y ? "north" : "south");
          if (now - m.lastAtk >= 900) {
            m.lastAtk = now; m.atk++;
            const dmg = this.g.dmgTo(null, target, def.dmg, false);
            target.hp = Math.max(0, target.hp - dmg);
            this.g.broadcastNear(target.x, target.y, { t: "hit", target: target.id, from: `m${m.id}`, dmg, hp: target.hp });
            if (target.hp <= 0) this.g.kill(target);
          }
        }
      } else {
        if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.01);
        if (Math.hypot(m.hx - m.x, m.hy - m.y) > 20) { gx = m.hx; gy = m.hy; speed *= 0.7; }
      }
      m.mv = false;
      if (gx !== null && gy !== null) {
        const dx = gx - m.x, dy = gy - m.y, len = Math.hypot(dx, dy) || 1;
        const step = Math.min(len, speed * dt);
        const n = this.g.world.move(m.x, m.y, (dx / len) * step, (dy / len) * step);
        if (!this.g.inSafeZone(n.x, n.y) && !this.g.world.isWater(n.x, n.y)) { m.mv = Math.hypot(n.x - m.x, n.y - m.y) > 0.2; m.x = n.x; m.y = n.y; }
        if (Math.abs(dx) > Math.abs(dy) + 4) m.dir = dx < 0 ? "west" : "east"; else if (Math.abs(dy) > Math.abs(dx) + 4) m.dir = dy < 0 ? "north" : "south";
      }
    }
  }

  private tickCivilian(m: Mob, dt: number, now: number) {
    let gx: number | null = null, gy: number | null = null, speed = MOB_KINDS.civilian.speed;
    if (now < (m.fearUntil ?? 0) && m.fleeX !== undefined && m.fleeY !== undefined) {
      const dx = m.x - m.fleeX, dy = m.y - m.fleeY, len = Math.hypot(dx, dy) || 1;
      gx = m.x + (dx / len) * 120; gy = m.y + (dy / len) * 120; speed *= 2.1;
    } else {
      if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.01);
      if (now >= (m.wanderAt ?? 0)) {
        m.wanderAt = now + rand(2500, 7000);
        if (Math.random() < 0.35) { m.wx = undefined; m.wy = undefined; }
        else { const a = Math.random() * Math.PI * 2, r = rand(40, 200); m.wx = m.hx + Math.cos(a) * r; m.wy = m.hy + Math.sin(a) * r; }
      }
      if (m.wx !== undefined && m.wy !== undefined && Math.hypot(m.wx - m.x, m.wy - m.y) > 10) { gx = m.wx; gy = m.wy; speed *= 0.7; }
    }
    m.mv = false;
    if (gx === null || gy === null) return;
    const dx = gx - m.x, dy = gy - m.y, len = Math.hypot(dx, dy) || 1, step = Math.min(len, speed * dt);
    const n = this.g.world.move(m.x, m.y, (dx / len) * step, (dy / len) * step);
    if (!this.g.inSafeZone(n.x, n.y) && !this.g.world.isWater(n.x, n.y)) { m.mv = Math.hypot(n.x - m.x, n.y - m.y) > 0.2; m.x = n.x; m.y = n.y; }
    else { m.wanderAt = 0; }
    if (Math.abs(dx) > Math.abs(dy) + 4) m.dir = dx < 0 ? "west" : "east"; else if (Math.abs(dy) > Math.abs(dx) + 4) m.dir = dy < 0 ? "north" : "south";
  }
}
