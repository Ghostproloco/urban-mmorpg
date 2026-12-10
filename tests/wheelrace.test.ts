import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WHEEL_RACE_ENTRY, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-wheels-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const mk = (id: string) => {
    const got: ServerMsg[] = [];
    const p = new Player(id, id, { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
    game.join(p); p.money = 1000; return { p, got };
  };
  return { game, mk };
};

describe("bike / skateboard race", () => {
  it("only riders join; the first one round the loop wins the pool and sets the record", () => {
    const { game, mk } = make(), a = mk("Ana"), b = mk("Bea");
    const r = game.wheelRace;
    expect(r.open()).toBe(true);
    const start = r.start!;
    expect(r.checkpoints.length).toBeGreaterThanOrEqual(3);
    a.p.ride = "bike"; a.p.inv.ride_bike = 1;
    for (const q of [a.p, b.p]) { q.x = start.x; q.y = start.y; }     // Bea is on foot
    r.tick();
    expect(r.racers.has(a.p.id)).toBe(true);
    expect(r.racers.has(b.p.id)).toBe(false);
    expect(a.p.money).toBe(1000 - WHEEL_RACE_ENTRY);
    r.until = Date.now() - 1; r.tick();
    expect(r.state).toBe("run");
    for (const c of r.checkpoints) { a.p.x = c.x; a.p.y = c.y; r.tick(); }
    expect(r.state).toBe("idle");
    expect(a.p.money).toBeGreaterThan(1000);                          // got the entry back and a solo bonus
    expect(r.best?.name).toBe("Ana");
    expect(a.got.some((m) => m.t === "race" && m.kind === "wheels")).toBe(true);
  });

  it("getting off the bike means the checkpoints do not count", () => {
    const { game, mk } = make(), a = mk("Ana");
    const r = game.wheelRace; r.open();
    a.p.ride = "skateboard"; a.p.x = r.start!.x; a.p.y = r.start!.y; r.tick();
    r.until = Date.now() - 1; r.tick();
    a.p.ride = undefined;
    const c = r.checkpoints[0]; a.p.x = c.x; a.p.y = c.y; r.tick();
    expect(r.racers.get(a.p.id)?.next).toBe(0);
  });
});
