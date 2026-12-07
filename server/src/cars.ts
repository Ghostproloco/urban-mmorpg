// Drivable cars. One active car per owner (taken out of the garage), parked where it was left. The driver's own
// movement is validated by Game.onMove with the car's speed; this class keeps seats, run-over damage and car HP.
import { CHOP_RATE, CHOP_ZONE, NPC_CARS, NPC_CAR_MODELS, NPC_CAR_RESPAWN_MS, STEAL_STARS, advanceContract, CAR_HIT_RADIUS, CAR_HIT_SPEED, CAR_RANGE, VIEW_RADIUS, carModel, homeAreaAt, type CarSnap } from "@urban/shared";
import type { Game, Player } from "./game";

interface Car {
  owner: string; ownerName: string; model: string; x: number; y: number; dir: CarSnap["dir"]; hp: number; maxHp: number;
  driver: string | null; pax: string | null; lx: number; ly: number; hitAt: Map<string, number>; stolen?: boolean;
}

export class CarWorld {
  cars = new Map<string, Car>();            // by owner player id
  constructor(private g: Game) {}

  private npcSeq = 0;
  private npcQueue: number[] = [];
  /** parked cars along the streets that anybody can steal; a stolen one comes back after a while */
  spawnNpc() { for (let i = 0; i < NPC_CARS; i++) this.spawnOneNpc(); }
  private spawnOneNpc() {
    const m = this.g.map, T = m.tile, cityW = m.rooms?.length ? Math.min(...m.rooms.map((r) => r.x)) / T - 2 : m.width;
    for (let i = 0; i < 400; i++) {
      const tx = Math.floor(Math.random() * cityW), ty = Math.floor(Math.random() * (m.height - 1));
      if (!/^asphalt$/.test(m.palette[m.ground[ty * m.width + tx]] ?? "")) continue;
      const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
      if (this.g.world.playerBlocked(x, y) || this.g.inSafeZone(x, y) || homeAreaAt(m, x, y) >= 0) continue;
      if ([...this.cars.values()].some((c) => Math.hypot(c.x - x, c.y - y) < 120)) continue;
      const model = carModel(NPC_CAR_MODELS[Math.floor(Math.random() * NPC_CAR_MODELS.length)])!;
      const id = `npc${this.npcSeq++}`;
      this.cars.set(id, { owner: id, ownerName: "Parked", model: model.id, x, y, dir: Math.random() < 0.5 ? "east" : "west", hp: model.hp, maxHp: model.hp, driver: null, pax: null, lx: x, ly: y, hitAt: new Map() });
      return;
    }
  }
  /** hot-wire a parked car: it becomes the thief's active car (no garage slot), costs a star */
  private steal(p: Player, c: Car) {
    this.remove(p.id);
    this.cars.delete(c.owner); this.npcQueue.push(Date.now() + NPC_CAR_RESPAWN_MS);
    const m = carModel(c.model)!;
    this.cars.set(p.id, { owner: p.id, ownerName: p.name, model: m.id, x: c.x, y: c.y, dir: c.dir, hp: c.hp, maxHp: m.hp, driver: p.id, pax: null, lx: c.x, ly: c.y, hitAt: new Map(), stolen: true });
    p.carOf = p.id; p.x = c.x; p.y = c.y; p.lastMoveAt = Date.now();
    p.conn.send({ t: "teleport", x: c.x, y: c.y, dir: c.dir });
    this.g.addWanted(p, STEAL_STARS);
    this.seat(p);
    this.say(p, `You hot-wired the ${m.name}! Sell it at the ${CHOP_ZONE} before the police find you.`);
  }

  get(p: Player) { return p.carOf ? this.cars.get(p.carOf) ?? null : null; }
  role(p: Player): "driver" | "passenger" | null { const c = this.get(p); return !c ? null : c.driver === p.id ? "driver" : "passenger"; }
  speedOf(p: Player) { const c = this.get(p); return c && c.driver === p.id ? carModel(c.model)?.speed ?? 0 : 0; }
  owned(p: Player) { return Object.keys(p.inv).filter((k) => k.startsWith("car_") && p.inv[k] > 0).map((k) => k.slice(4)); }

  /** tell a player about its seat and garage */
  seat(p: Player) {
    const own = this.cars.get(p.id);
    p.conn.send({ t: "carseat", car: p.carOf, role: this.role(p), speed: this.speedOf(p), active: own?.model ?? null });
  }

