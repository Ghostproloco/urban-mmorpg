// House parties (server side): who is throwing one, for how long, who is inside. Visiting is open while it lasts.
import { PARTY_COOLDOWN_MS, PARTY_MS, PARTY_XP, PARTY_XP_EVERY_MS, houseLayout, houseType, plotAt, type HomeParty } from "@urban/shared";
import type { Game, Player } from "./game";

export class HomeParties {
  readonly list = new Map<number, HomeParty>();
  /** host account → when they may throw the next one */
  private next = new Map<string, number>();
  private xpAt = 0;
  constructor(private g: Game) {}

  open(plot: number) { return this.list.has(plot); }
  message() { return { t: "parties" as const, list: [...this.list.values()] }; }

  start(p: Player, now = Date.now()) {
    const say = (text: string) => p.conn.send({ t: "notice", text });
    const h = p.home, t = h && houseType(h.type);
    if (!p.userId || !h || !t || !this.g.map.housing) return say("Necesitas una casa para montar una fiesta.");
    if (this.list.has(h.plot)) return say("Tu fiesta ya está en marcha.");
    const wait = (this.next.get(p.userId) ?? 0) - now;
    if (wait > 0) return say(`Descansa un poco: podrás montar otra fiesta en ${Math.ceil(wait / 60_000)} min.`);
    const L = houseLayout(this.g.map.housing, h.plot, t), T = this.g.map.tile;
    this.list.set(h.plot, { host: p.name, plot: h.plot, until: now + PARTY_MS, guests: 0,
      x: L.floor.x0 * T, y: L.floor.y0 * T, w: (L.floor.x1 - L.floor.x0 + 1) * T, h: (L.floor.y1 - L.floor.y0 + 1) * T });
    this.next.set(p.userId, now + PARTY_MS + PARTY_COOLDOWN_MS);
    this.g.broadcast({ t: "notice", text: `${p.name} ha montado una fiesta en su casa durante 15 minutos. ¡Todos invitados! Móvil > Vivienda > Ir a la fiesta.` });
    this.g.broadcast(this.message());
    if (plotAt(this.g.map, p.x, p.y) !== h.plot) this.g.enterHomeOf(p);
  }

  /** every second: parties end; every 15 s dancing guests get XP and the host's best crowd is counted */
  tick(now = Date.now()) {
    let changed = false;
    for (const [plot, party] of this.list) if (now >= party.until) {
      this.list.delete(plot); changed = true;
      for (const q of this.g.players.values()) if (plotAt(this.g.map, q.x, q.y) === plot) q.conn.send({ t: "notice", text: `La fiesta de ${party.host} ha terminado. ¡Gracias por venir!` });
    }
    if (now >= this.xpAt) {
      this.xpAt = now + PARTY_XP_EVERY_MS;
      for (const party of this.list.values()) {
        const inside = [...this.g.players.values()].filter((q) => plotAt(this.g.map, q.x, q.y) === party.plot);
        const host = inside.find((q) => q.home?.plot === party.plot && q.name === party.host);
        const guests = inside.filter((q) => q !== host);
        for (const q of guests) if (q.dance !== undefined && !q.deadUntil) this.g.addXp(q, PARTY_XP);
        if (guests.length !== party.guests) { party.guests = guests.length; changed = true; }
        if (host && guests.length > (host.inv.party_guests_best ?? 0)) { host.inv.party_guests_best = guests.length; this.g.save(host); }
      }
    }
    if (changed) this.g.broadcast(this.message());
  }
}
