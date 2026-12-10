import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BAG_SLOTS, ITEMS, MARKET_FEE, MAX_STACK, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const mk = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-mkitems-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const sp = map.spawns[0];
  const mkp = (id: string, uid: string) => {
    const got: ServerMsg[] = [];
    const p = new Player(id, id, { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, sp.x, sp.y, uid);
    game.join(p); return { p, got };
  };
  return { game, a: mkp("Pesca", "u1"), b: mkp("Chef", "u2") };
};
const m = (g: Game, p: Player, x: { op: "list" | "buy" | "cancel"; item?: string; price?: number; id?: number; qty?: number }) => { p.tokens = 40; p.lastEcon = 0; g.handle(p, { t: "market", ...x }); };

describe("market: fish and other bag items", () => {
  it("list some of a stack at your own price; the buyer gets them, the seller the money minus 5 %", () => {
    const { game, a, b } = mk();
    a.p.inv.fish_octopus = 4; a.p.money = 0; b.p.money = 1000;
    m(game, a.p, { op: "list", item: "i:fish_octopus", price: 400, qty: 9 });          // more than you have
    m(game, a.p, { op: "list", item: "i:trash_bag", price: 50 });                     // not sellable
    expect(game.market.view(a.p).listings).toHaveLength(0);
    m(game, a.p, { op: "list", item: "i:fish_octopus", price: 400, qty: 3 });
    expect(a.p.inv.fish_octopus).toBe(1);
    const l = game.market.view(b.p).listings[0];
    expect([l.kind, l.key, l.qty, l.price]).toEqual(["item", "fish_octopus", 3, 400]);
    m(game, b.p, { op: "buy", id: l.id });
    expect(b.p.inv.fish_octopus).toBe(3);
    expect(b.p.money).toBe(600);
    expect(a.p.money).toBe(Math.floor(400 * (1 - MARKET_FEE)));
  });

  it("no room in the bag: no sale; take it back puts the stack back in your bag", () => {
    const { game, a, b } = mk();
    a.p.inv.petfood = 5; b.p.money = 1000;
    b.p.inv.fish_sardine = MAX_STACK - 1;
    m(game, a.p, { op: "list", item: "i:petfood", price: 60, qty: 5 });
    const l = game.market.view(b.p).listings[0];
    for (const id of Object.keys(ITEMS).filter((k) => k !== "petfood").slice(0, BAG_SLOTS)) b.p.inv[id] ??= 1;   // bag full
    m(game, b.p, { op: "buy", id: l.id });
    expect(b.p.inv.petfood).toBeUndefined();
    expect(b.p.money).toBe(1000);
    m(game, a.p, { op: "cancel", id: l.id });
    expect(a.p.inv.petfood).toBe(5);
    expect(game.market.view(a.p).listings).toHaveLength(0);
  });
});
