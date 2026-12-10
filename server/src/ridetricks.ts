// Board / bike extras (server side): repainting at the Wheels & Boards stall and tricks in the Skatepark.
// Only the server decides points and money; the client just asks.
import { RIDE_BY_ID, RIDE_COLORS, RIDE_COMBO_MAX_MULT, RIDE_COMBO_MS, RIDE_PAINT_PRICE, RIDE_SHOP_ID, RIDE_TRICKS, RIDE_TRICK_CD_MS,
  RIDE_TRICK_HOURLY_CAP, RIDE_TRICK_ZONE, inRoom, pointInRect, rideColorKey, rideColorOf } from "@urban/shared";
import type { Game, Player } from "./game";

interface Combo { n: number; pts: number; last: number; names: string[] }
const SHOP_RANGE = 150;

export class RideTricks {
  private combos = new Map<string, Combo>();
  /** player id → money earned from tricks in the current hour window */
  private earned = new Map<string, { since: number; total: number }>();
  constructor(private g: Game) {}

  paint(p: Player, ride: unknown, color: unknown) {
    const def = typeof ride === "string" ? RIDE_BY_ID[ride] : undefined, c = Number(color);
    if (!def || !p.inv[`ride_${def.id}`] || !Number.isInteger(c) || c < 0 || c >= RIDE_COLORS.length || p.deadUntil) return;
    const shop = this.g.map.shops?.find((s) => s.id === RIDE_SHOP_ID);
    if (!shop || Math.hypot(shop.x - p.x, shop.y - p.y) > SHOP_RANGE) return p.conn.send({ t: "notice", text: "Ve a Wheels & Boards (Skatepark) para pintarlo." });
    if (rideColorOf(p.inv, def.id) === c) return;
    if (p.money < RIDE_PAINT_PRICE) return p.conn.send({ t: "notice", text: `Pintarlo cuesta $${RIDE_PAINT_PRICE}.` });
    p.money -= RIDE_PAINT_PRICE; p.inv[rideColorKey(def.id)] = c + 1;
    this.g.wallet(p); this.g.save(p);
    p.conn.send({ t: "notice", text: `¡${def.name} pintado de ${RIDE_COLORS[c].name.toLowerCase()}! (-$${RIDE_PAINT_PRICE})` });
  }

  /** a trick while riding in the Skatepark: points (more when chained), paid when the combo ends */
  trick(p: Player, trick: unknown, now = Date.now()) {
    const t = RIDE_TRICKS.find((q) => q.id === trick);
    if (!t || !p.ride || p.deadUntil || inRoom(this.g.map, p.x, p.y) || this.g.world.isWater(p.x, p.y)) return;
    const zone = this.g.map.zones.find((z) => z.name === RIDE_TRICK_ZONE);
    if (!zone || !pointInRect(p.x, p.y, zone)) return p.conn.send({ t: "notice", text: "Los trucos se hacen en el Skatepark." });
    let c = this.combos.get(p.id);
    if (c && now - c.last < RIDE_TRICK_CD_MS) return;
    if (c && now - c.last > RIDE_COMBO_MS) { this.pay(p, c); c = undefined; }
    c ??= { n: 0, pts: 0, last: now, names: [] };
    c.n++; c.last = now; c.names.push(t.name);
    const mult = Math.min(c.n, RIDE_COMBO_MAX_MULT), pts = t.pts * mult;
    c.pts += pts; this.combos.set(p.id, c);
    this.g.addXp(p, 1);
    this.g.broadcastNear(p.x, p.y, { t: "ridetrick", id: p.id, trick: t.id, combo: c.n, pts: c.pts });
  }

  /** every second: close combos that timed out */
  tick(now = Date.now()) {
    for (const [id, c] of this.combos) {
      if (now - c.last <= RIDE_COMBO_MS) continue;
      this.combos.delete(id);
      const p = this.g.players.get(id); if (p) this.pay(p, c, now);
    }
  }

  private pay(p: Player, c: Combo, now = Date.now()) {
    this.combos.delete(p.id);
    if (c.pts > (p.inv.skate_best ?? 0)) { p.inv.skate_best = c.pts; if (c.n >= 3) p.conn.send({ t: "notice", text: `¡Tu mejor combo! ${c.pts} puntos.` }); }
    if (c.n < 3) return this.g.save(p);
    let e = this.earned.get(p.id);
    if (!e || now - e.since > 3600_000) { e = { since: now, total: 0 }; this.earned.set(p.id, e); }
    const cash = Math.min(Math.floor(c.pts / 10), RIDE_TRICK_HOURLY_CAP - e.total);
    if (cash > 0) { e.total += cash; p.money += cash; this.g.wallet(p, cash); }
    this.g.save(p);
    p.conn.send({ t: "notice", text: `Combo de ${c.n} trucos: ${c.pts} puntos${cash > 0 ? ` · +$${cash}` : " (ya has cobrado el máximo de esta hora)"}.` });
  }
}
