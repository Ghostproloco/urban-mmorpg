// Gang turf and the hold-time ledger. The Industrial Base lives in Game (tickBase); this class adds four more flags
// (TURF_ZONES), counts how long every gang has held the base and the turf (cumulative, persisted), pays the turf tax and
// tells everybody the ranking. All capture rules run here on the server.
import { TURF_RADIUS, TURF_REQUIRED, TURF_TAX, TURF_TAX_MS, TURF_ZONES, advanceContract, turfPoint, type GangRank, type TurfInfo } from "@urban/shared";
import type { Game } from "./game";

interface Stat { tag: string; name: string; baseMs: number; turfMs: number }
interface Saved { owners: Record<string, { gangId: string; tag: string }>; stats: Record<string, Stat> }

export class TurfWorld {
  points = new Map<string, { x: number; y: number }>();
  owners: Record<string, { gangId: string; tag: string }> = {};
  stats: Record<string, Stat> = {};
  private cap = new Map<string, { gang: string | null; progress: number }>();
  private dirty = false; private lastSave = Date.now(); private lastTax = Date.now(); private lastCheck = Date.now(); private lastSent = ""; private lastRank = 0;
  private ready = false;
  constructor(private g: Game) {}
  /** flag positions (needs the map, so not done in the constructor) */
  private setup() {
    if (this.ready) return; this.ready = true;
    for (const z of TURF_ZONES) { const p = turfPoint(this.g.map, this.g.world, z); if (p) this.points.set(z, p); }
  }

  async init() {
    this.setup();
    const saved = (await this.g.store.loadKv("turf")) as Saved | null;
    if (saved) { this.owners = saved.owners ?? {}; this.stats = saved.stats ?? {}; }
    await this.prune();
    const b = this.g.baseOwnerId();
    if (b) { const gang = await this.g.store.gangById(b); if (gang) this.stat(b, gang.tag, gang.name); }
  }
  /** forget gangs that were deleted */
  private async prune() {
    for (const id of new Set([...Object.keys(this.stats), ...Object.values(this.owners).map((o) => o.gangId)])) {
      const gang = await this.g.store.gangById(id);
      if (!gang) { delete this.stats[id]; for (const z of Object.keys(this.owners)) if (this.owners[z].gangId === id) delete this.owners[z]; this.dirty = true; }
      else if (this.stats[id]) { this.stats[id].name = gang.name; this.stats[id].tag = gang.tag; }
    }
  }
  private stat(id: string, tag: string, name = tag): Stat { return (this.stats[id] ??= { tag, name, baseMs: 0, turfMs: 0 }); }
  /** Game calls this when a gang takes the base */
  noteBase(gangId: string, tag: string) {
    const s = this.stat(gangId, tag); s.tag = tag; this.dirty = true;
    void this.g.store.gangById(gangId).then((gang) => { if (gang) { s.name = gang.name; this.dirty = true; } });
  }
  turfsOf(gangId: string) { return Object.values(this.owners).filter((o) => o.gangId === gangId).length; }

  list(): TurfInfo[] {
    this.setup();
    return [...this.points].map(([zone, p]) => {
      const c = this.cap.get(zone), o = this.owners[zone];
      return { zone, x: Math.round(p.x), y: Math.round(p.y), owner: o?.tag ?? null, challenger: c?.gang ? this.stats[c.gang]?.tag ?? "?" : null, progress: c?.progress ?? 0, required: TURF_REQUIRED };
    });
  }
  ranking(): GangRank[] {
    const baseId = this.g.baseOwnerId();
    return Object.entries(this.stats).map(([id, s]) => ({ tag: s.tag, name: s.name, baseMs: s.baseMs, turfMs: s.turfMs, baseOwner: id === baseId, turfs: this.turfsOf(id) }))
      .filter((r) => r.baseMs > 0 || r.turfMs > 0 || r.turfs > 0 || r.baseOwner)
      .sort((a, b) => (b.baseMs + b.turfMs) - (a.baseMs + a.turfMs)).slice(0, 12);
  }
  message() { return { t: "turfs" as const, list: this.list(), ranking: this.ranking() }; }

  /** every second */
  tick() {
    this.setup();
    const now = Date.now();
    const baseId = this.g.baseOwnerId();
    if (baseId) { const s = this.stats[baseId]; if (s) { s.baseMs += 1000; this.dirty = true; } }
    for (const o of Object.values(this.owners)) { const s = this.stats[o.gangId]; if (s) { s.turfMs += 1000; this.dirty = true; } }
    for (const [zone, pt] of this.points) {
      const present = [...this.g.players.values()].filter((p) => p.gangId && !p.deadUntil && p.hp > 0 && !p.carOf && Math.hypot(p.x - pt.x, p.y - pt.y) <= TURF_RADIUS);
      const gangs = new Set(present.map((p) => p.gangId!));
      const challenger = gangs.size === 1 ? present[0].gangId! : null;
      const owner = this.owners[zone]?.gangId ?? null;
      if (challenger && challenger !== owner) {
        const c = this.cap.get(zone);
        const progress = c?.gang === challenger ? c.progress + 1 : 1;
        this.cap.set(zone, { gang: challenger, progress });
        this.stat(challenger, present[0].tag ?? "?");
        if (progress >= TURF_REQUIRED) {
          this.owners[zone] = { gangId: challenger, tag: present[0].tag ?? "?" }; this.cap.delete(zone); this.dirty = true;
          for (const m of present) if (m.userId) { advanceContract(m.inv, "territory"); this.g.wallet(m); this.g.save(m); }
          this.g.broadcast({ t: "notice", text: `[${present[0].tag ?? "Gang"}] took over ${zone}! They collect a tax from it every minute.` });
          void this.g.store.gangById(challenger).then((gang) => { if (gang) this.stat(challenger, gang.tag, gang.name).name = gang.name; });
        }
      } else this.cap.delete(zone);
    }
    if (now - this.lastTax >= TURF_TAX_MS) {
      this.lastTax = now;
      for (const p of this.g.players.values()) {
        const n = p.gangId ? this.turfsOf(p.gangId) : 0;
        if (!n || !p.userId) continue;
        p.money += n * TURF_TAX; this.g.wallet(p, n * TURF_TAX); this.g.save(p);
        p.conn.send({ t: "notice", text: `Turf tax: +$${n * TURF_TAX} (${n} district${n > 1 ? "s" : ""} of your gang)` });
      }
    }
    if (now - this.lastCheck >= 120_000) { this.lastCheck = now; void this.prune(); }
    if (this.dirty && now - this.lastSave >= 30_000) this.flush();
    const msg = this.message(), key = JSON.stringify(msg.list);
    if (key !== this.lastSent || now - this.lastRank >= 10_000) { this.lastSent = key; this.lastRank = now; this.g.broadcast(msg); }
  }
  flush() {
    this.dirty = false; this.lastSave = Date.now();
    void this.g.store.saveKv("turf", { owners: this.owners, stats: this.stats } satisfies Saved).catch((e) => console.error("save turf", e));
  }
}
