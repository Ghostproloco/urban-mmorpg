import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DAY_LENGTH_MS, RESCUE_REWARD, lifeguardTower, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const day = (t: number) => (Math.floor(Date.now() / DAY_LENGTH_MS) + 2) * DAY_LENGTH_MS + t * DAY_LENGTH_MS;

const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-lifeguard-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const tower = lifeguardTower(map)!;
  const p = new Player("lg", "Guard", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, tower.x, tower.y, null);
  game.join(p); p.x = tower.x; p.y = tower.y;
  return { game, p, got, tower };
};

describe("lifeguard job", () => {
  it("has a tower and open sea to watch", () => {
    const { game } = make();
    expect(game.lifeguard.tower).not.toBeNull();
    expect(game.lifeguard.sea.length).toBeGreaterThan(20);
    for (const s of game.lifeguard.sea) expect(game.world.isWater(s.x, s.y)).toBe(true);
  });

  it("only works by day and next to the tower", () => {
    const { game, p, got, tower } = make();
    game.lifeguard.start(p, day(0.02));
    expect(game.lifeguard.shifts.has(p.id)).toBe(false);
    expect(got.some((m) => m.t === "notice" && /cerrada/.test(m.text))).toBe(true);
    p.x = tower.x + 400;
    game.lifeguard.start(p, day(0.5));
    expect(game.lifeguard.shifts.has(p.id)).toBe(false);
    p.x = tower.x;
    game.lifeguard.start(p, day(0.5));
    expect(game.lifeguard.shifts.has(p.id)).toBe(true);
  });

  it("swim out, tow the bather to the sand and get paid", () => {
    const { game, p, got, tower } = make();
    let now = day(0.5);
    game.lifeguard.start(p, now);
    now += 8000; game.lifeguard.tick(now);
    const s = game.lifeguard.shifts.get(p.id)!;
    expect(s.call).toBeDefined();
    const w = game.walkers.list.get(s.call!.walker)!;
    expect(w.help).toBe(true);
    expect(game.world.isWater(w.x, w.y)).toBe(true);
    expect(game.walkers.snapFor(w.x, w.y).find((m) => m.id === w.id)?.help).toBe(true);
    const reward = s.call!.reward;
    expect(reward).toBeGreaterThanOrEqual(RESCUE_REWARD[0]);
    // the walkers' own tick must not move a swimmer
    const at = { x: w.x, y: w.y }; game.walkers.tick(0.1, now); expect({ x: w.x, y: w.y }).toEqual(at);
    p.x = w.x + 10; p.y = w.y; now += 100; game.lifeguard.tick(now);
    expect(s.towing).toBe(w.id);
    p.x = w.x; p.y = w.y - 40; now += 100; game.lifeguard.tick(now);       // still swimming: follows the lifeguard
    expect(Math.hypot(w.x - p.x, w.y - p.y)).toBeLessThan(20);
    const money = p.money;
    p.x = tower.x; p.y = tower.y; now += 100; game.lifeguard.tick(now);   // back on the sand
    expect(p.money).toBe(money + reward);
    expect(s.rescues).toBe(1);
    expect(w.help).toBe(false); expect(w.towedBy).toBeUndefined();
    expect(got.some((m) => m.t === "lifeguard" && m.on && m.rescues === 1)).toBe(true);
  });

  it("a missed call pays nothing and removes the swimmer; leaving ends the shift", () => {
    const { game, p, got } = make();
    let now = day(0.5);
    game.lifeguard.start(p, now);
    now += 8000; game.lifeguard.tick(now);
    const s = game.lifeguard.shifts.get(p.id)!, id = s.call!.walker, money = p.money;
    now += 46_000; game.lifeguard.tick(now);
    expect(game.walkers.list.has(id)).toBe(false);
    expect(p.money).toBe(money);
    expect(got.some((m) => m.t === "notice" && /tarde/.test(m.text))).toBe(true);
    p.x += 4000; game.lifeguard.tick(now + 100);
    expect(game.lifeguard.shifts.has(p.id)).toBe(false);
  });

  it("pizza job is refused during a shift; disconnecting cleans up", () => {
    const { game, p, got } = make();
    let now = day(0.5);
    game.lifeguard.start(p, now);
    const food = map.shops!.find((x) => x.kind === "food")!;
    p.x = food.x; p.y = food.y; p.lastEcon = 0;
    game.handle(p, { t: "job", shop: food.id });
    expect(p.delivery).toBeFalsy();
    expect(got.some((m) => m.t === "notice" && /socorrista/.test(m.text))).toBe(true);
    const tower = lifeguardTower(map)!; p.x = tower.x; p.y = tower.y;
    now += 8000; game.lifeguard.tick(now);
    const id = game.lifeguard.shifts.get(p.id)!.call!.walker;
    game.leave(p.id);
    expect(game.lifeguard.shifts.size).toBe(0);
    expect(game.walkers.list.has(id)).toBe(false);
  });
});
