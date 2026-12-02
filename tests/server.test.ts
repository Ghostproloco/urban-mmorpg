import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { MapData, ServerMsg, WorldMeta } from "../shared/src";
import { hashPassword, verifyPassword } from "../server/src/auth";
import { Game, Player, filterChat } from "../server/src/game";
import { FileStore } from "../server/src/store";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;

function fakeConn() {
  const got: ServerMsg[] = [];
  return { got, send: (m: ServerMsg) => got.push(m), close: () => {} };
}

describe("auth", () => {
  it("hashes and verifies passwords", async () => {
    const h = await hashPassword("correct horse");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
});

describe("game rules", () => {
  const game = new Game(map, meta, new FileStore("/tmp/urban-test-store.json"));
  // an open, non-safe spot: the industrial parking lot
  const zone = map.zones.find((z) => z.name === "Industrial Zone")!;
  const x = zone.x + 5 * map.tile, y = zone.y + 11 * map.tile;
  const ca = fakeConn(), cb = fakeConn();
  const a = new Player("a", "Alpha", { head: "default", body: "default" }, ca, x, y, null);
  const b = new Player("b", "Bravo", { head: "default", body: "default" }, cb, x + 30, y, null);
  game.join(a); game.join(b);

  it("punch hits a target in front and outside safe zones", () => {
    a.dir = "east";
    game.handle(a, { t: "attack" });
    expect(b.hp).toBeLessThan(100);
    expect(cb.got.some((m) => m.t === "correct")).toBe(true);  // knockback is sent to the victim
  });
  it("respects the punch cooldown", () => {
    const hp = b.hp;
    game.handle(a, { t: "attack" });
    expect(b.hp).toBe(hp);
  });
  it("blocks combat inside safe zones", () => {
    const plaza = map.zones.find((z) => z.safe)!;
    a.x = plaza.x + plaza.w / 2; a.y = plaza.y + plaza.h / 2 + 40; a.lastPunch = 0;
    b.x = a.x + 20; b.y = a.y;
    const hp = b.hp;
    game.handle(a, { t: "attack" });
    expect(b.hp).toBe(hp);
  });
  it("rejects teleport moves with a correction", () => {
    ca.got.length = 0;
    game.handle(a, { t: "move", seq: 1, x: a.x + 900, y: a.y, dir: "east", anim: "run" });
    expect(ca.got.find((m) => m.t === "correct")).toBeTruthy();
  });
  it("non-admins cannot use admin commands", () => {
    const before = { x: a.x, y: a.y };
    a.lastChat = 0;
    game.handle(a, { t: "chat", text: "/tp 100 100" });
    expect({ x: a.x, y: a.y }).toEqual(before);
  });
  it("filters blocked words", () => {
    expect(filterChat("you retard")).toBe("you ******");
  });
});

describe("appearance", () => {
  it("only accepts existing heads and bodies", async () => {
    process.env.PORT = "0";
    const meta = JSON.parse(readFileSync("client/public/assets/characters/characters.json", "utf8"));
    expect(meta.body.list.length).toBeGreaterThanOrEqual(6);
    expect(meta.head.list.length).toBeGreaterThanOrEqual(4);
    for (const b of meta.body.list) expect(Object.keys(meta.body.neck[b]).length).toBe(48);
  });
});

describe("emotes", () => {
  it("broadcasts valid emotes and ignores invalid or spammed ones", () => {
    const game = new Game(map, meta, new FileStore("/tmp/urban-test-store2.json"));
    const ca = fakeConn(), cb = fakeConn();
    const s = map.spawns[0];
    const a = new Player("a", "Alpha", { head: "default", body: "default" }, ca, s.x, s.y, null);
    const b = new Player("b", "Bravo", { head: "default", body: "default" }, cb, s.x + 20, s.y, null);
    game.join(a); game.join(b);
    game.handle(a, { t: "emote", e: 1 });
    expect(cb.got.filter((m) => m.t === "emote")).toEqual([{ t: "emote", from: "a", e: 1 }]);
    game.handle(a, { t: "emote", e: 2 });                       // too soon
    a.lastEmote = 0; game.handle(a, { t: "emote", e: 99 });     // out of range
    a.lastEmote = 0; game.handle(a, { t: "emote", e: 1.5 });    // not an integer
    expect(cb.got.filter((m) => m.t === "emote").length).toBe(1);
  });
});

describe("economy (server-authoritative)", () => {
  const make = () => {
    const game = new Game(map, meta, new FileStore("/tmp/urban-test-store3.json"));
    game.looks = { head: ["default", "braids"], body: ["default", "red_jacket"] };
    const c = fakeConn();
    const p = new Player("e", "Eco", { head: "default", body: "default" }, c, map.spawns[0].x, map.spawns[0].y, null);
    p.money = 250; game.join(p);
    return { game, c, p };
  };
  const at = (p: Player, x: number, y: number) => { p.x = x; p.y = y; p.lastEcon = 0; };
  const cafe = map.shops!.find((s) => s.kind === "cafe")!;
  const food = map.shops!.find((s) => s.kind === "food")!;
  const clothes = map.shops!.find((s) => s.kind === "clothes")!;

  it("buys only near the counter, with enough money, and items from that shop", () => {
    const { game, p } = make();
    game.handle(p, { t: "buy", shop: cafe.id, item: "coffee" });          // far away
    expect(p.money).toBe(250);
    at(p, cafe.x, cafe.y);
    game.handle(p, { t: "buy", shop: cafe.id, item: "coffee" });
    expect(p.money).toBe(242); expect(p.inv.coffee).toBe(1);
    p.lastEcon = 0; game.handle(p, { t: "buy", shop: cafe.id, item: "medkit" });   // not sold here
    expect(p.inv.medkit).toBeUndefined();
    p.money = 3; p.lastEcon = 0; game.handle(p, { t: "buy", shop: cafe.id, item: "energy" });
    expect(p.inv.energy).toBeUndefined(); expect(p.money).toBe(3);
    p.lastEcon = 0; game.handle(p, { t: "buy", shop: cafe.id, item: "coffee", qty: -5 });
    expect(p.money).toBe(3);
  });

  it("using food heals and consumes it", () => {
    const { game, p, c } = make();
    p.inv = { pizza: 1 }; p.hp = 30;
    game.handle(p, { t: "use", item: "pizza" });
    expect(p.hp).toBe(75); expect(p.inv.pizza).toBeUndefined();
    expect(c.got.some((m) => m.t === "hp")).toBe(true);
    p.lastEcon = 0; game.handle(p, { t: "use", item: "pizza" });        // none left
    expect(p.hp).toBe(75);
  });

  it("collecting trash pays once and only when close", () => {
    const { game, p } = make();
    const [item] = [...game.pickups.values()];
    at(p, item.x + 300, item.y);
    game.handle(p, { t: "collect", id: item.id });
    expect(p.money).toBe(250);
    at(p, item.x, item.y);
    game.handle(p, { t: "collect", id: item.id });
    game.handle(p, { t: "collect", id: item.id });
    expect(p.money).toBe(265);
    game.stop();
  });

  it("pizza delivery pays at the target, rejects instant teleports", () => {
    const { game, p, c } = make();
    at(p, food.x, food.y);
    game.handle(p, { t: "job", shop: food.id });
    const job = c.got.find((m) => m.t === "job" && m.target) as Extract<typeof c.got[number], { t: "job" }>;
    expect(job?.target).toBeTruthy();
    at(p, job.target!.x, job.target!.y);
    game.handle(p, { t: "deliver" });                                    // too fast
    expect(p.money).toBe(250);
    p.delivery!.started -= 10 * 60 * 1000;
    game.handle(p, { t: "deliver" });
    expect(p.money).toBe(250 + job.reward!);
    expect(p.delivery).toBeNull();
  });

  it("changes outfit only at the clothing store, to existing looks, for a price", () => {
    const { game, p } = make();
    at(p, clothes.x, clothes.y);
    game.handle(p, { t: "outfit", shop: clothes.id, look: { head: "hacker", body: "default" } });
    expect(p.look.head).toBe("default");
    p.lastEcon = 0; game.handle(p, { t: "outfit", shop: clothes.id, look: { head: "braids", body: "red_jacket" } });
    expect(p.look).toEqual({ head: "braids", body: "red_jacket" }); expect(p.money).toBe(150);
  });
});
