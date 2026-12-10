import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DAY_LENGTH_MS, FISH, ITEMS, castPoint, fishDexKey, fishItem, fishMarket, rollFish, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;

const make = () => {
  const game = new Game(map, meta, new FileStore(`/tmp/urban-fish-${Math.random()}.json`));
  game.looks = { head: ["default"], body: ["default"] };
  const got: ServerMsg[] = [];
  const p = new Player("f", "Fisher", { head: "default", body: "default" }, { send: (m: ServerMsg) => got.push(m), close: () => {} }, 0, 0, null);
  game.join(p);
  // a shore spot: walk south from the lifeguard tower until the water is right in front
  const T = map.tile; let x = 700, y = 3700;
  while (!castPoint((a, b) => game.world.isWater(a, b), x, y, "south") && y < 4400) y += 4;
  p.x = x; p.y = y; p.dir = "south"; p.lastEcon = 0;
  return { game, p, got, T };
};
const send = (g: Game, p: Player, op: "cast" | "reel" | "stop" | "sell") => { p.lastEcon = 0; g.handle(p, { t: "fish", op }); };

describe("fishing", () => {
  it("every fish is an item with an icon, and the night/day ones only bite then", () => {
    for (const f of FISH) { expect(ITEMS[fishItem(f.id)]?.price).toBe(f.price); expect(ITEMS[fishItem(f.id)].icon).toBe(`ui/fish/${f.id}.png`); }
    const day = new Set<string>(), night = new Set<string>();
    for (let i = 0; i < 400; i++) { day.add(rollFish(0, i / 400).id); night.add(rollFish(1, i / 400).id); }
    expect(day.has("squid") || day.has("stingray")).toBe(false);
    expect(night.has("pufferfish")).toBe(false);
    expect(night.has("squid")).toBe(true);
    expect(fishMarket(map)).not.toBeNull();
  });

  it("casting needs water right in front", () => {
    const { game, p, got } = make();
    p.dir = "north"; send(game, p, "cast");
    expect(game.fishing.lines.has(p.id)).toBe(false);
    expect(got.some((m) => m.t === "notice" && /orilla/.test(m.text))).toBe(true);
    p.dir = "south"; send(game, p, "cast");
    expect(game.fishing.lines.has(p.id)).toBe(true);
  });

  it("reeling too early scares the fish; on time puts it in the bag and the album", () => {
    const { game, p } = make();
    send(game, p, "cast"); send(game, p, "reel");
    expect(game.fishing.lines.has(p.id)).toBe(false);
    send(game, p, "cast");
    const l = game.fishing.lines.get(p.id)!; l.fish = FISH.find((f) => f.id === "seabass")!;
    const now = Date.now(); l.biteAt = now - 1; game.fishing.tick(now);
    expect(l.bitten).toBe(true);
    send(game, p, "reel");
    expect(p.inv[fishItem("seabass")]).toBe(1);
    expect(p.inv[fishDexKey("seabass")]).toBe(1);
  });

  it("too late: it gets away; walking off pulls the line in", () => {
    const { game, p } = make();
    send(game, p, "cast");
    const l = game.fishing.lines.get(p.id)!, now = Date.now();
    l.biteAt = now - 5000; l.bitten = true;
    send(game, p, "reel");
    expect(Object.keys(p.inv).some((k) => k.startsWith("fish_"))).toBe(false);
    send(game, p, "cast"); p.y -= 40; game.fishing.tick();
    expect(game.fishing.lines.has(p.id)).toBe(false);
  });

  it("sells only at the Fish Market, and the album stays", () => {
    const { game, p } = make();
    p.inv[fishItem("sardine")] = 3; p.inv[fishItem("swordfish")] = 1; p.inv[fishDexKey("sardine")] = 3;
    const money = p.money;
    send(game, p, "sell");
    expect(p.money).toBe(money);
    const m = fishMarket(map)!; p.x = m.x; p.y = m.y;
    send(game, p, "sell");
    expect(p.money).toBe(money + 3 * 12 + 200);
    expect(p.inv[fishItem("sardine")]).toBeUndefined();
    expect(p.inv[fishDexKey("sardine")]).toBe(3);
  });

  it("other players see the bobber in the snapshot", () => {
    const { game, p } = make();
    send(game, p, "cast");
    expect(game.fishing.bobOf(p.id)).toBeDefined();
    void DAY_LENGTH_MS;
  });
});
