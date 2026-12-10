import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PET_COIN, PET_HAPPY_MS, PET_SHOP_ID, PETS, petHappy, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-petcare-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const p = new Player("k", "Keeper", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, map.spawns[0].x, map.spawns[0].y, null);
  game.join(p);
  return { game, p, got };
};

describe("pet care", () => {
  it("the Pet Corner sells food; feeding needs the pet out and makes it happy for 12 h", () => {
    const { game, p, got } = make();
    const shop = map.shops!.find((s) => s.id === PET_SHOP_ID)!;
    p.x = shop.x; p.y = shop.y; p.money = 1000;
    game.handle(p, { t: "buy", shop: shop.id, item: "petfood", qty: 2 });
    expect(p.inv.petfood).toBe(2);
    p.lastEcon = 0; game.handle(p, { t: "use", item: "petfood" });
    expect(p.inv.petfood).toBe(2);                              // no pet out: nothing eaten
    p.inv[`pet_${PETS[0].id}`] = 1; p.lastEcon = 0; game.handle(p, { t: "use", item: `pet_${PETS[0].id}` });
    p.lastEcon = 0; game.handle(p, { t: "use", item: "petfood" });
    expect(p.inv.petfood).toBe(1);
    expect(petHappy(p.inv)).toBe(true);
    expect(petHappy(p.inv, Date.now() + PET_HAPPY_MS + 60_000)).toBe(false);
    expect(got.some((m) => m.t === "pettrick" && m.trick === "eat")).toBe(true);
  });

  it("a happy pet out walking finds coins every few minutes; tricks are shown to everyone near", () => {
    const { game, p, got } = make();
    p.inv[`pet_${PETS[1].id}`] = 1; p.pet = PETS[1].id; p.inv.petfood = 1;
    let now = Date.now();
    game.petCare.feed(p, now);
    const money = p.money;
    p.lastMoveAt = now; game.petCare.tick(now + 1000);
    expect(p.money).toBe(money);                                // not yet
    p.lastMoveAt = now + PET_COIN.everyMin; game.petCare.tick(now + PET_COIN.everyMin + 1);
    const coin = got.find((m) => m.t === "pettrick" && m.trick === "coin");
    expect(coin && coin.t === "pettrick" && coin.amount).toBeGreaterThanOrEqual(PET_COIN.min);
    expect(p.money - money).toBe(coin && coin.t === "pettrick" ? coin.amount : -1);
    now += PET_COIN.everyMax * 3; game.petCare.tick(now);        // standing still for ages: no more coins
    expect(got.filter((m) => m.t === "pettrick" && m.trick === "coin").length).toBe(1);
    game.handle(p, { t: "pet", op: "trick", trick: "jump" });
    game.handle(p, { t: "pet", op: "trick", trick: "jump" });  // too soon
    game.handle(p, { t: "pet", op: "trick", trick: "<script>" });
    expect(got.filter((m) => m.t === "pettrick" && m.trick !== "eat" && m.trick !== "coin").map((m) => m.t === "pettrick" && m.trick)).toEqual(["jump"]);
  });
});
