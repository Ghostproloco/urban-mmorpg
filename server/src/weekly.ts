// Weekly records (accounts only, so prizes can be paid later): counts per category, rolled over every Monday 00:00 UTC.
// The top three of each category get WEEKLY_PRIZES; somebody offline collects it the next time they come in.
import { WEEKLY_CATS, WEEKLY_PRIZES, WEEKLY_SHOW, weekEnd, weekId, type WeeklyBoard, type WeeklyCat, type WeeklyEntry } from "@urban/shared";
import type { Game, Player } from "./game";

type Scores = Record<WeeklyCat, Record<string, WeeklyEntry>>;
interface Saved { week: number; scores: Scores; last: WeeklyBoard["last"]; owed: Record<string, number> }
const empty = (): Scores => ({ fish: {}, chests: {}, rescues: {}, races: {} });

export class Weekly {
  week = weekId(Date.now());
  private scores: Scores = empty();
  private last: WeeklyBoard["last"] = null;
  private owed: Record<string, number> = {};
  private dirty = false;
  private pushAt = 0;
  constructor(private g: Game) {}

  async init() {
    const s = (await this.g.store.loadKv("weekly")) as Saved | null;
    if (s) { this.week = s.week; this.scores = { ...empty(), ...s.scores }; this.last = s.last ?? null; this.owed = s.owed ?? {}; }
    this.tick();
  }
  private save() { void this.g.store.saveKv("weekly", { week: this.week, scores: this.scores, last: this.last, owed: this.owed } satisfies Saved).catch((e) => console.error("save weekly", e)); }

  private top(cat: WeeklyCat, n = WEEKLY_SHOW): WeeklyEntry[] {
    return Object.values(this.scores[cat]).sort((a, b) => b.n - a.n).slice(0, n).map((e) => ({ ...e }));
  }
  message(): { t: "weekly" } & WeeklyBoard {
    const boards = Object.fromEntries(WEEKLY_CATS.map((c) => [c.id, this.top(c.id)])) as WeeklyBoard["boards"];
    return { t: "weekly", week: this.week, ends: weekEnd(this.week), boards, last: this.last };
  }

  /** count one more fish / chest / rescue / race win for this player */
  add(p: Player, cat: WeeklyCat, n = 1) {
    if (!p.userId) return;
    const e = this.scores[cat][p.userId] ??= { name: p.name, n: 0 };
    e.name = p.name; e.n += n; this.dirty = true;
  }

  /** pay prizes you won while away */
  collect(p: Player) {
    if (!p.userId) return;
    const c = this.owed[p.userId] ?? 0; if (c <= 0) return;
    delete this.owed[p.userId]; p.money += c; this.g.wallet(p, c); this.g.save(p); this.save();
    p.conn.send({ t: "notice", text: `Premio de los récords semanales: +$${c.toLocaleString("en-US")}` });
  }

  /** called every second: new week → prizes; otherwise save and send the board now and then when it changed */
  tick(now = Date.now()) {
    const w = weekId(now);
    if (w !== this.week) return this.rollover(w);
    if (this.dirty && now >= this.pushAt) {
      this.dirty = false; this.pushAt = now + 5000; this.save(); this.g.broadcast(this.message());
    }
  }

  private rollover(w: number) {
    const last = {} as NonNullable<WeeklyBoard["last"]>, lines: string[] = [];
    for (const c of WEEKLY_CATS) {
      const ranked = Object.entries(this.scores[c.id]).sort((a, b) => b[1].n - a[1].n).slice(0, WEEKLY_PRIZES.length);
      last[c.id] = ranked.map(([, e]) => ({ ...e }));
      ranked.forEach(([uid], i) => { this.owed[uid] = (this.owed[uid] ?? 0) + WEEKLY_PRIZES[i]; });
      if (ranked.length) lines.push(`${c.name}: ${ranked[0][1].name}`);
    }
    this.week = w; this.scores = empty(); this.last = last; this.dirty = false; this.save();
    if (lines.length) this.g.broadcast({ t: "notice", text: `🏆 Récords de la semana. ${lines.join(" · ")}. ¡Los premios ya están en vuestra cartera!` });
    for (const p of this.g.players.values()) this.collect(p);
    this.g.broadcast(this.message());
  }
}
