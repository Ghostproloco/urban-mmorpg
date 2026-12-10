import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PET_SHOP_ID, PETS, ensurePetShop, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-pets-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const p = new Player("k", "Keeper", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
  game.join(p);
  return { game, p, got };
};

describe("pets", () => {
  it("the Pet Corner is on the map and adding it again changes nothing", () => {
    const shop = map.shops?.find((s) => s.id === PET_SHOP_ID);
    expect(shop?.kind).toBe("pets");
    expect(ensurePetShop(map, meta)).toBe(false);
  });

  it("buy once at the Pet Corner, use it to walk with you, use again to send it home", () => {
    const { game, p } = make();
    const shop = map.shops!.find((s) => s.id === PET_SHOP_ID)!, dog = PETS[0], item = `pet_${dog.id}`;
    p.money = 5000;
    game.handle(p, { t: "buy", shop: shop.id, item, qty: 1 });
    expect(p.inv[item]).toBeUndefined();                       // too far from the shop
    p.x = shop.x; p.y = shop.y; p.lastEcon = 0;
    game.handle(p, { t: "buy", shop: shop.id, item, qty: 1 });
    expect(p.inv[item]).toBe(1);
    expect(p.money).toBe(5000 - dog.price);
    p.lastEcon = 0;
    game.handle(p, { t: "buy", shop: shop.id, item, qty: 1 });
    expect(p.inv[item]).toBe(1);                               // only one of each
    p.lastEcon = 0;
    game.handle(p, { t: "use", item });
    expect(p.snap().pet).toBe(dog.id);
    expect(p.inv[item]).toBe(1);                               // not used up
    p.lastEcon = 0;
    game.handle(p, { t: "use", item });
    expect(p.snap().pet).toBeUndefined();
  });

  it("you cannot walk a pet you do not own", () => {
    const { game, p } = make();
    game.handle(p, { t: "use", item: `pet_${PETS[1].id}` });
    expect(p.pet).toBeUndefined();
  });
});
