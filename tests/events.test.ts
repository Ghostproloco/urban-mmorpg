import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONCERT_TIP, CONCERT_TIP_MS, GOLD_REWARD, ICECREAM_ITEM, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-events-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const mk = (id: string) => {
    const got: ServerMsg[] = [];
    const p = new Player(id, id, { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
    game.join(p); return { p, got };
  };
  return { game, mk };
};

describe("surprise city events", () => {
  it("golden chest: announced to everybody, the first one there takes it, then it is gone", () => {
    const { game, mk } = make(), a = mk("A"), b = mk("B");
    expect(game.events.start("gold")).toBe(true);
    const ev = game.events.ev!;
    expect(b.got.some((m) => m.t === "cityevent" && m.ev?.kind === "gold")).toBe(true);
    const m0 = a.p.money;
    game.handle(a.p, { t: "cityevent", op: "gold" });                // far away: nothing
    expect(a.p.money).toBe(m0);
    a.p.x = ev.x; a.p.y = ev.y; a.p.lastEcon = 0;
    game.handle(a.p, { t: "cityevent", op: "gold" });
    expect(a.p.money - m0).toBeGreaterThanOrEqual(GOLD_REWARD[0]);
    expect(game.events.ev).toBeNull();
    b.p.x = ev.x; b.p.y = ev.y;
    const mb = b.p.money; game.handle(b.p, { t: "cityevent", op: "gold" });
    expect(b.p.money).toBe(mb);
  });

  it("ice cream van: one free ice cream each", () => {
    const { game, mk } = make(), a = mk("A");
    expect(game.events.start("icecream")).toBe(true);
    const ev = game.events.ev!;
    a.p.x = ev.x; a.p.y = ev.y + 40;
    game.handle(a.p, { t: "cityevent", op: "icecream" });
    expect(a.p.inv[ICECREAM_ITEM]).toBe(1);
    a.p.lastEcon = 0;
    game.handle(a.p, { t: "cityevent", op: "icecream" });
    expect(a.p.inv[ICECREAM_ITEM]).toBe(1);
    a.p.lastEcon = 0; a.p.hp = 40;
    game.handle(a.p, { t: "use", item: ICECREAM_ITEM });
    expect(a.p.hp).toBeGreaterThan(40);
  });

  it("concert: dancers near the stage get tips, others do not", () => {
    const { game, mk } = make(), a = mk("A"), b = mk("B");
    expect(game.events.start("concert")).toBe(true);
    const ev = game.events.ev!;
    a.p.x = ev.x; a.p.y = ev.y + 60; a.p.dance = 1;
    b.p.x = ev.x + 40; b.p.y = ev.y + 60;                            // standing, not dancing
    const ma = a.p.money, mb = b.p.money;
    game.events.tick(Date.now() + CONCERT_TIP_MS + 10);
    expect(a.p.money - ma).toBe(CONCERT_TIP);
    expect(b.p.money).toBe(mb);
  });

  it("events end on their own", () => {
    const { game } = make();
    game.events.start("icecream");
    game.events.tick(game.events.ev!.until + 1);
    expect(game.events.ev).toBeNull();
  });
});
