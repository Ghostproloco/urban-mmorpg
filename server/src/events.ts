// Surprise city events (shared/src/events.ts): one at a time, every 8-14 minutes, announced to everybody.
import { CONCERT_RADIUS, CONCERT_TIP, CONCERT_TIP_MS, EVENT_GAP_MS, EVENT_LEN_MS, GOLD_RANGE, GOLD_REWARD, ICECREAM_ITEM, ICECREAM_RANGE,
  BAG_SLOTS, MAX_STACK, hidingSpots, invCount, type CityEvent, type CityEventKind } from "@urban/shared";
import type { Game, Player } from "./game";

const VAN_ZONES = ["Central Plaza", "Sunset Park", "Beach", "Harbor Front", "Commercial District", "Skatepark", "South Park", "Nightlife"];
const between = (a: number, b: number) => a + Math.random() * (b - a);

export class CityEvents {
  ev: CityEvent | null = null;
  private next = Date.now() + between(4 * 60_000, 8 * 60_000);
  private seq = 0;
  private served = new Set<string>();
  private lastTip = 0;
  constructor(private g: Game) {}

  private zoneAt(x: number, y: number) {
    return this.g.map.zones.filter((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h).sort((a, b) => a.w * a.h - b.w * b.h)[0]?.name
      ?? `cerca de ${[...this.g.map.zones].sort((a, b) => Math.hypot(a.x + a.w / 2 - x, a.y + a.h / 2 - y) - Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y))[0]?.name ?? "la plaza"}`;
  }
  /** a free spot near the middle of a district, with room around it */
  private nearCentre(zone: string, room = 40) {
    const z = this.g.map.zones.find((q) => q.name === zone); if (!z) return null;
    const w = this.g.world, free = (x: number, y: number) => !w.playerBlocked(x, y) && !w.isWater(x, y);
    for (let r = 0; r < 600; r += 16) for (let k = 0; k < 24; k++) {
      const x = z.x + z.w / 2 + Math.cos(k / 24 * Math.PI * 2) * r, y = z.y + z.h / 2 + Math.sin(k / 24 * Math.PI * 2) * r;
      if (free(x, y) && free(x - room, y) && free(x + room, y) && free(x, y - room / 2) && free(x, y + room / 2)) return { x: Math.round(x), y: Math.round(y) };
    }
    return null;
  }
  start(kind: CityEventKind, now = Date.now()): boolean {
    let at: { x: number; y: number } | null = null;
    if (kind === "gold") { const all = hidingSpots(this.g.map, this.g.meta); at = all.length ? all[Math.floor(Math.random() * all.length)] : null; }
    else if (kind === "icecream") at = this.nearCentre(VAN_ZONES[Math.floor(Math.random() * VAN_ZONES.length)], 70);
    else at = this.nearCentre("Central Plaza", 60);
    if (!at) return false;
    this.ev = { id: ++this.seq, kind, x: at.x, y: at.y, until: now + EVENT_LEN_MS[kind], zone: this.zoneAt(at.x, at.y) };
    this.served.clear(); this.lastTip = now;
    this.g.broadcast({ t: "cityevent", ev: this.ev });
    const where = this.ev.zone;
    this.g.broadcast({ t: "notice", text: {
      gold: `¡Ha aparecido un COFRE DORADO en ${where}! El primero que lo pise se lo lleva. (Móvil > Mapa > EVENTO)`,
      icecream: `¡El camión de helados está en ${where}! Helado gratis para todos durante 3 minutos.`,
      concert: `¡Concierto en ${where}! Baila cerca del escenario y te darán propinas.`,
    }[kind] });
    return true;
  }
  end(now = Date.now()) {
    this.ev = null; this.next = now + between(...EVENT_GAP_MS);
    this.g.broadcast({ t: "cityevent", ev: null });
  }
  tick(now = Date.now()) {
    if (this.ev && now >= this.ev.until) {
      const k = this.ev.kind; this.end(now);
      if (k === "gold") this.g.broadcast({ t: "notice", text: "Nadie encontró el cofre dorado a tiempo. ¡Se ha esfumado!" });
      return;
    }
    if (!this.ev && now >= this.next && this.g.players.size) {
      const kinds: CityEventKind[] = ["gold", "icecream", "concert"];
      if (!this.start(kinds[Math.floor(Math.random() * kinds.length)], now)) this.next = now + 60_000;
    }
    if (this.ev?.kind === "concert" && now - this.lastTip >= CONCERT_TIP_MS) {          // tips for the dancers
      this.lastTip = now;
      for (const p of this.g.players.values()) {
        if (p.dance === undefined || p.deadUntil || Math.hypot(p.x - this.ev.x, p.y - this.ev.y) > CONCERT_RADIUS) continue;
        p.money += CONCERT_TIP; this.g.wallet(p, CONCERT_TIP); this.g.addXp(p, 2);
        p.inv.concert_tips = (p.inv.concert_tips ?? 0) + 1; this.g.save(p);
        p.conn.send({ t: "cityevent", ev: this.ev, fx: "tip", amount: CONCERT_TIP });
      }
    }
  }
  handle(p: Player, op: unknown) {
    const ev = this.ev; if (!ev || p.deadUntil) return;
    const d = Math.hypot(p.x - ev.x, p.y - ev.y);
    if (op === "gold" && ev.kind === "gold" && d <= GOLD_RANGE) {
      const prize = Math.round(between(...GOLD_REWARD) / 50) * 50;
      p.money += prize; this.g.wallet(p, prize); this.g.addXp(p, 30); this.g.save(p);
      this.g.broadcast({ t: "cityevent", ev: null, fx: "gold", by: p.name, amount: prize });
      this.g.broadcast({ t: "notice", text: `${p.name} ha encontrado el cofre dorado: $${prize}.` });
      this.ev = null; this.next = Date.now() + between(...EVENT_GAP_MS);
    } else if (op === "icecream" && ev.kind === "icecream" && d <= ICECREAM_RANGE) {
      const key = p.userId ?? p.id;
      if (this.served.has(key)) return p.conn.send({ t: "notice", text: "Ya te has llevado tu helado. ¡No seas glotón!" });
      const have = p.inv[ICECREAM_ITEM] ?? 0;
      if (have >= MAX_STACK || (!have && invCount(p.inv) >= BAG_SLOTS)) return p.conn.send({ t: "notice", text: "No te cabe en la mochila." });
      this.served.add(key); p.inv[ICECREAM_ITEM] = have + 1; this.g.wallet(p); this.g.save(p);
      p.conn.send({ t: "cityevent", ev, fx: "icecream" });
      p.conn.send({ t: "notice", text: "¡Helado gratis! Está en tu mochila (recupera vida)." });
    }
  }
}
