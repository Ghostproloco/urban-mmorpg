import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DAY_LENGTH_MS, WALKERS, homeAreaAt, walkerShare, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const at = (t: number) => Math.floor(1e6) * DAY_LENGTH_MS + t * DAY_LENGTH_MS;   // server time at day-fraction t
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-walkers-${Math.random()}.json`));
  game.looks = { head: ["default", "braids"], body: ["default", "red_jacket", "police"] };
  return game;
};
const count = (g: Game, role: string) => [...g.walkers.list.values()].filter((w) => w.role === role).length;
const fill = (g: Game, now: number) => { for (let i = 0; i < 40; i++) g.walkers.census(now); };

describe("neighbours (walkers) by the hour", () => {
  it("has places to walk: sidewalks, beach sand, Nightlife and benches", () => {
    const g = make();
    expect(g.walkers.spots.street.all.length).toBeGreaterThan(500);
    expect(g.walkers.spots.beach.all.length).toBeGreaterThan(100);
    expect(g.walkers.spots.night.all.length).toBeGreaterThan(20);
  });

  it("busy streets and beach at noon, Nightlife party at midnight", () => {
    const g = make();
    fill(g, at(0.5));
    expect(count(g, "street")).toBe(Math.round(WALKERS.street * walkerShare("street", 0.5)));
    expect(count(g, "beach")).toBeGreaterThan(8);
    expect(count(g, "night")).toBe(0);
    for (let i = 0; i < 80; i++) g.walkers.census(at(0));      // nobody watching: they go home/come out freely
    expect(count(g, "street")).toBe(Math.round(WALKERS.street * walkerShare("street", 0)));
    expect(count(g, "street")).toBeLessThan(WALKERS.street / 2);
    expect(count(g, "beach")).toBe(0);
    expect(count(g, "night")).toBe(WALKERS.night);
    for (const w of g.walkers.list.values()) expect(w.body).not.toBe("police");
  });

  it("never appears or leaves in front of a player", () => {
    const g = make();
    fill(g, at(0.5));
    const p = new Player("w", "Watcher", { head: "default", body: "default" }, { send: (_m: ServerMsg) => {}, close: () => {} }, 0, 0, null);
    g.join(p);
    const w = [...g.walkers.list.values()].find((x) => x.role === "street")!;
    p.x = w.x; p.y = w.y;
    const before = Math.max(...g.walkers.list.keys());
    for (let i = 0; i < 80; i++) g.walkers.census(at(0));
    expect(g.walkers.list.has(w.id)).toBe(true);           // the one being watched does not vanish
    for (const o of g.walkers.list.values()) if (o.id > before) expect(Math.abs(o.x - p.x) > 900 || Math.abs(o.y - p.y) > 500).toBe(true);
  });

  it("walks around without entering water or homes, and bullets ignore them", () => {
    const g = make();
    fill(g, at(0.45));
    const start = new Map([...g.walkers.list.values()].map((w) => [w.id, { x: w.x, y: w.y }]));
    let now = at(0.45);
    for (let i = 0; i < 600; i++) { now += 100; g.walkers.tick(0.1, now); }
    let moved = 0;
    for (const w of g.walkers.list.values()) {
      expect(g.world.isWater(w.x, w.y)).toBe(false);
      expect(homeAreaAt(map, w.x, w.y)).toBeLessThan(0);
      const s = start.get(w.id); if (s && Math.hypot(s.x - w.x, s.y - w.y) > 40) moved++;
      expect(g.mobs.at(w.x, w.y - 16)?.id === w.id).toBe(false);
    }
    expect(moved).toBeGreaterThan(g.walkers.list.size / 3);
    const p = new Player("s", "Snap", { head: "default", body: "default" }, { send: () => {}, close: () => {} }, 0, 0, null);
    const any = [...g.walkers.list.values()][0];
    expect(g.walkers.snapFor(any.x, any.y).some((s) => s.k === "walker" && s.id === any.id)).toBe(true);
    void p;
  });
});
