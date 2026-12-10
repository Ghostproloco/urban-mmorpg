// Player market: registered players put a weapon or a car on sale; the item is held by the market until it is sold or
// taken back. Buyers pay the price, the seller gets it minus a 5 % fee as credit (collected when online or later).
// Everything runs on the server: nobody can sell what they do not own or buy without the money.
import { BAG_SLOTS, ITEMS, MARKET_FEE, MARKET_MAX_LISTINGS, MARKET_MAX_PRICE, MAX_STACK, WEAPONS, carModel, invCount, marketSellable, type MarketListing } from "@urban/shared";
import type { Game, Player } from "./game";

interface Saved { seq: number; listings: (MarketListing & { sellerId: string })[]; credit: Record<string, number> }

export class MarketWorld {
  private seq = 1;
  private listings: Saved["listings"] = [];
  private credit: Record<string, number> = {};
  constructor(private g: Game) {}

  async init() {
    const s = (await this.g.store.loadKv("market")) as Saved | null;
    if (s) { this.seq = s.seq ?? 1; this.listings = s.listings ?? []; this.credit = s.credit ?? {}; }
  }
  private save() { void this.g.store.saveKv("market", { seq: this.seq, listings: this.listings, credit: this.credit } satisfies Saved).catch((e) => console.error("save market", e)); }
  private say(p: Player, text: string) { p.conn.send({ t: "notice", text }); }

  /** what the player sees */
  view(p: Player) {
    return { t: "market" as const, listings: this.listings.map(({ sellerId, ...l }) => ({ ...l, mine: sellerId === p.userId })), credit: p.userId ? this.credit[p.userId] ?? 0 : 0 };
  }
  push(p: Player) { p.conn.send(this.view(p)); }

  /** pay out credit the moment the seller is online */
  collect(p: Player) {
    if (!p.userId) return;
    const c = this.credit[p.userId] ?? 0; if (c <= 0) return;
    delete this.credit[p.userId]; p.money += c; this.g.wallet(p, c); this.g.save(p); this.save();
    this.say(p, `Market sales: +$${c.toLocaleString("en-US")}`);
  }

  handle(p: Player, op: string, item?: string, price?: number, id?: number, qty?: number) {
    if (!p.userId) return this.say(p, "Register an account to use the market.");
    if (p.deadUntil || p.carOf) return;
    if (op === "refresh") { this.collect(p); return this.push(p); }
    if (op === "collect") { this.collect(p); return this.push(p); }
    if (op === "list") {
      const [kind, key] = String(item ?? "").split(":");
      const cost = Math.floor(Number(price));
      if (!Number.isFinite(cost) || cost < 10 || cost > MARKET_MAX_PRICE) return this.say(p, `Price must be between $10 and $${MARKET_MAX_PRICE.toLocaleString("en-US")}.`);
      if (this.listings.filter((l) => l.sellerId === p.userId).length >= MARKET_MAX_LISTINGS) return this.say(p, `You can have ${MARKET_MAX_LISTINGS} offers at a time.`);
      if (kind === "w") {
        const w = WEAPONS[key];
        if (!w || key === "fists" || key === "knife" || !p.weapons.includes(key)) return this.say(p, "You can't sell that weapon.");
        p.weapons = p.weapons.filter((x) => x !== key); delete p.ammo[key];
        if (p.equipped === key) { p.equipped = "fists"; p.reloadUntil = 0; }
        this.listings.push({ id: this.seq++, sellerId: p.userId, seller: p.name, kind: "weapon", key, name: w.name, price: cost, mine: false });
        this.g.arsenal(p);
      } else if (kind === "c") {
        const m = carModel(key);
        if (!m || !p.inv[`car_${m.id}`]) return this.say(p, "You don't own that car.");
        if (this.g.cars.cars.has(p.id)) return this.say(p, "Park your car in the garage first.");
        delete p.inv[`car_${m.id}`];
        this.listings.push({ id: this.seq++, sellerId: p.userId, seller: p.name, kind: "car", key: m.id, name: m.name, price: cost, mine: false });
      } else if (kind === "i") {
        const n = Math.floor(Number(qty ?? 1)), have = p.inv[key] ?? 0;
        if (!marketSellable(key)) return this.say(p, "Eso no se puede vender en el mercado.");
        if (!Number.isFinite(n) || n < 1 || n > have) return this.say(p, "No tienes tantos.");
        if (have - n > 0) p.inv[key] = have - n; else delete p.inv[key];
        this.listings.push({ id: this.seq++, sellerId: p.userId, seller: p.name, kind: "item", key, name: ITEMS[key].name, price: cost, mine: false, qty: n });
      } else return;
      this.g.wallet(p); this.g.save(p); this.save();
      this.say(p, "Your offer is on the market."); return this.broadcastRefresh();
    }
    const l = this.listings.find((x) => x.id === Number(id));
    if (!l) { this.say(p, "That offer is gone."); return this.push(p); }
    if (op === "cancel") {
      if (l.sellerId !== p.userId) return;
      if (!this.fits(p, l)) return this.say(p, "Haz sitio en la mochila primero.");
      this.listings = this.listings.filter((x) => x !== l); this.give(p, l); this.save();
      this.say(p, `${l.name} is back with you.`); return this.broadcastRefresh();
    }
    if (op === "buy") {
      if (l.sellerId === p.userId) return this.say(p, "That's your own offer.");
      if (p.money < l.price) return this.say(p, `You need $${l.price.toLocaleString("en-US")}.`);
      if (l.kind === "item" ? !this.fits(p, l) : l.kind === "weapon" ? p.weapons.includes(l.key) : !!p.inv[`car_${l.key}`])
        return this.say(p, l.kind === "item" ? "No te cabe en la mochila." : "You already own one of those.");
      p.money -= l.price; this.listings = this.listings.filter((x) => x !== l); this.give(p, l);
      const net = Math.floor(l.price * (1 - MARKET_FEE));
      this.credit[l.sellerId] = (this.credit[l.sellerId] ?? 0) + net; this.save();
      const seller = [...this.g.players.values()].find((q) => q.userId === l.sellerId);
      if (seller) this.collect(seller);
      this.say(p, `You bought ${l.name} for $${l.price.toLocaleString("en-US")}.`); return this.broadcastRefresh();
    }
  }
  /** room in the bag for a listed stack */
  private fits(p: Player, l: MarketListing) {
    if (l.kind !== "item") return true;
    const have = p.inv[l.key] ?? 0;
    return have + (l.qty ?? 1) <= MAX_STACK && (have > 0 || invCount(p.inv) < BAG_SLOTS);
  }
  private give(p: Player, l: MarketListing) {
    if (l.kind === "weapon") { p.weapons.push(l.key); this.g.arsenal(p); }
    else if (l.kind === "item") p.inv[l.key] = (p.inv[l.key] ?? 0) + (l.qty ?? 1);
    else p.inv[`car_${l.key}`] = 1;
    this.g.wallet(p); this.g.save(p);
  }
  private broadcastRefresh() { for (const q of this.g.players.values()) if (q.userId) this.push(q); }
}
