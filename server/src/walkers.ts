// Neighbours: peaceful people who stroll the sidewalks, sit on benches, sunbathe on the beach or party at night.
// How many are out depends on the hour; they appear and leave only where no player can see it happen.
// They never fight and can't be hurt (the fighting code only looks at MobWorld).
import { WALKERS, WALKER_SPEED, dayTime, walkerShare, weatherAt, isWet, homeAreaAt, pointInRect, VIEW_RADIUS, type Dir, type MobSnap, type WalkerRole } from "@urban/shared";
import type { Game } from "./game";

interface Spot { x: number; y: number }
interface Walker {
  id: number; role: WalkerRole; x: number; y: number; dir: Dir; mv: boolean; sit: boolean;
  tx?: number; ty?: number; bench?: number;
  /** lifeguard job: shouting for help in the water / being towed to the beach by this player id */
  help?: boolean; towedBy?: string;
  /** dancing while standing (club-goers / night owls) */
  leaving?: boolean; dance?: number; waitUntil: number; stuck: number; head: string; body: string;
}

const CELL = 384;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pickOf = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
/** half of what a phone in landscape shows at the widest zoom (+ margin): appearing/leaving happens outside it */
const SEEN_X = 960, SEEN_Y = 560;

class SpotGrid {
  all: Spot[] = [];
  private cells = new Map<string, Spot[]>();
  add(s: Spot) {
    this.all.push(s);
    const k = `${Math.floor(s.x / CELL)},${Math.floor(s.y / CELL)}`;
    let c = this.cells.get(k); if (!c) this.cells.set(k, c = []); c.push(s);
  }
  /** a random spot 60..450 px from (x, y) */
  near(x: number, y: number): Spot | null {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let i = 0; i < 12; i++) {
      const c = this.cells.get(`${cx + Math.floor(rand(-1, 2))},${cy + Math.floor(rand(-1, 2))}`);
      if (!c?.length) continue;
      const s = pickOf(c), d = Math.hypot(s.x - x, s.y - y);
      if (d > 60 && d < 450) return s;
    }
    return null;
  }
}

export class Walkers {
  readonly list = new Map<number, Walker>();
  readonly spots: Record<WalkerRole, SpotGrid> = { street: new SpotGrid(), beach: new SpotGrid(), night: new SpotGrid(), club: new SpotGrid() };
  /** seat = where the sitter is drawn; ax/ay = free spot just in front, where they walk to */
  private benches: (Spot & { ax: number; ay: number })[] = [];
  private benchUsed = new Set<number>();
  private seq = 1_000_000;            // never clashes with fighting mobs' ids
  private nextCensus = 0;
  /** inside each club, just in front of its exit: club-goers come in and leave through here (even in sight) */
  readonly clubDoors: Spot[] = [];

  constructor(private g: Game) {
    const map = g.map, T = map.tile;
    const cityW = map.rooms?.length ? Math.min(...map.rooms.map((r) => r.x)) / T - 2 : map.width;
    const night = map.zones.find((z) => z.name === "Nightlife");
    for (let ty = 0; ty < map.height; ty++) for (let tx = 0; tx < cityW; tx++) {
      const name = map.palette[map.ground[ty * map.width + tx]] ?? "";
      const beach = name === "sand";
      if (!beach && !/^(sidewalk|pavers|cobble|plaza)/.test(name)) continue;
      const x = (tx + 0.5) * T, y = (ty + 0.75) * T;
      if (g.world.playerBlocked(x, y) || g.world.playerBlocked(x, y + 10) || g.world.isWater(x, y) || homeAreaAt(map, x, y) >= 0) continue;
      if (beach) this.spots.beach.add({ x, y });
      else { this.spots.street.add({ x, y }); if (night && pointInRect(x, y, night)) this.spots.night.add({ x, y }); }
    }
    // club-goers: the free floor of the Neon Club (and its VIP floor)
    for (const r of map.rooms ?? []) {
      if (!/Neon Club|Club ·/.test(r.title)) continue;
      for (let y = r.y + T * 1.5; y < r.y + r.h - T; y += T / 2) for (let x = r.x + T; x < r.x + r.w - T; x += T / 2)
        if (!g.world.playerBlocked(x, y) && !g.world.playerBlocked(x, y + 10)) this.spots.club.add({ x, y });
      for (const d of map.doors) {
        const cx = d.rect.x + d.rect.w / 2, cy = d.rect.y + d.rect.h / 2;
        if (!pointInRect(cx, cy, r)) continue;
        const front = [24, 40, 56].map((k) => ({ x: cx, y: d.rect.y - k })).find((s) => !g.world.playerBlocked(s.x, s.y) && !g.world.playerBlocked(s.x, s.y + 10));
        if (front) this.clubDoors.push(front);
      }
    }
    for (const o of map.objects) {
      if (!/^bench_(wood|metal|stone)/.test(o.type) || o.x >= cityW * T || homeAreaAt(map, o.x, o.y) >= 0) continue;
      const front = [10, 18, 26, 34].map((d) => ({ ax: o.x, ay: o.y + d })).find((f) => !g.world.playerBlocked(f.ax, f.ay));
      if (front) this.benches.push({ x: o.x, y: o.y + 1, ...front });
    }
  }

