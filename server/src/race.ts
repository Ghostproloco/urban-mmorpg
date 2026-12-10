// Street race: now and then (or with /race) a race opens at the start line for a minute. Drivers who roll into the
// start ring pay the entry fee and race through the checkpoints; the first one back wins the pool. The server checks
// every checkpoint (position + driving a car), so times cannot be faked.
// The "wheels" race is the same thing on a skateboard or a bike: a short loop from the Skatepark, a smaller entry,
// and a time to beat (alone it is a time trial).
import { RACE_ENTRY, RACE_LIMIT_MS, RACE_OPEN_MS, RACE_RADIUS, RIDE_SHOP_ID, WHEEL_RACE_BONUS, WHEEL_RACE_ENTRY, inRoom, turfPoint, type RaceMsg } from "@urban/shared";
import type { Game, Player } from "./game";

const ROUTE = ["Eastside", "Harbor Front", "Nightlife", "Skatepark"];

interface Racer { id: string; next: number; done: number }

export class RaceWorld {
  state: "idle" | "open" | "run" = "idle";
  until = 0;
  start: { x: number; y: number } | null = null;
  checkpoints: { x: number; y: number }[] = [];
  racers = new Map<string, Racer>();
  private pool = 0;
  private nextAuto = Date.now() + 5 * 60_000;
  private lastSent = "";
  private runStart = 0;
  best: { name: string; ms: number } | undefined;
  constructor(private g: Game, readonly kind: "car" | "wheels" = "car") {
    if (kind === "wheels") this.nextAuto = Date.now() + 9 * 60_000;
  }
  private get entry() { return this.kind === "car" ? RACE_ENTRY : WHEEL_RACE_ENTRY; }
  /** may this player race right now (in their own car / on their board or bike)? */
  private eligible(p: Player) {
    if (this.kind === "car") return this.g.cars.role(p) === "driver";
    return !!p.ride && !this.g.cars.role(p) && !this.g.world.isWater(p.x, p.y) && !inRoom(this.g.map, p.x, p.y);
  }
  private say(es: string, en: string) { this.g.broadcast({ t: "notice", text: this.kind === "car" ? en : es }); }

  private setup() {
    if (this.start) return true;
    if (this.kind === "wheels") return this.setupWheels();
    const sp = this.g.map.spawns[0]; if (!sp) return false;
    this.start = { x: sp.x, y: sp.y };
    this.checkpoints = [];
    for (const z of ROUTE) { const p = turfPoint(this.g.map, this.g.world, z); if (p) this.checkpoints.push(p); }
    this.checkpoints.push(this.start);
    return this.checkpoints.length > 2;
  }
  /** start in front of the Skatepark stall; three district checkpoints around it, taken in a loop */
  private setupWheels() {
    const shop = this.g.map.shops?.find((q) => q.id === RIDE_SHOP_ID), w = this.g.world;
    const sk = turfPoint(this.g.map, w, "Skatepark") ?? (shop ? { x: shop.x, y: shop.y + 40 } : null);
    if (!sk) return false;
    this.start = sk;
    const SKIP = /Combat|Jail|Admin|Base/;
    const cands = this.g.map.zones.filter((z) => !SKIP.test(z.name) && z.name !== "Skatepark")
      .map((z) => turfPoint(this.g.map, w, z.name)).filter((q): q is { x: number; y: number } => !!q)
      .map((q) => ({ ...q, d: Math.hypot(q.x - sk.x, q.y - sk.y), a: Math.atan2(q.y - sk.y, q.x - sk.x) }))
      .filter((q) => q.d > 600 && q.d < 2600).sort((a, b) => a.a - b.a);
    if (cands.length < 2) return false;
    const n = Math.min(3, cands.length);
    this.checkpoints = Array.from({ length: n }, (_, i) => cands[Math.floor(i * cands.length / n)]).map(({ x, y }) => ({ x, y }));
    this.checkpoints.push(this.start);
    return true;
  }

  /** open a race now (admin or the timer); false if one is already going */
  open() {
    if (this.state !== "idle" || !this.setup()) return false;
    this.state = "open"; this.until = Date.now() + RACE_OPEN_MS; this.racers.clear(); this.pool = 0;
    this.say(`¡CARRERA SOBRE RUEDAS en el Skatepark! Entra en el círculo de salida en bici o monopatín durante 1 minuto. Inscripción $${this.entry}.${this.best ? ` Récord: ${(this.best.ms / 1000).toFixed(1)} s (${this.best.name}).` : ""}`,
      `🏁 STREET RACE opens at the city spawn! Drive your car into the start ring within 1 minute. Entry $${RACE_ENTRY}.`);
    return true;
  }

