// Street race: now and then (or with /race) a race opens at the start line for a minute. Drivers who roll into the
// start ring pay the entry fee and race through the checkpoints; the first one back wins the pool. The server checks
// every checkpoint (position + driving a car), so times cannot be faked.
import { RACE_ENTRY, RACE_LIMIT_MS, RACE_OPEN_MS, RACE_RADIUS, turfPoint, type RaceMsg } from "@urban/shared";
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
  constructor(private g: Game) {}

  private setup() {
    if (this.start) return true;
    const sp = this.g.map.spawns[0]; if (!sp) return false;
    this.start = { x: sp.x, y: sp.y };
    this.checkpoints = [];
    for (const z of ROUTE) { const p = turfPoint(this.g.map, this.g.world, z); if (p) this.checkpoints.push(p); }
    this.checkpoints.push(this.start);
    return this.checkpoints.length > 2;
  }

  /** open a race now (admin or the timer); false if one is already going */
  open() {
    if (this.state !== "idle" || !this.setup()) return false;
    this.state = "open"; this.until = Date.now() + RACE_OPEN_MS; this.racers.clear(); this.pool = 0;
    this.g.broadcast({ t: "notice", text: `🏁 STREET RACE opens at the city spawn! Drive your car into the start ring within 1 minute. Entry $${RACE_ENTRY}.` });
    return true;
  }

  private join(p: Player) {
    if (this.racers.has(p.id) || p.money < RACE_ENTRY) return;
    p.money -= RACE_ENTRY; this.pool += RACE_ENTRY; this.g.wallet(p, -RACE_ENTRY);
    this.racers.set(p.id, { id: p.id, next: 0, done: 0 });
    p.conn.send({ t: "notice", text: `You are in the race! Checkpoints: ${this.checkpoints.length}. Entry paid: $${RACE_ENTRY}.` });
  }
  private finish(winner: Player | null) {
    const n = this.racers.size;
    if (winner && n) {
      const prize = this.pool + (n > 1 ? 300 : 0);
      winner.money += prize; this.g.wallet(winner, prize); this.g.save(winner); this.g.addXp(winner, 120);
      this.g.broadcast({ t: "notice", text: `🏆 ${winner.name} won the street race and $${prize}!` });
    } else this.g.broadcast({ t: "notice", text: "The street race ended with no winner." });
    for (const id of this.racers.keys()) { const q = this.g.players.get(id); q?.conn.send(this.message(q, 0)); }
    this.state = "idle"; this.racers.clear(); this.nextAuto = Date.now() + (8 + Math.random() * 6) * 60_000;
  }

  message(p: Player, next: number): RaceMsg {
    return { t: "race", state: this.racers.has(p.id) && this.state === "run" ? "racing" : this.state === "open" ? "open" : "idle",
      start: this.start, checkpoints: this.checkpoints, next, until: this.until, racers: this.racers.size };
  }

  /** every 500 ms */
  tick() {
    const now = Date.now();
    if (this.state === "idle") { if (this.g.players.size && now >= this.nextAuto) this.open(); }
    else if (this.state === "open") {
      for (const p of this.g.players.values()) {
        if (p.deadUntil || this.g.cars.role(p) !== "driver" || !this.start) continue;
        if (Math.hypot(p.x - this.start.x, p.y - this.start.y) <= RACE_RADIUS) this.join(p);
      }
      if (now >= this.until) {
        if (this.racers.size) {
          this.state = "run"; this.until = now + RACE_LIMIT_MS;
          this.g.broadcast({ t: "notice", text: `🏁 GO! ${this.racers.size} racer(s). Hit every checkpoint and come back to the start.` });
        } else { this.state = "idle"; this.nextAuto = now + 8 * 60_000; }
      }
    } else if (this.state === "run") {
      let winner: Player | null = null;
      for (const r of this.racers.values()) {
        const p = this.g.players.get(r.id);
        if (!p) { this.racers.delete(r.id); continue; }
        const c = this.checkpoints[r.next];
        if (c && !p.deadUntil && this.g.cars.role(p) === "driver" && Math.hypot(p.x - c.x, p.y - c.y) <= RACE_RADIUS) {
          r.next++; r.done++;
          p.conn.send({ t: "notice", text: r.next >= this.checkpoints.length ? "Finish!" : `Checkpoint ${r.next}/${this.checkpoints.length}` });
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
