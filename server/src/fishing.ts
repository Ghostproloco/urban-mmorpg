// Fishing (server side): cast, bite, reel in at the right moment, sell at the Fish Market.
import { BAG_SLOTS, FISH, FISH_LAG_MS, FISH_MARKET_RANGE, FISH_MOVE_TOL, FISH_WAIT_MS, FISH_XP, MAX_STACK, castPoint, dayTime, fishDexKey, fishItem, fishMarket, invCount, nightFactor, rollFish, weatherAt, RAIN_RARE_BOOST, STORM_RARE_BOOST, type FishDef } from "@urban/shared";
import type { Game, Player } from "./game";

export interface Line { x: number; y: number; bx: number; by: number; biteAt: number; fish: FishDef; bitten: boolean }
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Fishing {
  readonly lines = new Map<string, Line>();
  readonly market: { x: number; y: number } | null;
  constructor(private g: Game) { this.market = fishMarket(g.map); }

  cast(p: Player, now = Date.now()) {
    if (p.deadUntil || this.lines.has(p.id) || this.g.cars.role(p)) return;
    const at = castPoint((x, y) => this.g.world.isWater(x, y), p.x, p.y, p.dir);
    if (!at) return p.conn.send({ t: "notice", text: "Ponte en la orilla o en el muelle mirando al agua." });
    const sky = weatherAt(now);                                          // rain brings the rare ones out
    const fish = rollFish(nightFactor(dayTime(now)), Math.random(), sky === "storm" ? STORM_RARE_BOOST : sky === "rain" ? RAIN_RARE_BOOST : 1);
    this.lines.set(p.id, { x: p.x, y: p.y, bx: at.x, by: at.y, biteAt: now + rand(FISH_WAIT_MS[0], FISH_WAIT_MS[1]), fish, bitten: false });
    p.conn.send({ t: "fish", state: "wait", x: at.x, y: at.y });
  }

  stop(p: Player, text?: string) {
    if (!this.lines.delete(p.id)) return;
    p.conn.send({ t: "fish", state: "none" });
    if (text) p.conn.send({ t: "notice", text });
  }

  reel(p: Player, now = Date.now()) {
    const l = this.lines.get(p.id); if (!l) return;
    if (!l.bitten) return this.stop(p, "Demasiado pronto: el pez se asustó.");
    if (now > l.biteAt + l.fish.window + FISH_LAG_MS) return this.stop(p, "¡Se escapó! Hay que ser más rápido.");
    this.lines.delete(p.id);
    const f = l.fish, key = fishItem(f.id), have = p.inv[key] ?? 0;
    p.conn.send({ t: "fish", state: "none" });
    if (have >= MAX_STACK || (!have && invCount(p.inv) >= BAG_SLOTS)) return p.conn.send({ t: "notice", text: `Has sacado: ${f.name}, pero tu mochila está llena y lo devuelves al mar.` });
    p.inv[key] = have + 1;
    const dex = fishDexKey(f.id), first = !p.inv[dex];
    p.inv[dex] = (p.inv[dex] ?? 0) + 1;
    this.g.addXp(p, FISH_XP * (f.price >= 90 ? 4 : 1));
    this.g.wallet(p);
    this.g.broadcastNear(p.x, p.y, { t: "fishcaught", id: p.id, fish: f.id, first });
    if (f.rarity === "legendaria") this.g.broadcast({ t: "notice", text: `🎣 ¡${p.name} ha pescado un ${f.name}! Solo los más pacientes lo consiguen.` });
    if (p.userId) this.g.save(p);
  }

  /** sell every fish in the bag at the Fish Market */
  sell(p: Player) {
    if (!this.market || Math.hypot(p.x - this.market.x, p.y - this.market.y) > FISH_MARKET_RANGE) return;
    let n = 0, total = 0;
    for (const f of FISH) {
      const k = fishItem(f.id), c = p.inv[k] ?? 0;
      if (c > 0) { n += c; total += c * f.price; delete p.inv[k]; }
    }
    if (!n) return p.conn.send({ t: "notice", text: "No llevas pescado. Pesca en la orilla o en el muelle." });
    p.money += total; this.g.wallet(p, total); this.g.save(p);
    p.conn.send({ t: "notice", text: `Vendiste ${n} ${n === 1 ? "pieza" : "piezas"} de pescado: +$${total}` });
  }

  /** for the snapshot: where this player's bobber is (and whether it's being pulled under) */
  bobOf(id: string): [number, number, number] | undefined {
    const l = this.lines.get(id); return l ? [l.bx, l.by, l.bitten ? 1 : 0] : undefined;
  }

  tick(now = Date.now()) {
    for (const [id, l] of this.lines) {
      const p = this.g.players.get(id);
      if (!p) { this.lines.delete(id); continue; }
      if (p.deadUntil || Math.hypot(p.x - l.x, p.y - l.y) > FISH_MOVE_TOL) { this.stop(p); continue; }
      if (!l.bitten && now >= l.biteAt) { l.bitten = true; l.biteAt = now; p.conn.send({ t: "fish", state: "bite", window: l.fish.window }); }
      else if (l.bitten && now > l.biteAt + l.fish.window + FISH_LAG_MS + 400) this.stop(p, "¡Se escapó! Pulsa en cuanto pique.");
    }
  }
}
