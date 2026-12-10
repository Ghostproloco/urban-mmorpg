import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CollisionWorld, RIDE_SHOP_ID, RIDES, ensureRideShop, inRoom, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-ride-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const p = new Player("r", "Rider", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
  game.join(p);
  return { game, p, got };
};
/** an outdoor spot with 120 px of free ground to the east */
function track() {
  const world = new CollisionWorld(map, meta), shop = map.shops!.find((s) => s.id === RIDE_SHOP_ID)!;
  for (let dy = 0; dy < 600; dy += 8) for (const y of [shop.y + dy, shop.y - dy]) for (let x = shop.x - 300; x < shop.x + 300; x += 8) {
    let ok = !inRoom(map, x, y) && !world.isWater(x, y);
    for (let d = 0; d <= 120 && ok; d += 4) ok = !world.playerBlocked(x + d, y) && !world.isWater(x + d, y);
    if (ok) return { x, y };
  }
  throw new Error("no free track");
}
const dash = (game: Game, p: Player, dist: number) => {
  const x0 = p.x;
  p.lastMoveAt = Date.now() - 200;
  game.handle(p, { t: "move", x: p.x + dist, y: p.y, dir: "east", anim: "idle", seq: 1 });
  return p.x - x0;
};

describe("skateboard and bike", () => {
  it("the Skatepark stall is on the map once", () => {
    expect(map.shops?.find((s) => s.id === RIDE_SHOP_ID)?.kind).toBe("rides");
    expect(ensureRideShop(map, meta)).toBe(false);
  });

  it("buy a bike, get on and ride faster than running; get off and you are back to normal", () => {
    const { game, p } = make();
    const shop = map.shops!.find((s) => s.id === RIDE_SHOP_ID)!, bike = RIDES.find((r) => r.id === "bike")!, item = `ride_${bike.id}`;
    p.money = 5000; p.x = shop.x; p.y = shop.y; p.lastEcon = 0;
    game.handle(p, { t: "buy", shop: shop.id, item, qty: 1 });
    expect(p.inv[item]).toBe(1);
    const t = track(); p.x = t.x; p.y = t.y;
    expect(dash(game, p, 100)).toBe(0);                       // on foot: too fast, corrected
    p.lastEcon = 0;
    game.handle(p, { t: "use", item });
    expect(p.snap().ride).toBe("bike");
    expect(dash(game, p, 100)).toBe(100);                     // on the bike: fine
    p.lastEcon = 0;
    game.handle(p, { t: "use", item });
    expect(p.ride).toBeUndefined();
    p.x = t.x; p.y = t.y;
    expect(dash(game, p, 100)).toBe(0);
  });

  it("cannot get on indoors, nor ride something you do not own", () => {
    const { game, p } = make();
    game.handle(p, { t: "use", item: "ride_skateboard" });
    expect(p.ride).toBeUndefined();
    const room = map.rooms![0];
    p.inv.ride_skateboard = 1; p.x = room.x + room.w / 2; p.y = room.y + room.h / 2; p.lastEcon = 0;
    game.handle(p, { t: "use", item: "ride_skateboard" });
    expect(p.ride).toBeUndefined();
  });
});
