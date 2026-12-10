// Lifeguard job (server side): shifts at the beach tower, bathers in trouble, towing them back, pay.
import { LIFEGUARD_RANGE, LIFEGUARD_SHIFT_MS, RESCUE_CALL_MS, RESCUE_GRAB, RESCUE_REWARD, RESCUE_TIME_MS, RESCUE_XP, dayTime, lifeguardTower, walkerShare } from "@urban/shared";
import type { Game, Player } from "./game";

interface Shift { until: number; rescues: number; earned: number; nextCall: number; call?: { walker: number; until: number; reward: number }; towing?: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** how far a lifeguard may wander from the tower before the shift is over */
const POST_RANGE = 2600;
/** time to bring a bather back to the sand once you've got them */
const TOW_MS = 60_000;

export class Lifeguard {
  readonly shifts = new Map<string, Shift>();
  readonly tower: { x: number; y: number } | null;
  /** open water just off the beach, near the tower: where bathers get into trouble */
  readonly sea: { x: number; y: number }[] = [];

  constructor(private g: Game) {
    this.tower = lifeguardTower(g.map);
    if (!this.tower) return;
    const T = g.map.tile, w = g.world;
    for (let x = this.tower.x - 1400; x <= this.tower.x + 1400; x += T) {
      let y = this.tower.y;
      for (let k = 0; k < 20 && !w.isWater(x, y); k++) y += T;
      if (!w.isWater(x, y)) continue;
      for (const d of [1.5, 2.5, 3.5]) {
        const sy = Math.round(y + d * T);
        if (!w.isWater(x, sy) || !w.isWater(x, sy - 12)) continue;
        if (g.map.objects.some((o) => Math.abs(o.x - x) < 110 && sy > o.y - 140 && sy < o.y + 50)) continue;      // not under a boat or a buoy
        this.sea.push({ x, y: sy });
      }
    }
  }

  /** the beach is open (bathers about) at this time of day */
  open(now = Date.now()) { return walkerShare("beach", dayTime(now)) > 0.08; }        // the tower opens by daylight, rain or shine
  nearTower(p: Player) { return !!this.tower && Math.hypot(p.x - this.tower.x, p.y - this.tower.y) <= LIFEGUARD_RANGE; }

  start(p: Player, now = Date.now()) {
    if (!this.tower || p.deadUntil) return;
    if (!this.nearTower(p)) return p.conn.send({ t: "notice", text: "Ve a la torre de socorrista de la playa." });
    if (this.shifts.has(p.id)) return;
    if (!this.open(now)) return p.conn.send({ t: "notice", text: "La playa está cerrada. Vuelve de día para hacer de socorrista." });
    this.g.stopOtherJobs(p);
    const s: Shift = { until: now + LIFEGUARD_SHIFT_MS, rescues: 0, earned: 0, nextCall: now + rand(4000, 7000) };
    this.shifts.set(p.id, s);
    p.conn.send({ t: "lifeguard", on: true, until: s.until, rescues: 0 });
    p.conn.send({ t: "notice", text: "Turno de socorrista: vigila el mar. Si alguien pide ayuda, nada hasta él y tráelo a la arena." });
  }

  stop(p: Player, why?: string) {
    const s = this.shifts.get(p.id); if (!s) return;
    this.endCall(s);
    this.shifts.delete(p.id);
    p.conn.send({ t: "lifeguard", on: false, rescues: s.rescues });
    p.conn.send({ t: "job", target: null });
    p.conn.send({ t: "notice", text: `${why ?? "Fin del turno de socorrista."} Rescates: ${s.rescues} · ganado: $${s.earned}.` });
  }
  /** the player left the game */
  drop(id: string) { const s = this.shifts.get(id); if (s) { this.endCall(s); this.shifts.delete(id); } }

  private endCall(s: Shift) {
    if (s.call) this.g.walkers.drop(s.call.walker);
    s.call = undefined; s.towing = undefined;
  }

