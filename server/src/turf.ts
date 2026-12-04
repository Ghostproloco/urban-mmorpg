// Authoritative safe damage, district ownership, persisted hold-time ledger and tax payouts.
import { SAFE_HP, TURF_TAX, TURF_TAX_MS, advanceContract, type GangRank, type TurfInfo } from "@urban/shared";
import type { Player, Game } from "./game";

interface Stat { tag: string; name: string; baseMs: number; turfMs: number }
interface Saved { owners: Record<string, { gangId: string; tag: string }>; stats: Record<string, Stat>; hp?: Record<string, number> }

export class TurfWorld {
  points = new Map<string, { x: number; y: number }>();
  owners: Record<string, { gangId: string; tag: string }> = {};
  stats: Record<string, Stat> = {};
  private hp: Record<string,number> = {};
  private dirty = false; private lastSave = Date.now(); private lastTax = Date.now(); private lastCheck = Date.now(); private lastSent = ""; private lastRank = 0;
  private ready = false;
  constructor(private g: Game) {}
  /** Safe positions come from the generated or upgraded map. */
  private setup() {
    if (this.ready) return; this.ready = true;
    for (const b of this.g.map.safehouses ?? []) this.points.set(b.zone, b.safe);
  }

  async init() {
    this.setup();
    const saved = (await this.g.store.loadKv("turf")) as Saved | null;
    if (saved) { this.owners = saved.owners ?? {}; this.stats = saved.stats ?? {}; this.hp = saved.hp ?? {}; }
    await this.prune();
    // districts that stopped being bases (only the Industrial Base exists now) must not keep owners, tax or damage
    for (const z of Object.keys(this.owners)) if (!this.points.has(z)) { delete this.owners[z]; this.dirty = true; }
    for (const z of Object.keys(this.hp)) if (!this.points.has(z)) { delete this.hp[z]; this.dirty = true; }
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
      const o = this.owners[zone];
      return { zone, x: Math.round(p.x), y: Math.round(p.y), owner: zone === "Industrial Zone" ? this.g.baseOwnerTag() : o?.tag ?? null, challenger: null, progress: SAFE_HP-this.health(zone), required: SAFE_HP, hp: this.health(zone), maxHp: SAFE_HP };
    });
  }
  health(zone: string) { const n=this.hp[zone]; return Number.isInteger(n) && n>0 && n<=SAFE_HP ? n : SAFE_HP; }
  /** One shared set per trigger, so shotgun pellets can only remove one HP from each safe. */
  hit(zone: string, p: Player, hit: Set<string>) {
    if(hit.has(zone)) return; hit.add(zone);
    const owner=zone==='Industrial Zone'?this.g.baseOwnerId():this.owners[zone]?.gangId;
    if(!p.gangId){p.conn.send({t:'notice',text:'Únete a una pandilla para conquistar bases.'});return;}
    if(owner===p.gangId)return;
    this.hp[zone]=this.health(zone)-1; this.dirty=true;
    if(this.hp[zone]===0){
      this.hp[zone]=SAFE_HP;
      if(zone==='Industrial Zone')this.g.captureBase(p);
      else this.owners[zone]={gangId:p.gangId,tag:p.tag??'Gang'};
      this.noteBase(p.gangId,p.tag??'Gang');
      if(p.userId){advanceContract(p.inv,'territory');this.g.wallet(p);this.g.save(p);}
      this.g.broadcast({t:'notice',text:`[${p.tag??'Gang'}] conquistó ${zone}. Caja fuerte restaurada: 50/50.`});
    }
    this.flush(); this.g.broadcast(this.message());
  }
  /** Rectangle slightly outside the solid safe body: bullets stop visibly at its surface. */
  at(x:number,y:number) {
    this.setup();
    for(const [zone,p] of this.points)if(Math.abs(x-p.x)<=30 && y>=p.y-40 && y<=p.y+12)return zone;
    return null;
  }
  blast(x:number,y:number,radius:number,p:Player,hit:Set<string>) {
    this.setup();
    for(const [zone,s] of this.points){
      const tx=Math.max(s.x-30,Math.min(s.x+30,x)),ty=Math.max(s.y-40,Math.min(s.y+12,y));
      const d=Math.hypot(tx-x,ty-y);if(d>radius)continue;
      let clear=true;
      for(let t=0;t<d;t+=4)if(this.g.world.playerBlocked(x+(tx-x)*t/d,y+(ty-y)*t/d)){clear=false;break;}
      if(clear)this.hit(zone,p,hit);
    }
  }
  ranking(): GangRank[] {
    const baseId = this.g.baseOwnerId();
    return Object.entries(this.stats).map(([id, s]) => ({ tag: s.tag, name: s.name, baseMs: s.baseMs, turfMs: s.turfMs, baseOwner: id === baseId, turfs: this.turfsOf(id) }))
      .filter((r) => r.baseMs > 0 || r.turfMs > 0 || r.turfs > 0 || r.baseOwner)
      .sort((a, b) => (b.baseMs + b.turfMs) - (a.baseMs + a.turfMs)).slice(0, 12);
  }
  message() { return { t: "turfs" as const, list: this.list(), ranking: this.ranking() }; }

  // ---- admin tools (the permission check is in Game.command)
  zoneNamed(q: string) { this.setup(); const s = q.toLowerCase(); return [...this.points.keys()].find((z) => z.toLowerCase().startsWith(s)); }
  gangByTag(tag: string): { id: string; tag: string } | null {
    const t = tag.toLowerCase();
    for (const [id, s] of Object.entries(this.stats)) if (s.tag.toLowerCase() === t) return { id, tag: s.tag };
    for (const o of Object.values(this.owners)) if (o.tag.toLowerCase() === t) return { id: o.gangId, tag: o.tag };
    for (const p of this.g.players.values()) if (p.gangId && p.tag?.toLowerCase() === t) return { id: p.gangId, tag: p.tag! };
    return null;
  }
  /** give a district to a gang (tag) or free it (null) */
  adminSetOwner(zone: string, gang: { id: string; tag: string } | null) {
    this.hp[zone] = SAFE_HP;
    if (zone === "Industrial Zone") this.g.setBaseOwner(gang);
    else if (gang) this.owners[zone] = { gangId: gang.id, tag: gang.tag }; else delete this.owners[zone];
    if (gang) this.noteBase(gang.id, gang.tag);
    this.flush(); this.g.broadcast(this.message());
  }
  adminHealth(zone: string, hp: number) { this.hp[zone] = Math.max(1, Math.min(SAFE_HP, Math.round(hp))); this.flush(); this.g.broadcast(this.message()); }
  /** set the held hours of a gang (base = Industrial base, turf = districts) */
  adminHours(gang: { id: string; tag: string }, kind: "base" | "turf", hours: number) {
    const s = this.stat(gang.id, gang.tag); const ms = Math.max(0, Math.round(hours * 3_600_000));
    if (kind === "base") s.baseMs = ms; else s.turfMs = ms;
    this.flush(); this.g.broadcast(this.message());
  }
  adminReset() { this.owners = {}; this.hp = {}; this.g.setBaseOwner(null); this.flush(); this.g.broadcast(this.message()); }
  describe(): string[] {
    this.setup();
    const lines = [...this.points.keys()].map((z) => `${z}: ${(z === "Industrial Zone" ? this.g.baseOwnerTag() : this.owners[z]?.tag) || "free"} (${this.health(z)}/${SAFE_HP})`);
    const rk = this.ranking().slice(0, 5).map((r) => `[${r.tag}] base ${Math.round(r.baseMs / 360000) / 10}h · turf ${Math.round(r.turfMs / 360000) / 10}h`);
    return [...lines, ...rk];
  }

  /** every second */
  tick() {
    this.setup();
    const now = Date.now();
    const baseId = this.g.baseOwnerId();
    if (baseId) { const s = this.stats[baseId]; if (s) { s.baseMs += 1000; this.dirty = true; } }
    for (const o of Object.values(this.owners)) { const s = this.stats[o.gangId]; if (s) { s.turfMs += 1000; this.dirty = true; } }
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
    void this.g.store.saveKv("turf", { owners: this.owners, stats: this.stats, hp: this.hp } satisfies Saved).catch((e) => { this.dirty=true; console.error("save turf", e); });
  }
}