  snapFor(p: Player): CarSnap[] {
    const home = homeAreaAt(this.g.map, p.x, p.y);
    if (home >= 0) return [];
    const out: CarSnap[] = [];
    for (const c of this.cars.values()) {
      if (Math.abs(c.x - p.x) > VIEW_RADIUS || Math.abs(c.y - p.y) > VIEW_RADIUS) continue;
      out.push({ id: c.owner, owner: c.owner, name: c.ownerName, model: c.model, x: Math.round(c.x), y: Math.round(c.y), dir: c.dir, hp: c.hp, maxHp: c.maxHp,
        driver: c.driver ?? undefined, pax: c.pax ?? undefined });
    }
    return out;
  }

  private free(x: number, y: number, ignoreSafe = true) {
    for (let r = 40; r < 200; r += 16) for (let k = 0; k < 16; k++) {
      const px = x + Math.cos(k / 16 * Math.PI * 2) * r, py = y + Math.sin(k / 16 * Math.PI * 2) * r;
      if (!this.g.world.playerBlocked(px, py) && (ignoreSafe || !this.g.inSafeZone(px, py)) && homeAreaAt(this.g.map, px, py) < 0 && !this.g.map.rooms?.some((rm) => px >= rm.x && px < rm.x + rm.w && py >= rm.y && py < rm.y + rm.h)) return { x: px, y: py };
    }
    return null;
  }

  private say(p: Player, text: string) { p.conn.send({ t: "notice", text }); }

  /** put the occupants on the street next to the car */
  private eject(c: Car) {
    for (const id of [c.driver, c.pax]) {
      const o = id ? this.g.players.get(id) : undefined; if (!o) continue;
      const f = this.free(c.x, c.y) ?? { x: c.x, y: c.y };
      o.x = f.x; o.y = f.y; o.lastMoveAt = Date.now(); o.carOf = null;
      o.conn.send({ t: "teleport", x: f.x, y: f.y, dir: o.dir });
      this.seat(o);
    }
    c.driver = c.pax = null;
  }

  remove(owner: string) { const c = this.cars.get(owner); if (!c) return; this.eject(c); this.cars.delete(owner); const o = this.g.players.get(owner); if (o) this.seat(o); }
  /** a player left the server, died or must leave the car */
  leaveCar(p: Player) {
    const c = this.get(p); if (!c) return;
    if (c.driver === p.id) { c.driver = null; if (c.pax) { const q = this.g.players.get(c.pax); if (q) { const f = this.free(c.x, c.y) ?? c; q.x = f.x; q.y = f.y; q.lastMoveAt = Date.now(); q.carOf = null; q.conn.send({ t: "teleport", x: f.x, y: f.y, dir: q.dir }); this.seat(q); } c.pax = null; } }
    else if (c.pax === p.id) c.pax = null;
    p.carOf = null;
  }
  onLeave(p: Player) { this.leaveCar(p); this.cars.delete(p.id); }

