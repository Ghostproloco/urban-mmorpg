import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FISH_BY_ID, TOURNEY_PRIZES, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-tourney-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const mk = (id: string) => {
    const got: ServerMsg[] = [];
    const p = new Player(id, id, { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
    game.join(p); return { p, got };
  };
  return { game, mk };
};

describe("fishing tournament", () => {
  it("best single catch counts; top three get the prizes when time is up", () => {
    const { game, mk } = make(), a = mk("Ana"), b = mk("Bea"), c = mk("Cris");
    const t = game.fishing.tourney;
    expect(t.start()).toBe(true);
    expect(t.start()).toBe(false);
    t.caught(a.p, FISH_BY_ID.sardine);
    t.caught(b.p, FISH_BY_ID.octopus);
    t.caught(a.p, FISH_BY_ID.boot);                 // worse than her sardine: ignored
    t.caught(c.p, FISH_BY_ID.mackerel);
    expect(t.top().map((e) => e.name)).toEqual(["Bea", "Cris", "Ana"]);
    expect(b.got.some((m) => m.t === "tourney" && m.top[0]?.name === "Bea")).toBe(true);
    const money = [a.p.money, b.p.money, c.p.money];
    t.tick(t.until + 1);
    expect(t.on).toBe(false);
    expect(b.p.money - money[1]).toBe(TOURNEY_PRIZES[0]);
    expect(c.p.money - money[2]).toBe(TOURNEY_PRIZES[1]);
    expect(a.p.money - money[0]).toBe(TOURNEY_PRIZES[2]);
    expect(b.p.inv.tourney_wins).toBe(1);
  });

  it("catches outside a tournament do not count", () => {
    const { game, mk } = make(), a = mk("Ana");
    game.fishing.tourney.caught(a.p, FISH_BY_ID.octopus);
    expect(game.fishing.tourney.top()).toEqual([]);
  });
});
