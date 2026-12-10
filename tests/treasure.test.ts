import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CollisionWorld, EXPLORER_MEDAL, TREASURE_COUNT, TREASURE_REWARD, treasureKey, treasureSpots, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-treasure-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const p = new Player("t", "Finder", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
  game.join(p);
  return { game, p, got };
};

describe("hidden treasures", () => {
  it("20 reachable spots, spread out, the same every time", () => {
    const spots = treasureSpots(map, meta), world = new CollisionWorld(map, meta);
    expect(spots.length).toBe(TREASURE_COUNT);
    for (const s of spots) expect(world.playerBlocked(s.x, s.y)).toBe(false);
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(600);
    const again = treasureSpots(JSON.parse(JSON.stringify(map)) as MapData, meta);
    expect(again).toEqual(spots);
  });

  it("open one only when standing on it, and only once", () => {
    const { game, p, got } = make();
    const s = treasureSpots(map, meta)[3], money = p.money;
    game.handle(p, { t: "treasure", i: 3 });
    expect(p.inv[treasureKey(3)]).toBeUndefined();               // too far
    p.x = s.x; p.y = s.y; p.lastEcon = 0;
    game.handle(p, { t: "treasure", i: 3 });
    expect(p.inv[treasureKey(3)]).toBe(1);
    expect(p.money).toBe(money + TREASURE_REWARD);
    p.lastEcon = 0;
    game.handle(p, { t: "treasure", i: 3 });
    expect(p.money).toBe(money + TREASURE_REWARD);
    expect(got.filter((m) => m.t === "treasure").length).toBe(1);
    p.lastEcon = 0;
    game.handle(p, { t: "treasure", i: 99 });
    game.handle(p, { t: "treasure", i: "1" as unknown as number });
    expect(got.filter((m) => m.t === "treasure").length).toBe(1);
  });

  it("all 20 give the Explorer medal", () => {
    const { game, p, got } = make();
    for (const [i, s] of treasureSpots(map, meta).entries()) { p.x = s.x; p.y = s.y; p.lastEcon = 0; game.handle(p, { t: "treasure", i }); }
    expect(p.inv[EXPLORER_MEDAL]).toBe(1);
    const last = got.filter((m) => m.t === "treasure").pop() as Extract<ServerMsg, { t: "treasure" }>;
    expect(last.found).toBe(TREASURE_COUNT);
    expect(last.medal).toBe(true);
  });
});