  handle(p: Player, op: string, id?: string) {
    if (p.deadUntil) return;
    if (op === "exit") {
      const c = this.get(p); if (!c) return;
      const f = this.free(c.x, c.y);
      this.leaveCar(p);
      if (f) { p.x = f.x; p.y = f.y; p.lastMoveAt = Date.now(); p.conn.send({ t: "teleport", x: f.x, y: f.y, dir: p.dir }); }
      this.seat(p); return;
    }
    if (op === "enter") {
      if (p.carOf) return;
      if (homeAreaAt(this.g.map, p.x, p.y) >= 0) return;
      let best: Car | null = null, bd = CAR_RANGE;
      for (const c of this.cars.values()) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { best = c; bd = d; } }
      if (!best) return this.say(p, "No car close enough.");
      if (best.owner.startsWith("npc")) return this.steal(p, best);
      if (best.owner === p.id && !best.driver) best.driver = p.id;
      else if (!best.pax && best.driver) best.pax = p.id;
      else if (!best.driver) return this.say(p, "Only the owner can drive this car.");
      else return this.say(p, "The car is full.");
      p.carOf = best.owner; p.x = best.x; p.y = best.y; p.lastMoveAt = Date.now();
      best.lx = best.x; best.ly = best.y;
      p.conn.send({ t: "teleport", x: best.x, y: best.y, dir: best.dir });
      this.seat(p); return;
    }
    if (op === "park") {
      const sc = this.cars.get(p.id);
      if (sc?.stolen) {
        const z = this.g.map.zones.find((q) => q.name === CHOP_ZONE);
        const inChop = !!z && p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h;
        const price = Math.round((carModel(sc.model)?.price ?? 0) * CHOP_RATE * (sc.hp / sc.maxHp));
        this.remove(p.id);
        if (!inChop) return this.say(p, "You ditched the stolen car.");
        p.money += price; this.g.wallet(p, price); this.g.addXp(p, 25); this.g.save(p);
        return this.say(p, `The ${CHOP_ZONE} paid you $${price} for the stolen car.`);
      }
      if (!this.cars.has(p.id)) return; this.remove(p.id); return this.say(p, "Car parked in your garage."); }
    if (op === "take") {
      const m = carModel(id ?? ""); if (!m || !p.inv[`car_${m.id}`]) return this.say(p, "You don't own that car.");
      if (p.carOf) return this.say(p, "Get out of the car first.");
      if (homeAreaAt(this.g.map, p.x, p.y) >= 0 || this.g.map.rooms?.some((rm) => p.x >= rm.x && p.x < rm.x + rm.w && p.y >= rm.y && p.y < rm.y + rm.h)) return this.say(p, "You can only take your car out on the street.");
      this.remove(p.id);
      const f = this.free(p.x, p.y + 20, false) ?? this.free(p.x, p.y); if (!f) return this.say(p, "No room for a car here.");
      this.cars.set(p.id, { owner: p.id, ownerName: p.name, model: m.id, x: f.x, y: f.y, dir: "east", hp: m.hp, maxHp: m.hp, driver: null, pax: null, lx: f.x, ly: f.y, hitAt: new Map() });
      this.seat(p); return this.say(p, `${m.name} is out. Walk up to it and press the hand button to get in.`);
    }
    if (op === "buy") {
      const m = carModel(id ?? ""); if (!m) return;
      if (!this.g.map.shops?.some((s) => s.kind === "cars" && Math.hypot(s.x - p.x, s.y - p.y) <= 160)) return;
      if (p.inv[`car_${m.id}`]) return this.say(p, "You already own that car.");
      if (p.money < m.price) return this.say(p, `${m.name} costs $${m.price.toLocaleString("en-US")}.`);
      p.money -= m.price; p.inv[`car_${m.id}`] = 1;
      this.g.wallet(p); this.g.save(p);
      this.say(p, `You bought the ${m.name}! Open the phone > Garage to take it out.`);
    }
  }

  /** the driver moved: the car follows */
  follow(p: Player) {
    const c = this.get(p); if (!c || c.driver !== p.id) return;
    c.x = p.x; c.y = p.y; c.dir = p.dir;
  }

  tick(dt: number) {
    const now = Date.now();
    if (this.npcQueue.length && now >= this.npcQueue[0]) { this.npcQueue.shift(); this.spawnOneNpc(); }
    for (const c of this.cars.values()) {
      const drv = c.driver ? this.g.players.get(c.driver) : undefined;
      if (c.pax) { const q = this.g.players.get(c.pax); if (q) { q.x = c.x; q.y = c.y; q.lastMoveAt = now; } }
      const moved = Math.hypot(c.x - c.lx, c.y - c.ly), v = moved / dt; c.lx = c.x; c.ly = c.y;
      if (drv?.userId && moved < 80) { drv.driveAcc += moved; while (drv.driveAcc >= 1500) { drv.driveAcc -= 1500; advanceContract(drv.inv, "driver"); this.g.addXp(drv, 5); } }
      if (!drv || v < CAR_HIT_SPEED) continue;
      const dmg = Math.round(4 + v / 24);
      let crashed = 0;
      for (const o of this.g.players.values()) {
        if (o === drv || o.id === c.pax || o.carOf || o.deadUntil || o.god || this.g.inSafeZone(o.x, o.y)) continue;
        if (Math.hypot(o.x - c.x, o.y - c.y) > CAR_HIT_RADIUS) continue;
        if ((c.hitAt.get(o.id) ?? 0) > now) continue;
        c.hitAt.set(o.id, now + 700);
        o.hp = Math.max(0, o.hp - dmg); crashed++; this.g.addWanted(drv);
        this.g.broadcastNear(o.x, o.y, { t: "hit", target: o.id, from: drv.id, dmg, hp: o.hp });
        if (o.hp <= 0) { drv.kills++; this.g.addXp(drv, 40); this.g.kill(o); }
      }
      for (const m of this.g.mobs.mobs.values()) {
        if (m.deadUntil || Math.hypot(m.x - c.x, m.y - c.y) > CAR_HIT_RADIUS) continue;
        if ((c.hitAt.get(`m${m.id}`) ?? 0) > now) continue;
        c.hitAt.set(`m${m.id}`, now + 700); crashed++;
        this.g.mobs.damage(drv, m, dmg);
      }
      if (crashed) {
        c.hp = Math.max(0, c.hp - 4 * crashed);
        if (c.hp <= 0) {
          this.eject(c); this.cars.delete(c.owner);
          const o = this.g.players.get(c.owner);
          if (o) { this.seat(o); this.say(o, "Your car was wrecked! It is back in your garage."); }
        }
      }
    }
  }
}
