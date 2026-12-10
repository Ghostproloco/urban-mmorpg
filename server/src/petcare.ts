// Pet care (server side): feeding, tricks and the coins a happy pet finds on walks. Money only ever comes from here.
import { PET_BY_ID, PET_COIN, PET_TRICKS, petHappy, type PetTrick } from "@urban/shared";
import type { Game, Player } from "./game";

export class PetCare {
  /** player id → when their pet may find the next coin */
  private coinAt = new Map<string, number>();
  private trickAt = new Map<string, number>();
  constructor(private g: Game) {}

  feed(p: Player, now = Date.now()) {
    const pet = p.pet && PET_BY_ID[p.pet];
    if (!pet) return p.conn.send({ t: "notice", text: "Saca antes a tu mascota (úsala desde la mochila)." });
    if (p.deadUntil) return;
    const was = petHappy(p.inv, now);
    if (--p.inv.petfood <= 0) delete p.inv.petfood;
    p.inv.pet_fed = Math.floor(now / 60_000);
    if (!was) this.coinAt.set(p.id, now + PET_COIN.everyMin);
    this.g.wallet(p); this.g.save(p);
    this.g.broadcastNear(p.x, p.y, { t: "pettrick", id: p.id, trick: "eat" });
    p.conn.send({ t: "notice", text: `${pet.name} se lo come encantado. Estará contento 12 horas y buscará monedas cuando paseéis.` });
  }

  trick(p: Player, trick: unknown, now = Date.now()) {
    if (!p.pet || p.deadUntil || !PET_TRICKS.includes(trick as PetTrick) || now < (this.trickAt.get(p.id) ?? 0)) return;
    this.trickAt.set(p.id, now + 1500);
    this.g.broadcastNear(p.x, p.y, { t: "pettrick", id: p.id, trick: trick as string });
  }

  /** every second: a happy pet that is out walking with you (moved in the last 10 s) finds a coin every 2-3 min */
  tick(now = Date.now()) {
    for (const p of this.g.players.values()) {
      if (!p.pet || p.deadUntil || !petHappy(p.inv, now) || now - p.lastMoveAt > 10_000) continue;
      const at = this.coinAt.get(p.id);
      if (at === undefined) { this.coinAt.set(p.id, now + this.gap()); continue; }
      if (now < at) continue;
      this.coinAt.set(p.id, now + this.gap());
      const amount = PET_COIN.min + Math.floor(Math.random() * (PET_COIN.max - PET_COIN.min + 1));
      p.money += amount; this.g.wallet(p, amount); this.g.save(p);
      this.g.broadcastNear(p.x, p.y, { t: "pettrick", id: p.id, trick: "coin", amount });
    }
    for (const id of this.coinAt.keys()) if (!this.g.players.has(id)) this.coinAt.delete(id);
  }
  private gap() { return PET_COIN.everyMin + Math.random() * (PET_COIN.everyMax - PET_COIN.everyMin); }
}