  private seen(x: number, y: number) {
    for (const p of this.g.players.values()) if (Math.abs(p.x - x) < SEEN_X && Math.abs(p.y - y) < SEEN_Y) return true;
    return false;
  }

  /** keep the number of people out in line with the hour (every couple of seconds) */
  census(now = Date.now()) {
    const t = dayTime(now);
    for (const role of Object.keys(WALKERS) as WalkerRole[]) {
      const grid = this.spots[role]; if (!grid.all.length) continue;
      const want = Math.round(WALKERS[role] * walkerShare(role, t, isWet(weatherAt(now))));
      const mine = [...this.list.values()].filter((w) => w.role === role && !w.help && !w.towedBy && !w.leaving);
      if (role === "club" && this.clubDoors.length) {                 // the club: in and out through the door
        if (mine.length < want) this.spawn(role, pickOf(this.clubDoors), now);
        else if (mine.length > want) { const w = pickOf(mine); const d = this.clubDoors.reduce((a, b) => Math.hypot(a.x - w.x, a.y - w.y) < Math.hypot(b.x - w.x, b.y - w.y) ? a : b); w.leaving = true; w.tx = d.x; w.ty = d.y; w.dance = undefined; w.waitUntil = 0; }
        continue;
      }
      if (mine.length < want) {
        for (let k = 0, made = 0; k < 30 && made < Math.min(4, want - mine.length); k++) {
          const s = pickOf(grid.all);
          if (this.seen(s.x, s.y)) continue;
          this.spawn(role, s, now); made++;
        }
      } else if (mine.length > want) {
        const w = mine.find((m) => !this.seen(m.x, m.y));            // goes home where nobody is looking
        if (w) this.remove(w);
      }
    }
  }

  private spawn(role: WalkerRole, s: Spot, now: number) {
    const look = this.g.looks;
    const bodies = look.body.filter((b) => !/police|cop|guard|swat|firefighter|hitman|judge|prisoner/i.test(b));
    const w: Walker = { id: this.seq++, role, x: s.x, y: s.y, dir: pickOf(["south", "north", "east", "west"] as Dir[]), mv: false, sit: false,
      waitUntil: now + rand(0, 3000), stuck: 0, head: pickOf(look.head), body: pickOf(bodies.length ? bodies : look.body) };
    this.list.set(w.id, w);
  }
  /** a bather in trouble out in the water (lifeguard job) */
  addSwimmer(x: number, y: number, now = Date.now()) {
    this.spawn("beach", { x, y }, now);
    const w = this.list.get(this.seq - 1)!;
    w.help = true; w.dir = "north"; return w;
  }
  /** back on the beach after a rescue (or giving up): sits down to recover */
  landSwimmer(w: Walker, now = Date.now()) {
    w.help = false; w.towedBy = undefined; w.tx = w.ty = undefined; w.sit = true; w.dir = "south"; w.waitUntil = now + rand(8000, 15000);
  }
  drop(id: number) { const w = this.list.get(id); if (w) this.remove(w); }
  private remove(w: Walker) { if (w.bench !== undefined) this.benchUsed.delete(w.bench); this.list.delete(w.id); }

