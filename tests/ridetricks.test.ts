import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { RIDE_COMBO_MS, RIDE_PAINT_PRICE, RIDE_SHOP_ID, RIDE_TRICK_CD_MS, RIDE_TRICK_HOURLY_CAP, RIDE_TRICK_ZONE, rideColorOf, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-ridetricks-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const p = new Player("k", "Sk8", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
  game.join(p);
  return { game, p, got };
};

describe("board and bike extras", () => {
  it("repaint only at Wheels & Boards, for money, and everybody sees the colour", () => {
    const { game, p } = make();
    p.inv.ride_bike = 1; p.ride = "bike"; p.money = 1000;
    expect(rideColorOf(p.inv, "bike")).toBe(1);                 // starts blue
    game.handle(p, { t: "ride", op: "paint", ride: "bike", color: 4 });
    expect(rideColorOf(p.inv, "bike")).toBe(1);                 // too far from the stall
    const shop = map.shops!.find((s) => s.id === RIDE_SHOP_ID)!; p.x = shop.x; p.y = shop.y;
    game.handle(p, { t: "ride", op: "paint", ride: "bike", color: 4 });
    expect(rideColorOf(p.inv, "bike")).toBe(4);
    expect(p.money).toBe(1000 - RIDE_PAINT_PRICE);
    expect(p.snap().rideCol).toBe(4);
    game.handle(p, { t: "ride", op: "paint", ride: "skateboard", color: 2 });   // not owned
    game.handle(p, { t: "ride", op: "paint", ride: "bike", color: 99 });
    expect(p.money).toBe(1000 - RIDE_PAINT_PRICE);
  });

  it("tricks only in the Skatepark while riding; chained tricks score more and a 3+ combo pays (capped per hour)", () => {
    const { game, p, got } = make();
    const t = game.rideTricks, zone = map.zones.find((z) => z.name === RIDE_TRICK_ZONE)!;
    let now = Date.now();
    t.trick(p, "ollie", now);
    expect(got.some((m) => m.t === "ridetrick")).toBe(false);   // not riding
    p.inv.ride_skateboard = 1; p.ride = "skateboard";
    t.trick(p, "ollie", now);
    expect(got.some((m) => m.t === "notice" && /Skatepark/.test(m.text))).toBe(true);
    p.x = zone.x + zone.w / 2; p.y = zone.y + zone.h / 2;
    const money = p.money;
    t.trick(p, "ollie", now);                                   // 10 x1
    t.trick(p, "kickflip", now + 100);                          // too soon: ignored
    t.trick(p, "kickflip", now += RIDE_TRICK_CD_MS);            // 20 x2
    t.trick(p, "spin", now += RIDE_TRICK_CD_MS);                // 30 x3
    const last = got.filter((m) => m.t === "ridetrick").pop();
    expect(last && last.t === "ridetrick" && [last.combo, last.pts]).toEqual([3, 10 + 40 + 90]);
    t.tick(now + RIDE_COMBO_MS + 1);
    expect(p.money - money).toBe(14);
    expect(p.inv.skate_best).toBe(140);
    for (let k = 0; k < 200; k++) {                             // farming: stops at the hourly cap
      for (let j = 0; j < 5; j++) t.trick(p, "spin", now += RIDE_TRICK_CD_MS);
      t.tick(now += RIDE_COMBO_MS + 1);
    }
    expect(p.money - money).toBe(RIDE_TRICK_HOURLY_CAP);
  });
});