  private newCall(p: Player, s: Shift, now: number) {
    const spots = this.sea.filter((q) => { const d = Math.hypot(q.x - p.x, q.y - p.y); return d > 250 && d < 1100; });
    const spot = spots[Math.floor(Math.random() * spots.length)];
    if (!spot) { s.nextCall = now + 5000; return; }
    const w = this.g.walkers.addSwimmer(spot.x, spot.y, now);
    const reward = Math.round(rand(RESCUE_REWARD[0], RESCUE_REWARD[1]));
    s.call = { walker: w.id, until: now + RESCUE_TIME_MS, reward };
    p.conn.send({ t: "job", kind: "rescue", target: { x: spot.x, y: spot.y, label: "¡Socorro!" }, until: s.call.until, reward });
    p.conn.send({ t: "notice", text: `¡Un bañista pide ayuda! Nada hasta él (recompensa $${reward}).` });
  }

  tick(now = Date.now()) {
    for (const [id, s] of this.shifts) {
      const p = this.g.players.get(id);
      if (!p) { this.drop(id); continue; }
      if (p.deadUntil) { this.stop(p, "Has caído: el turno se acabó."); continue; }
      if (this.tower && Math.hypot(p.x - this.tower.x, p.y - this.tower.y) > POST_RANGE) { this.stop(p, "Te alejaste demasiado de la playa."); continue; }
      const call = s.call, w = call ? this.g.walkers.list.get(call.walker) : undefined;
      if (call && !w) { s.call = undefined; s.towing = undefined; }
      if (call && w) {
        if (now > call.until) {
          this.endCall(s); s.nextCall = now + rand(RESCUE_CALL_MS[0], RESCUE_CALL_MS[1]);
          p.conn.send({ t: "job", target: null });
          p.conn.send({ t: "notice", text: "Llegaste tarde: el bañista volvió solo a la orilla." });
        } else if (s.towing === undefined) {
          if (Math.hypot(w.x - p.x, w.y - p.y) <= RESCUE_GRAB) {
            s.towing = w.id; w.help = false; w.towedBy = p.id; call.until = now + TOW_MS;
            const back = this.tower!;
            p.conn.send({ t: "job", kind: "rescue", target: { x: back.x, y: back.y, label: "Llévalo a la arena" }, until: call.until, reward: call.reward });
            p.conn.send({ t: "notice", text: "¡Lo tienes! Vuelve nadando a la arena." });
          }
        } else {
          w.x = p.x; w.y = p.y + 14; w.dir = p.dir; w.mv = true;           // towed right behind the lifeguard
          if (!this.g.world.isWater(p.x, p.y) && this.onSand(p.x, p.y)) {
            this.g.walkers.landSwimmer(w, now);
            w.y = p.y + 4;
            s.call = undefined; s.towing = undefined; s.rescues++; s.earned += call.reward;
            p.money += call.reward; this.g.wallet(p, call.reward); this.g.addXp(p, RESCUE_XP);
            p.inv.rescues_total = (p.inv.rescues_total ?? 0) + 1; this.g.weekly.add(p, "rescues"); this.g.save(p);
            s.nextCall = now + rand(RESCUE_CALL_MS[0], RESCUE_CALL_MS[1]);
            p.conn.send({ t: "job", target: null });
            p.conn.send({ t: "lifeguard", on: true, until: s.until, rescues: s.rescues });
            this.g.broadcastNear(p.x, p.y, { t: "notice", text: `${p.name} ha rescatado a un bañista. +$${call.reward}` });
          }
        }
        continue;
      }
      if (now > s.until || !this.open(now)) { this.stop(p); continue; }
      if (now >= s.nextCall) this.newCall(p, s, now);
    }
  }

  private onSand(x: number, y: number) {
    const m = this.g.map, tx = Math.floor(x / m.tile), ty = Math.floor(y / m.tile);
    return (m.palette[m.ground[ty * m.width + tx]] ?? "").startsWith("sand");
  }
}