  private chooseTarget(w: Walker, now: number) {
    if (w.role === "street" && Math.random() < 0.18) {
      const free = this.benches.map((b, i) => ({ b, i })).filter(({ b, i }) => !this.benchUsed.has(i) && Math.hypot(b.x - w.x, b.y - w.y) < 500);
      if (free.length) { const { b, i } = pickOf(free); w.tx = b.ax; w.ty = b.ay; w.bench = i; this.benchUsed.add(i); return; }
    }
    const s = this.spots[w.role].near(w.x, w.y);
    if (s) { w.tx = s.x; w.ty = s.y; }
    else w.waitUntil = now + 2000;
  }

  private arrive(w: Walker, now: number) {
    w.mv = false; w.tx = w.ty = undefined;
    if (w.leaving) return this.remove(w);
    if (w.bench !== undefined) {
      const b = this.benches[w.bench]; w.x = b.x; w.y = b.y; w.dir = "south"; w.sit = true;
      w.waitUntil = now + rand(9000, 22000);
    } else if (w.role === "beach" && Math.random() < 0.45) { w.sit = true; w.waitUntil = now + rand(10000, 25000); }
    else if (w.role === "club" && Math.random() < 0.75 || w.role === "night" && Math.random() < 0.35) { w.dance = Math.floor(Math.random() * 4); w.waitUntil = now + rand(6000, 15000); }
    else if (Math.random() < 0.4) w.waitUntil = now + rand(1500, 5000);
  }

  tick(dt: number, now = Date.now()) {
    if (now >= this.nextCensus) { this.nextCensus = now + 2000; this.census(now); }
    for (const w of this.list.values()) {
      if (w.help || w.towedBy) continue;                 // the lifeguard job moves them
      if (now < w.waitUntil) { w.mv = false; continue; }
      w.dance = undefined;
      if (w.sit) { w.sit = false; if (w.bench !== undefined) { const b = this.benches[w.bench]; w.x = b.ax; w.y = b.ay; this.benchUsed.delete(w.bench); w.bench = undefined; } }
      if (w.tx === undefined || w.ty === undefined) { this.chooseTarget(w, now); if (w.tx === undefined) continue; }
      const dx = w.tx - w.x, dy = (w.ty ?? w.y) - w.y, len = Math.hypot(dx, dy);
      if (len < 8) { this.arrive(w, now); continue; }
      const step = Math.min(len, WALKER_SPEED[w.role] * dt);
      const n = this.g.world.move(w.x, w.y, (dx / len) * step, (dy / len) * step);
      const ok = !this.g.world.isWater(n.x, n.y) && homeAreaAt(this.g.map, n.x, n.y) < 0;
      const moved = ok ? Math.hypot(n.x - w.x, n.y - w.y) : 0;
      if (ok) { w.x = n.x; w.y = n.y; }
      w.mv = moved > 0.2;
      if (Math.abs(dx) > Math.abs(dy) + 4) w.dir = dx < 0 ? "west" : "east"; else if (Math.abs(dy) > Math.abs(dx) + 4) w.dir = dy < 0 ? "north" : "south";
      if (moved < step * 0.3) {                     // walked into something: give up this target
        if (++w.stuck > 8 && w.leaving) { this.remove(w); continue; }
        if (w.stuck > 8) {
          w.stuck = 0; w.tx = w.ty = undefined;
          if (w.bench !== undefined) { this.benchUsed.delete(w.bench); w.bench = undefined; }
          w.mv = false; w.waitUntil = now + rand(500, 1500);
        }
      } else w.stuck = 0;
    }
  }

  snapFor(px: number, py: number): MobSnap[] {
    const out: MobSnap[] = [];
    for (const w of this.list.values()) {
      if (Math.abs(w.x - px) > VIEW_RADIUS || Math.abs(w.y - py) > VIEW_RADIUS) continue;
      out.push({ id: w.id, k: "walker", x: Math.round(w.x), y: Math.round(w.y), dir: w.dir, hp: 1, maxHp: 1, head: w.head, body: w.body, atk: 0, mv: w.mv, sit: w.sit || undefined, help: w.help || undefined, dance: w.dance });
    }
    return out;
  }
}