  private join(p: Player) {
    if (this.racers.has(p.id) || p.money < this.entry) return;
    p.money -= this.entry; this.pool += this.entry; this.g.wallet(p, -this.entry);
    this.racers.set(p.id, { id: p.id, next: 0, done: 0 });
    p.conn.send({ t: "notice", text: this.kind === "car" ? `You are in the race! Checkpoints: ${this.checkpoints.length}. Entry paid: $${RACE_ENTRY}.`
      : `¡Estás en la carrera! ${this.checkpoints.length} controles. Inscripción pagada: $${this.entry}.` });
  }
  private finish(winner: Player | null) {
    const n = this.racers.size;
    if (winner && n) {
      const prize = this.pool + (n > 1 ? (this.kind === "car" ? 300 : WHEEL_RACE_BONUS) : this.kind === "car" ? 0 : 100);
      winner.money += prize; this.g.wallet(winner, prize); this.g.save(winner); this.g.addXp(winner, this.kind === "car" ? 120 : 60);
      const ms = Date.now() - this.runStart, rec = this.kind === "wheels" && (!this.best || ms < this.best.ms);
      if (rec) this.best = { name: winner.name, ms };
      if (n > 1 || this.kind === "wheels") this.g.weekly.add(winner, "races");
      if (this.kind === "wheels") winner.inv.wheel_wins = (winner.inv.wheel_wins ?? 0) + 1;
      this.say(`${winner.name} gana la carrera sobre ruedas en ${(ms / 1000).toFixed(1)} s y se lleva $${prize}.${rec ? " ¡NUEVO RÉCORD!" : ""}`,
        `🏆 ${winner.name} won the street race and $${prize}!`);
    } else this.say("La carrera sobre ruedas ha terminado sin ganador.", "The street race ended with no winner.");
    for (const id of this.racers.keys()) { const q = this.g.players.get(id); q?.conn.send(this.message(q, 0)); }
    this.state = "idle"; this.racers.clear(); this.nextAuto = Date.now() + (8 + Math.random() * 6) * 60_000;
  }

  message(p: Player, next: number): RaceMsg {
    return { t: "race", kind: this.kind, best: this.best, state: this.racers.has(p.id) && this.state === "run" ? "racing" : this.state === "open" ? "open" : "idle",
      start: this.start, checkpoints: this.checkpoints, next, until: this.until, racers: this.racers.size };
  }

  /** every 500 ms */
  tick() {
    const now = Date.now();
    if (this.state === "idle") { if (this.g.players.size && now >= this.nextAuto) this.open(); }
    else if (this.state === "open") {
      for (const p of this.g.players.values()) {
        if (p.deadUntil || !this.eligible(p) || !this.start) continue;
        if (Math.hypot(p.x - this.start.x, p.y - this.start.y) <= RACE_RADIUS) this.join(p);
      }
      if (now >= this.until) {
        if (this.racers.size) {
          this.state = "run"; this.until = now + RACE_LIMIT_MS; this.runStart = now;
          this.say(`¡YA! ${this.racers.size} corredor(es). Pasa por todos los controles y vuelve a la salida.`, `🏁 GO! ${this.racers.size} racer(s). Hit every checkpoint and come back to the start.`);
        } else { this.state = "idle"; this.nextAuto = now + 8 * 60_000; }
      }
    } else if (this.state === "run") {
      let winner: Player | null = null;
      for (const r of this.racers.values()) {
        const p = this.g.players.get(r.id);
        if (!p) { this.racers.delete(r.id); continue; }
        const c = this.checkpoints[r.next];
        if (c && !p.deadUntil && this.eligible(p) && Math.hypot(p.x - c.x, p.y - c.y) <= RACE_RADIUS) {
          r.next++; r.done++;
          p.conn.send({ t: "notice", text: r.next >= this.checkpoints.length ? (this.kind === "car" ? "Finish!" : "¡Meta!") : `${this.kind === "car" ? "Checkpoint" : "Control"} ${r.next}/${this.checkpoints.length}` });
          if (r.next >= this.checkpoints.length) { winner = p; break; }
        }
      }
      if (winner) this.finish(winner);
      else if (!this.racers.size || now >= this.until) this.finish(null);
    }
    // everybody sees the open race (the start ring); racers also get their own next checkpoint
    const key = `${this.state}|${this.until}|${this.racers.size}|` + [...this.racers.values()].map((r) => r.id + r.next).join(",");
    if (key !== this.lastSent) {
      this.lastSent = key;
      for (const p of this.g.players.values()) p.conn.send(this.message(p, this.racers.get(p.id)?.next ?? 0));
    }
  }
}
