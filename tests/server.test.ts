import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { WEAPONS, plotAt, yardAt, homeAreaAt, yardEntry, houseLayout, houseType, furnitureIn, FURNITURE_IDS, furniturePrice, STATUS_MAX, HEAD_PRICE, levelOfInv, skillPoints, aimRoot, runSpeed, graftNewShops, recyclingPoint, advanceContract, claimContract, cityBase, type ClientMsg, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { hashPassword, verifyPassword } from "../server/src/auth";
import { Game, Player, filterChat } from "../server/src/game";
import { FileStore } from "../server/src/store";
import { CollisionWorld } from "../shared/src/collision";

afterEach(()=>vi.useRealTimers());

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

describe("profiles", () => {
  it("keeps registered combat stats in the store", async () => {
    const store = new FileStore(`/tmp/urban-combat-${Date.now()}-${Math.random()}.json`);
    await store.init();
    const user = await store.createUser("Fighter", "hash", { head: "default", body: "default" });
    const game = new Game(map, meta, store), c = fakeConn();
    const zone = map.zones.find((z) => z.name === "Industrial Zone")!;
    const p = new Player("fighter", user.name, user.look, c, zone.x + 5 * map.tile, zone.y + 11 * map.tile, user.id);
    p.money = 250; game.join(p);
    p.kills = 2; p.deaths = 1; p.playSeconds = 3600;
    game.leave(p.id);
    const saved = await store.userById(user.id);
    expect(saved).toMatchObject({ kills: 2, deaths: 1 });
    expect(saved!.playSeconds).toBeGreaterThanOrEqual(3600);
  });

  it("returns a nearby player profile with server-owned counters", async () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-profile-${Date.now()}.json`));
    const a = new Player("pa", "Aaaa", { head: "default", body: "default" }, fakeConn(), map.spawns[0].x, map.spawns[0].y, null);
    const c = fakeConn();
    const b = new Player("pb", "Bbbb", { head: "default", body: "default" }, c, a.x + 20, a.y, null);
    game.join(a); game.join(b);
    b.kills = 7; game.handle(b, { t: "profile", id: "pa" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const profile = c.got.find((m) => m.t === "profile");
    expect(profile).toMatchObject({ t: "profile", profile: { name: "Aaaa", kills: 0, guest: true, hp: a.hp, maxHp: a.state().maxHp, weapon: a.equipped } });
    expect(profile && profile.t === "profile" && "money" in profile.profile).toBe(false);
    game.leave(a.id); game.leave(b.id);
  });

  it("includes the server wallet only in the player's own profile", async () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-own-profile-${Date.now()}.json`));
    const c = fakeConn();
    const p = new Player("self", "Self", { head: "default", body: "default" }, c, map.spawns[0].x, map.spawns[0].y, null);
    game.join(p); p.money = 1824; p.hp = 25;
    game.handle(p, { t: "profile", id: p.id });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(c.got.find(m => m.t === "profile")).toMatchObject({ t: "profile", profile: { money: 1824, hp: 25, maxHp: p.state().maxHp, weapon: p.equipped } });
    game.leave(p.id);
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

describe("industrial base", () => {
  it("restores a captured base after a server restart", async () => {
    const file = `/tmp/urban-base-persist-${Date.now()}-${Math.random()}.json`;
    const store = new FileStore(file); await store.init();
    const user = await store.createUser("BaseKeeper", "hash", { head: "default", body: "default" });
    const gang = await store.createGang("Keepers", "KEEP", user.id);
    await store.saveBase({ gangId: gang.id, tag: gang.tag });
    await new Promise((resolve) => setTimeout(resolve, 600));
    const restarted = new FileStore(file); await restarted.init();
    const game = new Game(map, meta, restarted); await game.initializeBase();
    const conn = fakeConn();
    game.join(new Player("owner", user.name, user.look, conn, map.spawns[0].x, map.spawns[0].y, user.id));
    expect(conn.got.find((m) => m.t === "base")).toMatchObject({ owner: gang.id, tag: "KEEP" });
  });

  it("never captures a base by standing on the old flag", () => {
    const game = new Game(map, meta, new FileStore("/tmp/urban-base-test.json"));
    const point = cityBase(map, game.world)!;
    expect(point).toBeTruthy();
    const aConn = fakeConn(), bConn = fakeConn();
    const a = new Player("ba", "Alpha", { head: "default", body: "default" }, aConn, point.x, point.y, null);
    const b = new Player("bb", "Bravo", { head: "default", body: "default" }, bConn, point.x, point.y, null);
    game.join(a); game.join(b);
    a.gangId = "one"; a.tag = "ONE"; b.gangId = "two"; b.tag = "TWO";
    const tick = () => (game as unknown as { tickBase(): void }).tickBase();
    for (let i = 0; i < 7; i++) tick();
    expect(aConn.got.at(-1)).toMatchObject({ t: "base", challenger: null, progress: 0 });
    b.x += 200;
    for (let i = 0; i < 11; i++) tick();
    expect(aConn.got.at(-1)).toMatchObject({ t: "base", owner: null, progress: 0 });
    tick();
    expect(aConn.got.at(-1)).toMatchObject({ t: "base", owner: null, progress: 0 });
    game.leave(a.id); game.leave(b.id);
  });
});

describe("appearance", () => {
  it("only accepts existing heads and bodies", async () => {
    process.env.PORT = "0";
    const meta = JSON.parse(readFileSync("client/public/assets/characters/characters.json", "utf8"));
    expect(meta.body.list.length).toBeGreaterThanOrEqual(1);
    expect(meta.body.list[0]).toBe("default");
    expect(meta.head.list.length).toBeGreaterThanOrEqual(4);
    expect(meta.head.list).toContain("silver_undercut");
    expect(meta.body.list).toContain("teal_bomber");
    for (const id of meta.head.list) expect(readFileSync(`client/public/assets/characters/head_${id}.png`).length).toBeGreaterThan(100);
    for (const id of meta.body.list) expect(readFileSync(`client/public/assets/characters/body_${id}.png`).length).toBeGreaterThan(100);
    for (const r of ["idle", "walk1", "run1", "attack", "sit", "dead", "hit", "windup"]) expect(meta.body.rows).toContain(r);
    for (const b of meta.body.list) expect(Object.keys(meta.body.neck[b]).length).toBe(meta.body.rows.length * 4);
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
    p.inv = { pizza: 1 }; p.hp = 10;
    game.handle(p, { t: "use", item: "pizza" });
    expect(p.hp).toBe(33); expect(p.inv.pizza).toBeUndefined();
    expect(c.got.some((m) => m.t === "hp")).toBe(true);
    p.lastEcon = 0; game.handle(p, { t: "use", item: "pizza" });        // none left
    expect(p.hp).toBe(33);
  });

  it("some litter washes up on dry beach sand (beach clean-up)", () => {
    const { game } = make();
    expect(game.beachSpots.length).toBeGreaterThan(50);
    for (const s of game.beachSpots) {
      const tx = Math.floor(s.x / map.tile), ty = Math.floor(s.y / map.tile);
      expect(map.palette[map.ground[ty * map.width + tx]]).toBe("sand");
    }
    for (let i = 0; i < 200; i++) (game as unknown as { spawnTrash(a: boolean): void }).spawnTrash(false);
    const onSand = [...game.pickups.values()].filter((it) => game.beachSpots.some((s) => s.x === it.x && s.y === it.y));
    expect(onSand.length).toBeGreaterThan(0);
  });

  it("trash pays only after selling at the recycling depot", () => {
    vi.useFakeTimers();
    const { game, p } = make();
    const [item] = [...game.pickups.values()];
    at(p, item.x + 300, item.y);
    game.handle(p, { t: "collect", id: item.id });
    expect(p.money).toBe(250);
    at(p, item.x, item.y);
    game.handle(p, { t: "collect", id: item.id });
    game.handle(p, { t: "collect", id: item.id });
    expect(p.inv.trash_bag).toBeUndefined();
    vi.advanceTimersByTime(650);
    expect(p.money).toBe(250); expect(p.inv.trash_bag).toBe(1);
    expect(p.snap().carry).toBe("trashpick");
    game.handle(p,{t:"selltrash"});expect(p.money).toBe(250);
    const depot=recyclingPoint(map)!;at(p,depot.x,depot.y);
    game.handle(p,{t:"selltrash"});expect(p.money).toBe(265);expect(p.inv.trash_bag).toBeUndefined();
    p.lastEcon=0;game.handle(p,{t:"selltrash"});expect(p.money).toBe(265);
    game.stop();
  });

  it("reserves trash while collecting, cancels out of range, and releases it",()=>{
    vi.useFakeTimers();
    const {game,p}=make();const item=[...game.pickups.values()][0];at(p,item.x,item.y);
    const other=new Player("collector2","CollectorTwo",{head:"default",body:"default"},fakeConn(),item.x,item.y,null);game.join(other);
    game.handle(p,{t:"collect",id:item.id});game.handle(other,{t:"collect",id:item.id});
    expect(p.picking?.id).toBe(item.id);expect(other.picking).toBeNull();
    p.x+=200;vi.advanceTimersByTime(650);
    expect(p.inv.trash_bag).toBeUndefined();expect(game.pickups.has(item.id)).toBe(true);
    game.handle(other,{t:"collect",id:item.id});vi.advanceTimersByTime(650);
    expect(other.inv.trash_bag).toBe(1);expect(game.pickups.has(item.id)).toBe(false);game.stop();
  });

  it("expires pizza jobs on the server without an attempted delivery",()=>{
    const {game,p,c}=make();at(p,food.x,food.y);game.handle(p,{t:"job",shop:food.id});
    p.delivery!.until=Date.now()-1;
    (game as unknown as {expireDeliveries():void}).expireDeliveries();
    expect(p.delivery).toBeNull();expect(p.snap().carry).toBeUndefined();
    expect(c.got.some(m=>m.t==="job" && !m.target)).toBe(true);
  });

  it("pizza delivery pays at the target, rejects instant teleports", () => {
    const { game, p, c } = make();
    at(p, food.x, food.y);
    game.handle(p, { t: "job", shop: food.id });
    const job = c.got.find((m) => m.t === "job" && m.target) as Extract<typeof c.got[number], { t: "job" }>;
    expect(job?.target).toBeTruthy();
    expect(p.snap().carry).toBe("pizza");
    at(p, job.target!.x, job.target!.y);
    game.handle(p, { t: "deliver" });                                    // too fast
    expect(p.money).toBe(250);
    p.delivery!.started -= 10 * 60 * 1000;
    game.handle(p, { t: "deliver" });
    expect(p.money).toBe(250 + job.reward!);
    expect(p.delivery).toBeNull();
    expect(p.snap().carry).toBeUndefined();
  });

  it("changes outfit only at the clothing store, to existing looks, for a price", () => {
    const { game, p } = make();
    at(p, clothes.x, clothes.y);
    game.handle(p, { t: "outfit", shop: clothes.id, look: { head: "hacker", body: "default" } });
    expect(p.look.head).toBe("default");
    p.lastEcon = 0; game.handle(p, { t: "outfit", shop: clothes.id, look: { head: "braids", body: "red_jacket" } });
    expect(p.look).toEqual({ head: "braids", body: "red_jacket" }); expect(p.money).toBe(150);
  });

  it("levels and skills: XP from kills, one point per level, server-checked skills change damage, plant time and speed", () => {
    const { game, p } = make();
    expect(levelOfInv(p.inv)).toBe(1);
    p.lastEcon = 0; game.handle(p, { t: "skill", id: "aim" }); expect(p.inv.sk_aim).toBeUndefined();   // no point yet
    game.addXp(p, 60); expect(levelOfInv(p.inv)).toBe(2); expect(skillPoints(p.inv)).toBe(1);
    game.handle(p, { t: "skill", id: "aim" }); expect(p.inv.sk_aim).toBe(1); expect(skillPoints(p.inv)).toBe(0);
    game.handle(p, { t: "skill", id: "run" }); expect(p.inv.sk_run).toBeUndefined();                    // spent
    game.handle(p, { t: "skill", id: "nope" as string }); expect(skillPoints(p.inv)).toBe(0);
    p.inv.xp = 60 * 29 ** 2; expect(levelOfInv(p.inv)).toBe(30);
    p.inv.sk_aim = 10; p.inv.sk_tough = 10;
    const victim = new Player("v", "Victim", { head: "default", body: "default" }, fakeConn(), 0, 0, null);
    expect(game.dmgTo(p, victim, 100, true)).toBe(130);                 // +30 % with 10 aim
    victim.inv.sk_tough = 10; expect(game.dmgTo(p, victim, 100, true)).toBe(98);   // x1.3 x0.75
    expect(game.dmgTo(null, victim, 100, false)).toBe(75);
    expect(aimRoot(p.inv)).toBeCloseTo(0.5); expect(runSpeed({ sk_run: 10 })).toBeCloseTo(1.2);
  });

  it("daily reward grows with a login streak and resets after a missed day", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
    const { game, p } = make(); p.userId = "u1"; p.money = 0;
    const claim = () => { p.lastChat = 0; p.tokens = 40; game.handle(p, { t: "chat", text: "/daily" }); };
    claim(); expect(p.money).toBe(75);
    claim(); expect(p.money).toBe(75);                              // same day: nothing
    vi.setSystemTime(new Date("2026-12-04T12:00:00Z")); claim(); expect(p.money).toBe(75 + 100);
    vi.setSystemTime(new Date("2026-12-05T12:00:00Z")); claim(); expect(p.money).toBe(75 + 100 + 125);
    vi.setSystemTime(new Date("2026-12-08T12:00:00Z")); claim(); expect(p.money).toBe(75 + 100 + 125 + 75);   // missed days: back to day 1
  });

  it("water can be swum but not fought in, and cars stay out of it", () => {
    const { game, p } = make();
    const T = game.map.tile, wx = 50 * T + 24, wy = 82 * T + 24;      // the sea south of the beach
    expect(game.world.isWater(wx, wy)).toBe(true);
    at(p, wx, wy - 3 * T); p.lastMoveAt = Date.now() - 1000;
    game.handle(p, { t: "move", x: wx, y: wy - 3 * T + 20, dir: "south", anim: "walk", seq: 1 });
    expect(p.y).toBe(wy - 3 * T + 20);                                   // walking along the shore is normal
    at(p, wx, wy); p.weapons.push("pistol"); p.equipped = "pistol"; p.lastPunch = 0;
    game.handle(p, { t: "attack" });
    expect(p.lastPunch).toBe(0);                                         // no shooting from the water
    p.lastMoveAt = Date.now() - 1000;
    game.handle(p, { t: "move", x: wx, y: wy + 12, dir: "south", anim: "walk", seq: 2 });
    expect(p.y).toBe(wy + 12);                                           // swimming moves
    p.lastMoveAt = Date.now() - 100;
    game.handle(p, { t: "move", x: wx, y: wy + 12 + 120, dir: "south", anim: "run", seq: 3 });
    expect(p.y).toBe(wy + 12);                                           // but far too fast for swimming
  });

  it("plants the shooter after a shot: no walking until the weapon's root time is over, turning is allowed", () => {
    const { game, p } = make();
    at(p, map.spawns[0].x, map.spawns[0].y);
    const home = { x: p.x, y: p.y };
    p.weapons.push("shotgun"); p.equipped = "shotgun";
    game.handle(p, { t: "attack" });
    expect(p.rootUntil - Date.now()).toBeGreaterThan(300);
    p.lastMoveAt = Date.now() - 100;
    game.handle(p, { t: "move", x: home.x + 6, y: home.y, dir: "east", anim: "walk", seq: 1 });
    expect(p.x).toBe(home.x); expect(p.dir).toBe("east");
    p.rootUntil = 0; p.lastMoveAt = Date.now() - 100;
    game.handle(p, { t: "move", x: home.x + 6, y: home.y, dir: "east", anim: "walk", seq: 2 });
    expect(p.x).toBe(home.x + 6);
  });

  it("sells the new heads once, keeps them in the inventory and does not let anyone wear one they do not own", () => {
    const { game, p } = make();
    game.looks = { head: ["default", "braids", "buzz_beard"], body: ["default"] };
    at(p, clothes.x, clothes.y);
    p.lastEcon = 0; game.handle(p, { t: "outfit", shop: "self", look: { head: "buzz_beard", body: "default" } });
    expect(p.look.head).toBe("default");                                   // not owned: the free profile editor refuses
    p.money = 100; p.lastEcon = 0; game.handle(p, { t: "outfit", shop: clothes.id, look: { head: "buzz_beard", body: "default" } });
    expect(p.look.head).toBe("default"); expect(p.money).toBe(100);        // too poor
    p.money = 1000; p.lastEcon = 0; game.handle(p, { t: "outfit", shop: clothes.id, look: { head: "buzz_beard", body: "default" } });
    expect(p.look.head).toBe("buzz_beard"); expect(p.money).toBe(1000 - HEAD_PRICE); expect(p.inv.head_buzz_beard).toBe(1);
    p.lastEcon = 0; game.handle(p, { t: "outfit", shop: "self", look: { head: "default", body: "default" } });
    p.lastEcon = 0; game.handle(p, { t: "outfit", shop: "self", look: { head: "buzz_beard", body: "default" } });
    expect(p.look.head).toBe("buzz_beard"); expect(p.money).toBe(1000 - HEAD_PRICE);   // owned: free to wear again
  });
});

describe("map editor (admins only)", () => {
  const fresh = () => JSON.parse(JSON.stringify(map)) as MapData;
  const setup = (admin: boolean) => {
    const game = new Game(fresh(), meta, new FileStore("/tmp/urban-test-store4.json"));
    const c = fakeConn();
    const p = new Player("ed", "Builder", { head: "default", body: "default" }, c, map.spawns[0].x, map.spawns[0].y, null);
    p.admin = admin; game.join(p);
    let saved = 0; game.onMapChanged = () => saved++;
    return { game, c, p, saved: () => saved };
  };
  // a plain grass tile far from buildings: first tile of the north margin
  const tx = 5, ty = 0;

  it("rejects edits from normal players", () => {
    const { game, c, p, saved } = setup(false);
    const before = game.map.ground[ty * game.map.width + tx];
    game.handle(p, { t: "edit", ops: [{ k: "tile", x: tx, y: ty, name: "water1" }] });
    expect(game.map.ground[ty * game.map.width + tx]).toBe(before);
    expect(c.got.some((m) => m.t === "error")).toBe(true);
    expect(saved()).toBe(0);
  });

  it("applies admin tile and object edits, updates collision and broadcasts", () => {
    const { game, c, p, saved } = setup(true);
    game.handle(p, { t: "edit", ops: [{ k: "tile", x: tx, y: ty, name: "water1" }] });
    expect(game.map.palette[game.map.ground[ty * game.map.width + tx]]).toBe("water1");
    expect(game.world.isWater(tx * game.map.tile + 24, ty * game.map.tile + 24)).toBe(true);   // water is swimmable (not solid)
    const n = game.map.objects.length;
    game.handle(p, { t: "edit", ops: [{ k: "obj+", layer: "objects", type: "fountain", x: 600, y: 300 }] });
    expect(game.map.objects.length).toBe(n + 1);
    game.handle(p, { t: "edit", ops: [{ k: "obj-", layer: "objects", type: "fountain", x: 600, y: 300 }] });
    expect(game.map.objects.length).toBe(n);
    expect(c.got.filter((m) => m.t === "edit").length).toBe(3);
    expect(saved()).toBe(3);
  });

  it("protects buildings, doors and spawns and ignores junk", () => {
    const { game, p } = setup(true);
    const b = game.map.buildings[0], s = game.map.spawns[0];
    const T = game.map.tile;
    const sx = Math.floor(s.x / T), sy = Math.floor(s.y / T);
    const before = [...game.map.ground];
    game.handle(p, { t: "edit", ops: [
      { k: "tile", x: b.x + 1, y: b.y + 1, name: "water1" }, { k: "tile", x: sx, y: sy, name: "water1" },
      { k: "tile", x: -1, y: 0, name: "grass1" }, { k: "tile", x: 3, y: 3, name: "lava" } as never,
      { k: "obj+", layer: "objects", type: "nuke", x: 10, y: 10 } as never,
    ] });
    expect(game.map.ground).toEqual(before);
  });

  it("only accepts valid maps on import", () => {
    const { game, c, p } = setup(true);
    game.handle(p, { t: "mapload", map: { width: 3 } as never });
    expect(c.got.some((m) => m.t === "reload")).toBe(false);
    game.handle(p, { t: "mapload", map: fresh() });
    expect(c.got.some((m) => m.t === "reload")).toBe(true);
  });
});

describe("friends, blocks, PMs and gangs", () => {
  const setup = async () => {
    const file = `/tmp/urban-test-social-${Math.random().toString(36).slice(2)}.json`;
    const store = new FileStore(file); await store.init();
    const game = new Game(map, meta, store);
    const mk = async (name: string) => {
      const u = await store.createUser(name, "x", { head: "default", body: "default" });
      const c = fakeConn();
      const p = new Player(`p_${u.id}`, name, u.look, c, map.spawns[0].x, map.spawns[0].y, u.id);
      p.money = 1000; game.join(p); await new Promise((r) => setTimeout(r, 5));
      return { p, c, u };
    };
    const A = await mk("Ana"), B = await mk("Bob"), C = await mk("Cid");
    const s = (who: { p: Player }, m: ClientMsg) => game.social.handle(who.p, m);
    const last = (who: { c: ReturnType<typeof fakeConn> }) => [...who.c.got].reverse().find((m) => m.t === "social") as Extract<ServerMsg, { t: "social" }>;
    return { game, store, A, B, C, s, last };
  };

  it("friend request -> accept, with online status on both sides", async () => {
    const { A, B, s, last } = await setup();
    await s(A, { t: "friend", op: "add", name: "Bob" });
    expect(last(B).friends).toEqual([{ name: "Ana", online: true, status: "incoming" }]);
    expect(last(A).friends[0].status).toBe("outgoing");
    await s(B, { t: "friend", op: "accept", name: "Ana" });
    expect(last(A).friends[0]).toEqual({ name: "Bob", online: true, status: "friend" });
    await s(A, { t: "friend", op: "remove", name: "Bob" });
    expect(last(B).friends).toEqual([]);
  });

  it("blocking stops requests and private messages", async () => {
    const { A, B, s } = await setup();
    await s(B, { t: "friend", op: "block", name: "Ana" });
    await s(A, { t: "friend", op: "add", name: "Bob" });
    expect(B.c.got.some((m) => m.t === "social" && m.friends.length)).toBe(false);
    A.p.lastChat = 0;
    await s(A, { t: "pm", to: "Bob", text: "hi" });
    await new Promise((r) => setTimeout(r, 10));
    expect(B.c.got.some((m) => m.t === "pm")).toBe(false);
    await s(B, { t: "friend", op: "unblock", name: "Ana" });
    A.p.lastChat = 0;
    await s(A, { t: "pm", to: "Bob", text: "hi again" });
    await new Promise((r) => setTimeout(r, 10));
    expect(B.c.got.find((m) => m.t === "pm")).toEqual({ t: "pm", from: "Ana", to: "Bob", text: "hi again" });
  });

  it("gangs: create costs money, invite/accept, ranks, gang chat, leadership hand-over", async () => {
    const { A, B, C, s, last } = await setup();
    await s(A, { t: "gang", op: "create", name: "x", tag: "!!" });            // invalid
    expect(A.p.tag).toBeUndefined();
    await s(A, { t: "gang", op: "create", name: "Night Owls", tag: "owl" });
    expect(A.p.tag).toBe("OWL"); expect(A.p.money).toBe(500);
    await s(B, { t: "gang", op: "create", name: "night owls", tag: "NO" });   // name taken
    expect(B.p.tag).toBeUndefined();
    await s(B, { t: "gang", op: "invite", name: "Cid" });                     // not in a gang
    await s(A, { t: "gang", op: "invite", name: "Bob" });
    expect(last(B).invite).toEqual({ gang: "Night Owls", tag: "OWL", from: "Ana" });
    await s(B, { t: "gang", op: "accept" });
    expect(B.p.tag).toBe("OWL");
    expect(last(A).gang!.members.map((m) => m.name)).toEqual(["Ana", "Bob"]);
    await s(B, { t: "gang", op: "invite", name: "Cid" });                     // members can't invite
    expect(last(C).invite).toBeNull();
    await s(A, { t: "gang", op: "promote", name: "Bob" });
    expect(last(B).gang!.rank).toBe("officer");
    await s(B, { t: "gang", op: "kick", name: "Ana" });                       // officer can't kick leader
    expect(last(A).gang).not.toBeNull();
    B.p.lastChat = 0; C.p.lastChat = 0;
    await s(B, { t: "gchat", text: "meet at HQ" });
    expect(A.c.got.some((m) => m.t === "gchat" && m.text === "meet at HQ")).toBe(true);
    expect(C.c.got.some((m) => m.t === "gchat")).toBe(false);
    await s(A, { t: "gang", op: "leave" });                                   // leader leaves -> officer takes over
    expect(last(B).gang!.rank).toBe("leader");
    expect(A.p.tag).toBeUndefined();
    expect(B.p.snap().tag).toBe("OWL");
  });

  it("guests can't use friends or gangs", async () => {
    const game = new Game(map, meta, new FileStore("/tmp/urban-test-social-guest.json"));
    const c = fakeConn();
    const g = new Player("g1", "Guest1", { head: "default", body: "default" }, c, map.spawns[0].x, map.spawns[0].y, null);
    game.join(g);
    await game.social.handle(g, { t: "gang", op: "create", name: "Guests", tag: "GST" });
    expect(g.tag).toBeUndefined();
    expect(c.got.some((m) => m.t === "notice" && /account/.test(m.text))).toBe(true);
  });
});


describe("staff powers", () => {
  it("rejects staff commands from players and clamps admin changes", () => {
    const game=new Game(map,meta,new FileStore("/tmp/urban-admin-test.json"));
    const c=fakeConn(), spawn=map.spawns[0];
    const p=new Player("stafftest","StaffTest",{head:"default",body:"default"},c,spawn.x,spawn.y,null);
    game.join(p); game.handle(p,{t:"chat",text:"/noclip"});
    expect(p.noclip).toBe(false);
    p.admin=true; p.lastChat=0; game.handle(p,{t:"chat",text:"/noclip"});
    expect(p.noclip).toBe(true);
    p.lastChat=0; game.handle(p,{t:"chat",text:"/speed 999"}); expect(p.adminSpeed).toBe(4);
    p.lastChat=0; game.handle(p,{t:"chat",text:"/size 0.01"}); expect(p.adminScale).toBe(0.35);
    p.lastChat=0; game.handle(p,{t:"chat",text:"/normal"});
    expect(p.noclip).toBe(false); expect(p.adminSpeed).toBe(1); expect(p.adminScale).toBe(0.72);
  });

  it("Remote Control: only admins get the list/log, PM, say and warp; actions are logged", () => {
    const game=new Game(map,meta,new FileStore("/tmp/urban-rc-test.json")), spawn=map.spawns[0];
    const ca=fakeConn(), cb=fakeConn();
    const adm=new Player("rcadm","RcAdmin",{head:"default",body:"default"},ca,spawn.x,spawn.y,null);
    const vic=new Player("rcvic","RcVictim",{head:"default",body:"default"},cb,spawn.x,spawn.y,null);
    game.join(adm); game.join(vic);
    const sent=(c:any)=>c.got as any[];
    const say=(p:Player,t:string)=>{ p.lastChat=0; game.handle(p,{t:"chat",text:t}); };
    say(vic,"/rc list"); expect(sent(cb).some((m)=>m.t==="rcplayers")).toBe(false);          // players cannot use it
    adm.admin=true;
    say(adm,"/rc list"); const list=sent(ca).filter((m)=>m.t==="rcplayers").pop();
    expect(list.list.map((r:any)=>r.name).sort()).toEqual(["RcAdmin","RcVictim"]); expect(list.stats.players).toBe(2);
    say(adm,"/rc pm RcVictim hola"); expect(sent(cb).some((m)=>m.t==="notice" && /hola/.test(m.text))).toBe(true);
    say(adm,"/rc warp RcVictim 400 400"); expect(Math.hypot(vic.x-400,vic.y-400)).toBeLessThan(130);
    say(adm,"/mute RcVictim 5"); say(adm,"/rc log");
    const log=sent(ca).filter((m)=>m.t==="rclog" && !m.add).pop().entries.map((e:any)=>e.text).join("\n");
    expect(log).toMatch(/RcVictim entered/); expect(log).toMatch(/RcAdmin: \/mute RcVictim 5/); expect(log).toMatch(/RcAdmin → RcVictim: hola/);
    expect(sent(cb).some((m)=>m.t==="rclog")).toBe(false);                                   // the log never reaches players
  });
});

describe("admin panel powers and weapon shop", () => {
  const mk = (admin: boolean, name: string, x?: number, y?: number) => {
    const spawn = map.spawns[0], c = fakeConn();
    const p = new Player(name, name, { head: "default", body: "default" }, c, x ?? spawn.x, y ?? spawn.y, null);
    p.admin = admin; return { p, c };
  };
  const cmd = (g: Game, p: Player, text: string) => { p.lastChat = 0; g.handle(p, { t: "chat", text }); };

  it("god mode, give, kick and quick-fire commands work for admins only", () => {
    const g = new Game(map, meta, new FileStore("/tmp/urban-admin2.json"));
    const A = mk(true, "Boss"), B = mk(false, "Victim");
    g.join(A.p); g.join(B.p);
    cmd(g, B.p, "/god"); expect(B.p.god).toBe(false);
    cmd(g, A.p, "/god"); expect(A.p.god).toBe(true);
    cmd(g, A.p, "/give Victim 500"); expect(B.p.money).toBeGreaterThanOrEqual(500);
    A.p.lastChat = 0; g.handle(A.p, { t: "chat", text: "/speed 2" }); A.p.lastChat = Date.now() - 100; g.handle(A.p, { t: "chat", text: "/speed 3" });
    expect(A.p.adminSpeed).toBe(3);                          // admin commands are not rate-limited like chat
    cmd(g, A.p, "/players"); expect(A.c.got.some((m) => m.t === "adminplayers")).toBe(true);
    cmd(g, B.p, "/kick Boss"); expect(A.c.got.some((m) => m.t === "error" && m.code === "kicked")).toBe(false);
    cmd(g, A.p, "/kick Victim"); expect(B.c.got.some((m) => m.t === "error" && m.code === "kicked")).toBe(true);
  });

  it("buys weapons only next to the Gun Shop counter", () => {
    const g = new Game(map, meta, new FileStore("/tmp/urban-weapons.json"));
    const shop = map.shops!.find((s) => s.kind === "weapons")!;
    const far = mk(false, "Far"), near = mk(false, "Near", shop.x, shop.y);
    far.p.money = near.p.money = 1000; g.join(far.p); g.join(near.p);
    g.handle(far.p, { t: "weapon", op: "buy", id: "bat" }); expect(far.p.weapons).not.toContain("bat");
    g.handle(near.p, { t: "weapon", op: "buy", id: "bat" }); expect(near.p.weapons).toContain("bat"); expect(near.p.money).toBe(880);
    g.handle(near.p, { t: "weapon", op: "equip", id: "bat" }); expect(near.p.equipped).toBe("bat");
    g.handle(near.p, { t: "weapon", op: "equip", id: "rifle" }); expect(near.p.equipped).toBe("bat");   // not owned
  });

  it("editing your own look is free and validated", () => {
    const g = new Game(map, meta, new FileStore("/tmp/urban-look.json"));
    g.looks = { head: ["default", "braids"], body: ["default"] };
    const A = mk(false, "Stylist"); A.p.money = 5; g.join(A.p);
    g.handle(A.p, { t: "outfit", shop: "self", look: { head: "braids", body: "default" } });
    expect(A.p.look.head).toBe("braids"); expect(A.p.money).toBe(5);
    A.p.lastEcon = 0; g.handle(A.p, { t: "outfit", shop: "self", look: { head: "nope", body: "default" } });
    expect(A.p.look.head).toBe("braids");
  });
});

describe("player homes", () => {
  const T = map.tile;
  const mkHome = async (name: string) => {
    const g = new Game(map, meta, new FileStore(`/tmp/urban-home-${name}.json`));
    const c = fakeConn(), spawn = map.spawns[0];
    const p = new Player(`u_${name}`, name, { head: "default", body: "default" }, c, spawn.x, spawn.y, `u_${name}`);
    p.money = 1000; g.join(p); return { g, p, c };
  };
  it("the housing region exists and is empty before anyone builds", () => {
    expect(map.housing).toBeTruthy(); expect(map.doors.filter((d) => d.id.startsWith("home_exit_")).length).toBe(48);
    expect(map.housing!.x0).toBeGreaterThan(100);
  });
  it("guests cannot own a home; accounts build one for free and are teleported in", async () => {
    const { g, p, c } = await mkHome("Homer");
    const guestConn = fakeConn(); const guest = new Player("gg", "Guesty", { head: "default", body: "default" }, guestConn, map.spawns[0].x, map.spawns[0].y, null);
    g.join(guest); g.handle(guest, { t: "home", op: "create", type: "studio", style: "warm" }); expect(guest.home).toBeNull();
    g.handle(p, { t: "home", op: "create", type: "studio", style: "warm" });
    expect(p.home).toMatchObject({ plot: 0, type: "studio", style: "warm" });
    expect(plotAt(g.map, p.x, p.y)).toBe(0); expect(g.world.playerBlocked(p.x, p.y)).toBe(false);
    expect(p.money).toBe(1000);
    expect(c.got.some((m) => m.t === "home" && m.home?.type === "studio")).toBe(true);
    expect(g.inSafeZone(p.x, p.y)).toBe(true);
  });
  it("furniture only inside your own house, validated, removable; other players never see you inside", async () => {
    const { g, p } = await mkHome("Decor");
    g.handle(p, { t: "home", op: "create", type: "studio", style: "marble" });
    const L = houseLayout(g.map.housing!, 0, houseType("studio")!);
    const before = furnitureIn(g.map, 0).length;
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "add", type: "sofa", tx: L.floor.x0 + 2, ty: L.floor.y0 + 2 });
    expect(furnitureIn(g.map, 0).length).toBe(before + 1);
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "add", type: "sofa", tx: L.hx - 3, ty: L.floor.y0 });        // outside the walls
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "add", type: "safe_not_listed", tx: L.floor.x0, ty: L.floor.y0 });
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "add", type: "tree_green", tx: L.floor.x0, ty: L.floor.y0 });  // not furniture
    expect(furnitureIn(g.map, 0).length).toBe(before + 1);
    const o = furnitureIn(g.map, 0).find((f) => f.type === "sofa")!;
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "remove", type: "sofa", x: o.x, y: o.y });
    expect(furnitureIn(g.map, 0).length).toBe(before);
    // somebody outside cannot decorate your plot
    const other = fakeConn(), o2 = new Player("x2", "Other", { head: "default", body: "default" }, other, map.spawns[0].x, map.spawns[0].y, "x2");
    g.join(o2); o2.home = { plot: 0, type: "studio", style: "warm" };
    o2.lastEcon = 0; g.handle(o2, { t: "decor", op: "add", type: "sofa", tx: L.floor.x0, ty: L.floor.y0 });
    expect(furnitureIn(g.map, 0).length).toBe(before);
  });
  it("changing house type costs $250 and keeps furniture that still fits; style change is free", async () => {
    const { g, p } = await mkHome("Mover");
    g.handle(p, { t: "home", op: "create", type: "villa", style: "warm" });
    let L = houseLayout(g.map.housing!, 0, houseType("villa")!);
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "add", type: "bed_double", tx: L.gx - 4, ty: L.floor.y1 });                          // centre of the back: fits every house
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "add", type: "sofa", tx: L.floor.x1 - 1, ty: L.floor.y1 });                    // far corner: lost in a small house
    expect(furnitureIn(g.map, 0).map((f) => f.type).sort()).toEqual(["bed_double", "sofa"]);
    p.lastEcon = 0; g.handle(p, { t: "home", op: "style", style: "navy" }); expect(p.money).toBe(1000 - 80 - 60); expect(p.home!.style).toBe("navy");
    p.lastEcon = 0; g.handle(p, { t: "home", op: "change", type: "studio" });
    expect(p.money).toBe(860 - 250); expect(p.home!.type).toBe("studio");
    expect(furnitureIn(g.map, 0).map((f) => f.type)).toEqual(["bed_double"]);
    expect(g.world.playerBlocked(p.x, p.y)).toBe(false);
    p.money = 10; p.lastEcon = 0; g.handle(p, { t: "home", op: "change", type: "mansion" }); expect(p.home!.type).toBe("studio");
  });
  it("leaving through the exit door returns to where you were; plots are private spaces", async () => {
    const { g, p } = await mkHome("Leaver");
    const start = { x: p.x, y: p.y };
    g.handle(p, { t: "home", op: "create", type: "apartment", style: "walnut" });
    const outsider = new Player("out", "Outsider", { head: "default", body: "default" }, fakeConn(), start.x, start.y, "out"); g.join(outsider);
    const door = g.map.doors.find((d) => d.id === "home_exit_0")!;
    p.x = door.rect.x + 20; p.y = door.rect.y + 5; p.lastEcon = 0;
    g.handle(p, { t: "door", id: "home_exit_0" });
    expect(plotAt(g.map, p.x, p.y)).toBe(-1); expect(yardAt(g.map, p.x, p.y)).toBe(0); expect(g.world.playerBlocked(p.x, p.y)).toBe(false);   // the yard in front of the door
    const gate = g.map.doors.find((d) => d.id === "home_gate_0")!;
    p.x = gate.rect.x + 20; p.y = gate.rect.y + 5; p.lastEcon = 0;
    g.handle(p, { t: "door", id: "home_gate_0" });
    expect(Math.round(p.x)).toBe(Math.round(start.x)); expect(homeAreaAt(g.map, p.x, p.y)).toBe(-1);
  });
  it("a home has an exterior building and a wooden floor whatever the interior; changing the model swaps the building", async () => {
    const { g, p } = await mkHome("Exterior");
    g.handle(p, { t: "home", op: "create", type: "villa", style: "luxury" });
    expect(g.map.buildings.some((b) => b.id === "home_0_villa")).toBe(true);
    const L = houseLayout(g.map.housing!, 0, houseType("villa")!);
    expect(g.map.palette[g.map.ground[L.floor.y0 * g.map.width + L.floor.x0]]).toBe("fl_oak");
    p.lastEcon = 0; g.handle(p, { t: "home", op: "change", type: "studio" });
    expect(g.map.buildings.filter((b) => b.id.startsWith("home_0_")).map((b) => b.id)).toEqual(["home_0_studio"]);
    const f = yardEntry(g.map, 0); expect(g.world.playerBlocked(f.x, f.y)).toBe(false);
    p.lastEcon = 0; g.handle(p, { t: "home", op: "leave" }); expect(homeAreaAt(g.map, p.x, p.y)).toBe(-1);
  });
  it("furniture costs money, removing it gives half back; friends can visit, strangers cannot", async () => {
    const { g, p } = await mkHome("Buyer");
    g.handle(p, { t: "home", op: "create", type: "studio", style: "warm" });
    const L = houseLayout(g.map.housing!, 0, houseType("studio")!), n0 = furnitureIn(g.map, 0).length;
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "add", type: "sofa", tx: L.floor.x0 + 2, ty: L.floor.y0 + 2 });
    expect(p.money).toBe(1000 - furniturePrice("sofa"));
    const o = furnitureIn(g.map, 0).find((f) => f.type === "sofa")!;
    p.lastEcon = 0; g.handle(p, { t: "decor", op: "remove", type: "sofa", x: o.x, y: o.y });
    expect(p.money).toBe(1000 - furniturePrice("sofa") / 2);
    p.money = 5; p.lastEcon = 0; g.handle(p, { t: "decor", op: "add", type: "bed_double", tx: L.gx, ty: L.floor.y1 });
    expect(furnitureIn(g.map, 0).length).toBe(n0); expect(p.money).toBe(5);
    // visits
    const vc = fakeConn(), v = new Player("u_vis", "Visitor", { head: "default", body: "default" }, vc, map.spawns[0].x, map.spawns[0].y, "u_vis");
    g.join(v);
    v.lastEcon = 0; g.handle(v, { t: "home", op: "visit", name: "Buyer" }); await new Promise((r) => setTimeout(r, 20));
    expect(plotAt(g.map, v.x, v.y)).toBe(-1);
    await g.store.setFriend("u_vis", "u_Buyer", true);
    v.lastEcon = 0; g.handle(v, { t: "home", op: "visit", name: "buyer" }); await new Promise((r) => setTimeout(r, 20));
    expect(yardAt(g.map, v.x, v.y)).toBe(0);                                   // visitors arrive in the yard
    const door = g.map.doors.find((d) => d.id === "home_door_0")!; v.x = door.rect.x + 30; v.y = door.rect.y + 4; v.lastEcon = 0;
    g.handle(v, { t: "door", id: "home_door_0" }); expect(plotAt(g.map, v.x, v.y)).toBe(0);
    // the visitor cannot decorate the friend's home
    v.lastEcon = 0; g.handle(v, { t: "decor", op: "add", type: "sofa", tx: L.floor.x0 + 2, ty: L.floor.y0 + 2 });
    expect(furnitureIn(g.map, 0).length).toBe(n0);
  });
  it("every furniture id exists in the object metadata", () => {
    for (const id of FURNITURE_IDS) expect(meta.objects[id], id).toBeTruthy();
  });
});

describe("hats, PK rewards and status", () => {
  const mkP = (name: string, kind: string) => {
    const g = new Game(map, meta, new FileStore(`/tmp/urban-hat-${name}.json`));
    const shop = map.shops!.find((s) => s.kind === kind)!;
    const c = fakeConn(), p = new Player(`u_${name}`, name, { head: "default", body: "default" }, c, shop.x, shop.y, `u_${name}`);
    g.join(p); return { g, p, c };
  };
  it("maps saved before the new shops get them grafted in from the generated city", () => {
    const old = structuredClone(map);
    old.shops = old.shops!.filter((s) => s.kind !== "hats" && s.kind !== "pk");
    const hatDoor = old.doors.find((d) => d.label === "Hat Shop")!; hatDoor.label = "Warehouse";
    old.labels.find((l) => l.text === "Hat Shop")!.text = "Warehouse";
    expect(graftNewShops(old, map).sort()).toEqual(["Hat Shop", "PK Rewards"]);
    expect(old.doors.find((d) => d.id === hatDoor.id)!.label).toBe("Hat Shop");
    expect(old.labels.some((l) => l.text === "Warehouse")).toBe(false);
    expect(graftNewShops(old, map)).toEqual([]);
  });
  it("the city has a Hat Shop and PK Rewards", () => {
    expect(map.shops!.some((s) => s.kind === "hats" && s.title === "Hat Shop")).toBe(true);
    expect(map.shops!.some((s) => s.kind === "pk" && s.title === "PK Rewards")).toBe(true);
  });
  it("the cap is bought at the Hat Shop and can be worn or taken off", () => {
    const { g, p } = mkP("Capper", "hats");
    p.money = 100; g.handle(p, { t: "hat", op: "buy", id: "cap" }); expect(p.inv.hat_cap).toBeFalsy();
    p.money = 200; p.lastEcon = 0; g.handle(p, { t: "hat", op: "buy", id: "cap" });
    expect(p.inv.hat_cap).toBe(1); expect(p.money).toBe(50); expect(p.look.hat).toBe("cap");
    p.lastEcon = 0; g.handle(p, { t: "hat", op: "wear", id: "" }); expect(p.look.hat).toBeUndefined();
    p.lastEcon = 0; g.handle(p, { t: "hat", op: "wear", id: "cap" }); expect(p.look.hat).toBe("cap");
    p.money = 99999; p.lastEcon = 0; g.handle(p, { t: "hat", op: "buy", id: "gasmask" }); expect(p.inv.hat_gasmask).toBeFalsy();   // not for sale
    p.lastEcon = 0; g.handle(p, { t: "hat", op: "wear", id: "reaper" }); expect(p.look.hat).toBe("cap");                        // not owned
    p.lastEcon = 0; g.handle(p, { t: "outfit", shop: "self", look: { head: "default", body: "default", hat: "reaper" } }); expect(p.look.hat).toBeUndefined();
  });
  it("PK hats need 50,000 / 100,000 knockouts and must be claimed at PK Rewards", () => {
    const { g, p } = mkP("Killer", "pk");
    p.kills = 49_999; g.handle(p, { t: "hat", op: "claim", id: "gasmask" }); expect(p.inv.hat_gasmask).toBeFalsy();
    p.kills = 50_000; p.lastEcon = 0; g.handle(p, { t: "hat", op: "claim", id: "gasmask" }); expect(p.inv.hat_gasmask).toBe(1);
    p.lastEcon = 0; g.handle(p, { t: "hat", op: "claim", id: "reaper" }); expect(p.inv.hat_reaper).toBeFalsy();
    p.kills = 100_000; p.x += 5000; p.lastEcon = 0; g.handle(p, { t: "hat", op: "claim", id: "reaper" }); expect(p.inv.hat_reaper).toBeFalsy();  // too far
    const shop = map.shops!.find((s) => s.kind === "pk")!; p.x = shop.x; p.y = shop.y;
    p.lastEcon = 0; g.handle(p, { t: "hat", op: "claim", id: "reaper" }); expect(p.inv.hat_reaper).toBe(1); expect(p.look.hat).toBe("reaper");
  });
  it("status is trimmed, capped and shown on the profile", async () => {
    const { g, p, c } = mkP("Talker", "hats");
    g.handle(p, { t: "status", text: "  hello\u0007 city " + "x".repeat(200) });
    expect(p.status.slice(0, 12)).toBe("hello city x"); expect(p.status.length).toBeLessThanOrEqual(STATUS_MAX);
    p.lastEcon = 0; g.handle(p, { t: "profile", id: p.id }); await new Promise((r) => setTimeout(r, 20));
    expect(c.got.some((m) => m.t === "profile" && m.profile.status === p.status)).toBe(true);
  });
});

describe("travelling bullets", () => {
  const setup=()=>{
    const game=new Game(map,meta,new FileStore(`/tmp/urban-bullets-${Math.random()}.json`));
    const z=map.zones.find(z=>z.name==="Industrial Zone")!;
    let x=0,y=0;
    outer: for(let py=z.y;py<z.y+z.h;py+=12) for(let px=z.x;px<z.x+z.w-180;px+=12){
      if(Array.from({length:18},(_,i)=>game.world.playerBlocked(px+i*10,py)).some(Boolean)) continue;
      x=px;y=py;break outer;
    }
    expect(x).toBeGreaterThan(0);
    const ca=fakeConn(), cb=fakeConn();
    const a=new Player("shooter","Shooter",{head:"default",body:"default"},ca,x,y,null);
    const b=new Player("target","Target",{head:"default",body:"default"},cb,x+120,y,null);
    game.join(a);game.join(b);a.equipped="pistol";a.weapons.push("pistol");a.ammo.pistol=12;a.dir="east";
    const tick=()=> (game as unknown as {tickBullets():void}).tickBullets();
    return {game,a,b,tick};
  };
  it("deals damage after travelling to a target, never at trigger time",()=>{
    const {game,a,b,tick}=setup();game.handle(a,{t:"attack"});expect(b.hp).toBe(50);
    for(let i=0;i<10;i++)tick();expect(b.hp).toBe(43);
  });
  it("removes a disconnected shooter's bullets and broadcasts their removal",()=>{
    const {game,a,b,tick}=setup();
    const events:ServerMsg[]=[];b.conn={send:m=>events.push(m),close:()=>{}};
    game.handle(a,{t:"attack"}); game.leave(a.id);
    expect(events.some(m=>m.t==="impact")).toBe(true);
    for(let i=0;i<20;i++)tick();expect(b.hp).toBe(50);
  });
  it("lets a target dodge before the projectile arrives",()=>{
    const {game,a,b,tick}=setup();game.handle(a,{t:"attack"});b.y+=50;
    for(let i=0;i<30;i++)tick();expect(b.hp).toBe(50);
  });
});

describe("fighting NPCs and admin powers", () => {
  const mk = () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-mobs-${Date.now()}-${Math.random()}.json`));
    const zone = map.zones.find((z) => z.name === "Industrial Zone")!;
    const c = fakeConn();
    const p = new Player("pm", "Mobber", { head: "default", body: "default" }, c, zone.x + 5 * map.tile, zone.y + 11 * map.tile, null);
    game.join(p); game.mobs.spawnAll();
    return { game, p, c };
  };
  it("spawns the camps and pays money + npcKills for a kill, shown in the profile", () => {
    const { game, p, c } = mk();
    expect(game.mobs.count()).toBeGreaterThan(10);
    const m = [...game.mobs.mobs.values()][0];
    const before = p.money; p.x = m.x; p.y = m.y;      // the fighters live in the Combat Zone, far from the city
    game.mobs.damage(p, m, 9999);
    expect(p.npcKills).toBe(1);
    expect(p.money).toBeGreaterThan(before);
    expect(c.got.some((x) => x.t === "mobdie")).toBe(true);
    game.mobs.damage(p, m, 9999);              // already dead: no double reward
    expect(p.npcKills).toBe(1);
    game.handle(p, { t: "profile", id: "pm" });
    return new Promise<void>((done) => setTimeout(() => {
      const pr = c.got.find((x) => x.t === "profile") as Extract<ServerMsg, { t: "profile" }> | undefined;
      expect(pr?.profile.npcKills).toBe(1); game.leave(p.id); done();
    }, 0));
  });
  it("the street fighters live only in the Combat Zone, not in the city", () => {
    const { game } = mk();
    const z = game.map.zones.find((q) => q.name === "Combat Zone")!;
    expect(z).toBeTruthy();
    expect([...game.mobs.mobs.values()].filter((m) => m.kind !== "civilian").length).toBeGreaterThan(10);
    for (const m of game.mobs.mobs.values()) if (m.kind !== "civilian") expect(m.x >= z.x && m.x <= z.x + z.w && m.y >= z.y && m.y <= z.y + z.h).toBe(true);
    const inn = game.map.doors.find((d) => d.id === "combat_in")!, out = game.map.doors.find((d) => d.id === "combat_out")!;
    expect(inn.to.x).toBeGreaterThan(z.x); expect(out.to.x).toBeLessThan(z.x);          // in and back out
    expect(game.world.playerBlocked(inn.to.x, inn.to.y)).toBe(false); expect(game.world.playerBlocked(out.to.x, out.to.y)).toBe(false);
  });
  it("admin commands for fighters work and normal players cannot use them", () => {
    const { game, p } = mk();
    p.lastChat = 0; game.handle(p, { t: "chat", text: "/mobs clear" });
    expect(game.mobs.count()).toBeGreaterThan(10);  // not admin: ignored
    p.admin = true;
    p.lastChat = 0; game.handle(p, { t: "chat", text: "/mobs clear" });
    expect(game.mobs.count()).toBe(0);
    p.lastChat = 0; game.handle(p, { t: "chat", text: "/mobs respawn" });
    expect(game.mobs.count()).toBeGreaterThan(10);
    p.lastChat = 0; game.handle(p, { t: "chat", text: "/mobs clear" });
    p.lastChat = 0; game.handle(p, { t: "chat", text: "/mob boss" });
    expect(game.mobs.count()).toBe(1);
    p.lastChat = 0; game.handle(p, { t: "chat", text: "/npckills 5" });
    expect(p.npcKills).toBe(5);
    game.leave(p.id);
  });
});

describe("drivable cars", () => {
  const dealer = () => map.shops!.find((s) => s.kind === "cars")!;
  const mk = () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-cars-${Date.now()}-${Math.random()}.json`));
    const d = dealer(), ca = fakeConn(), cb = fakeConn();
    const a = new Player("ca", "Driver", { head: "default", body: "default" }, ca, d.x, d.y + 30, null);
    const b = new Player("cb", "Rider", { head: "default", body: "default" }, cb, d.x + 30, d.y + 30, null);
    game.join(a); game.join(b);
    return { game, a, b, ca, cb };
  };
  const car = (game: Game, p: Player, op: "buy" | "take" | "park" | "enter" | "exit", id?: string) => { p.tokens = 40; game.handle(p, { t: "car", op, id }); };
  it("the map has a dealership and cars are bought there with money", () => {
    const { game, a } = mk();
    a.money = 1000; car(game, a, "buy", "hatch");
    expect(a.inv.car_hatch).toBeUndefined();               // costs $1500
    a.money = 2000; car(game, a, "buy", "hatch");
    expect(a.inv.car_hatch).toBe(1); expect(a.money).toBe(500);
    a.x += 4000; a.y += 400; a.money = 99999; car(game, a, "buy", "sedan");
    expect(a.inv.car_sedan).toBeUndefined();               // not at the dealership
  });
  it("take out, drive faster than a runner, carry a passenger, and park", () => {
    const { game, a, b } = mk();
    const sp = map.spawns[0]; a.x = sp.x; a.y = sp.y; b.x = sp.x + 30; b.y = sp.y; a.inv.car_hatch = 1; car(game, a, "take", "hatch");
    const c = game.cars.cars.get(a.id)!; expect(c).toBeTruthy();
    a.x = c.x - 30; a.y = c.y; b.x = c.x + 30; b.y = c.y;
    car(game, b, "enter");                                   // nobody drives yet and b is not the owner
    expect(b.carOf).toBeNull();
    car(game, a, "enter"); expect(game.cars.role(a)).toBe("driver");
    car(game, b, "enter"); expect(game.cars.role(b)).toBe("passenger");
    // a runner may do ~200 px/s; the hatch 280: ask for 0.2 s * 270 px/s
    let x = a.x, ok = 0; const open = (px: number) => !game.world.playerBlocked(px, a.y);
    a.lastMoveAt = Date.now() - 200;
    const nx = x + 54; if (open(nx)) { game.handle(a, { t: "move", x: nx, y: a.y, dir: "east", anim: "run", seq: 1 } as never); ok = a.x === nx ? 1 : 0; }
    if (open(x + 54)) expect(ok).toBe(1);
    expect(c.x).toBe(a.x);
    game.cars.tick(0.1); expect(b.x).toBe(a.x);             // the passenger rides along
    game.handle(a, { t: "buy", shop: "x", item: "coffee", qty: 1 } as never);   // other actions are refused while driving
    car(game, a, "exit"); expect(a.carOf).toBeNull(); expect(b.carOf).toBeNull();
    car(game, a, "park"); expect(game.cars.cars.size).toBe(0);
  });
  it("a fast car hurts people and fighters and wrecks itself eventually", () => {
    const { game, a, b } = mk();
    const z = map.zones.find((q) => q.name === "Industrial Zone")!, sp = { x: z.x + 5 * map.tile, y: z.y + 11 * map.tile }; a.x = sp.x; a.y = sp.y; b.x = sp.x + 30; b.y = sp.y; a.inv.car_hatch = 1; car(game, a, "take", "hatch");
    const c = game.cars.cars.get(a.id)!;
    a.x = c.x; a.y = c.y; car(game, a, "enter");
    b.x = c.x + 10; b.y = c.y; b.hp = 50;
    game.mobs.spawnAll();
    c.lx = c.x - 60;                                        // moved 60 px in the last 0.1 s = 600 px/s
    // b stands in a safe zone near the dealer? only hurt when not safe
    const safe = game.inSafeZone(b.x, b.y);
    game.cars.tick(0.1);
    expect(safe).toBe(false); expect(b.hp).toBeLessThan(50);
  });
});

describe("armory", () => {
  it("sells the new guns only at the Armory, not at the Gun Shop", () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-armory-${Date.now()}-${Math.random()}.json`));
    const arm = map.shops!.find((s) => s.kind === "armory")!, gun = map.shops!.find((s) => s.kind === "weapons")!;
    const p = new Player("pa", "Buyer", { head: "default", body: "default" }, fakeConn(), gun.x, gun.y + 20, null);
    game.join(p); p.money = 99999;
    game.handle(p, { t: "weapon", op: "buy", id: "plasma" });
    expect(p.weapons).not.toContain("plasma");               // wrong shop
    p.x = arm.x; p.y = arm.y + 20; p.tokens = 40;
    game.handle(p, { t: "weapon", op: "buy", id: "plasma" });
    expect(p.weapons).toContain("plasma"); expect(p.money).toBe(99999 - 5500);
    p.x = gun.x; p.y = gun.y + 20; game.handle(p, { t: "weapon", op: "buy", id: "pistol" });
    expect(p.weapons).toContain("pistol");
    game.leave(p.id);
  });
});

describe("gang raids", () => {
  it("a raid spawns a pack with a boss, pays triple, and ends when everybody is beaten", () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-raid-${Date.now()}-${Math.random()}.json`));
    const zone = map.zones.find((z) => z.name === "Industrial Zone")!;
    const c = fakeConn(), p = new Player("pr", "Raider", { head: "default", body: "default" }, c, zone.x + 5 * map.tile, zone.y + 11 * map.tile, null);
    game.join(p); game.mobs.clear();
    expect(game.mobs.startRaid("Industrial Zone")).toBe("Industrial Zone");
    expect(game.mobs.startRaid()).toBeNull();                        // one at a time
    const raiders = [...game.mobs.mobs.values()].filter((m) => (m as { raid?: number }).raid);
    expect(raiders.length).toBe(7); expect(raiders.some((m) => m.kind === "boss")).toBe(true);
    const before = p.money; game.mobs.damage(p, raiders[0], 9999);
    expect(p.money - before).toBeGreaterThanOrEqual(8 * 3);          // thug minimum 8, x3
    for (const m of raiders.slice(1)) game.mobs.damage(p, m, 9999);
    game.mobs.tick(0.1);
    expect(game.mobs.raidZone).toBeNull();
    expect(game.mobs.count()).toBe(0);                               // raiders are gone, they do not respawn
    expect(c.got.some((m) => m.t === "notice" && /raid/i.test((m as { text: string }).text))).toBe(true);
    game.leave(p.id);
  });
});

describe("gang turf and base hours", () => {
  const mk = async () => {
    const store = new FileStore(`/tmp/urban-turf-${Date.now()}-${Math.random()}.json`); await store.init();
    const user = await store.createUser("Boss", "hash", { head: "default", body: "default" });
    const gang = await store.createGang("Turf Kings", "TURF", user.id);
    const game = new Game(map, meta, store); await game.initializeBase();
    return { store, user, gang, game };
  };
  it("50 safe hits claim the district, then collect tax and hold time", async () => {
    const { user, gang, game } = await mk(), c = fakeConn();
    const t = game.turf; t.list();
    const flag = { x: map.spawns[0].x, y: map.spawns[0].y }; t.points.set("Eastside", flag);   // only one real base now: a synthetic district flag keeps the district rules covered
    const p = new Player("boss", user.name, user.look, c, flag.x, flag.y, user.id); game.join(p);
    p.gangId = gang.id; p.tag = "TURF"; p.money = 0;
    for (let i = 0; i < 19; i++) t.tick();
    expect(t.owners.Eastside).toBeUndefined();
    for(let i=0;i<50;i++)t.hit("Eastside",p,new Set());
    expect(t.owners.Eastside).toMatchObject({ gangId: gang.id, tag: "TURF" });
    for (let i = 0; i < 5; i++) t.tick();
    const rank = t.ranking(); expect(rank[0]).toMatchObject({ tag: "TURF", turfs: 1 });
    expect(rank[0].turfMs).toBeGreaterThanOrEqual(5000);
    (t as unknown as { lastTax: number }).lastTax = 0; t.tick();
    expect(p.money).toBe(40);
    expect(c.got.some((m) => m.t === "turfs")).toBe(true);
  });
  it("a contested flag does not move, and the base counts hours for its owner", async () => {
    const { user, gang, game } = await mk(), a = fakeConn(), b = fakeConn();
    const t = game.turf, flag = { x: map.spawns[1].x, y: map.spawns[1].y }; t.list(); t.points.set("Skatepark", flag);
    const p = new Player("p1", user.name, user.look, a, flag.x, flag.y, user.id), q = new Player("p2", "Rival", { head: "default", body: "default" }, b, flag.x, flag.y, null);
    game.join(p); game.join(q); p.gangId = gang.id; p.tag = "TURF"; q.gangId = "other"; q.tag = "OTH";
    for (let i = 0; i < 30; i++) t.tick();
    expect(t.owners.Skatepark).toBeUndefined();
    (game as unknown as { baseOwner: string }).baseOwner = gang.id; t.noteBase(gang.id, "TURF");
    for (let i = 0; i < 3; i++) t.tick();
    expect(t.ranking()[0]).toMatchObject({ tag: "TURF", baseOwner: true });
    expect(t.ranking()[0].baseMs).toBe(3000);
  });
  it("districts that are no longer bases lose their owner when the server starts", async () => {
    const { store, gang } = await mk();
    await store.saveKv("turf", { owners: { Eastside: { gangId: gang.id, tag: "TURF" }, "Industrial Zone": { gangId: gang.id, tag: "TURF" } }, stats: {}, hp: { Eastside: 3 } });
    const game = new Game(map, meta, store); await game.initializeBase();
    expect(game.turf.owners.Eastside).toBeUndefined(); expect(game.turf.health("Eastside")).toBe(50);
    expect(game.turf.turfsOf(gang.id)).toBe(1);                                   // the real base district keeps its owner
  });
  it("hold times survive a restart", async () => {
    const { store, gang, game } = await mk();
    (game as unknown as { baseOwner: string }).baseOwner = gang.id; game.turf.noteBase(gang.id, "TURF");
    for (let i = 0; i < 4; i++) game.turf.tick();
    game.turf.flush(); await new Promise((r) => setTimeout(r, 600));
    const again = new FileStore((store as unknown as { file: string }).file); await again.init();
    const g2 = new Game(map, meta, again); await g2.initializeBase();
    expect(g2.turf.stats[gang.id].baseMs).toBe(4000);
  });
});

describe("police and wanted level", () => {
  const mk = () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-police-${Date.now()}-${Math.random()}.json`)), c = fakeConn();
    game.police = true;
    const z = map.zones.find((q) => q.name === "Industrial Zone")!;
    const p = new Player("crook", "Crook", { head: "default", body: "default" }, c, z.x + 5 * map.tile, z.y + 11 * map.tile, null);
    game.join(p); p.money = 1000;
    return { game, p, c };
  };
  const tickPolice = (g: Game) => (g as unknown as { tickPolice(): void }).tickPolice();
  it("with the police switched off (the default), crimes give no stars and no officers come", () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-nopolice-${Date.now()}.json`)), c = fakeConn();
    const p = new Player("x", "X", { head: "default", body: "default" }, c, 500, 500, null); game.join(p);
    expect(game.police).toBe(false);
    game.addWanted(p, 3); game.mobs.spawnCopAt(p, p.x + 40, p.y);
    expect(p.wanted).toBe(0); expect(game.mobs.copsOf(p.id)).toBe(0);
  });
  it("a crime gives a star and officers who come for that player only", () => {
    const { game, p, c } = mk();
    game.addWanted(p);
    expect(p.wanted).toBe(1); expect(c.got.some((m) => m.t === "wanted" && m.stars === 1)).toBe(true);
    tickPolice(game); tickPolice(game); tickPolice(game);
    expect(game.mobs.copsOf(p.id)).toBe(2);
    tickPolice(game);
    expect(game.mobs.copsOf(p.id)).toBe(2);                     // no more than 2 per star
  });
  it("stars wear off, officers leave, and being taken down costs a fine", () => {
    const { game, p } = mk();
    game.addWanted(p, 2); tickPolice(game);
    p.wantedUntil = 0; tickPolice(game);
    expect(p.wanted).toBe(1);
    p.wantedUntil = 0; tickPolice(game);
    expect(p.wanted).toBe(0); expect(game.mobs.copsOf(p.id)).toBe(0);
    game.addWanted(p, 3); const before = p.money;
    game.kill(p);
    expect(p.wanted).toBe(0); expect(p.money).toBeLessThan(before);
  });
  it("police do not come into a safe zone", () => {
    const { game, p } = mk();
    const safe = map.zones.find((z) => z.safe)!; p.x = safe.x + safe.w / 2; p.y = safe.y + safe.h / 2;
    game.addWanted(p, 3); tickPolice(game);
    expect(game.mobs.copsOf(p.id)).toBe(0);
  });
});

describe("street race", () => {
  it("drivers join at the start, pass every checkpoint in order and the first back wins the pool", () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-race-${Date.now()}-${Math.random()}.json`));
    const sp = map.spawns[0], z = map.zones.find((q) => q.name === "Industrial Zone")!;
    const mkp = (id: string, x: number, y: number) => { const p = new Player(id, id, { head: "default", body: "default" }, fakeConn(), x, y, null); game.join(p); p.money = 1000; p.inv.car_taxi = 1; p.tokens = 40; game.handle(p, { t: "car", op: "take", id: "taxi" }); game.handle(p, { t: "car", op: "enter" }); return p; };
    const a = mkp("racer_a", sp.x, sp.y), b = mkp("racer_b", z.x + 5 * map.tile, z.y + 11 * map.tile);
    expect(game.cars.role(a)).toBe("driver");
    expect(game.race.open()).toBe(true); expect(game.race.open()).toBe(false);
    a.x = sp.x; a.y = sp.y; b.x = sp.x; b.y = sp.y;
    game.race.tick();
    expect(game.race.racers.size).toBe(2); expect(a.money).toBe(900);
    game.race.until = 0; game.race.tick();
    expect(game.race.state).toBe("run");
    const cps = game.race.checkpoints;
    b.x = cps[2].x; b.y = cps[2].y; game.race.tick();                   // skipping ahead does nothing
    expect(game.race.racers.get("racer_b")!.next).toBe(0);
    for (const c of cps) { a.x = c.x; a.y = c.y; game.race.tick(); }
    expect(game.race.state).toBe("idle");
    expect(a.money).toBe(900 + 200 + 300);
  });
});

describe("player market", () => {
  const mk = () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-market-${Date.now()}-${Math.random()}.json`));
    const sp = map.spawns[0], mkp = (id: string, uid: string) => { const p = new Player(id, id, { head: "default", body: "default" }, fakeConn(), sp.x, sp.y, uid); game.join(p); p.tokens = 40; return p; };
    return { game, a: mkp("seller", "u1"), b: mkp("buyer", "u2") };
  };
  const m = (g: Game, p: Player, op: "list" | "buy" | "cancel" | "collect" | "refresh", item?: string, price?: number, id?: number) => { p.tokens = 40; p.lastEcon = 0; g.handle(p, { t: "market", op, item, price, id }); };
  it("sells a weapon: escrow, price, 5% fee, no double sale", () => {
    const { game, a, b } = mk();
    a.weapons.push("pistol"); a.money = 0; b.money = 1000;
    m(game, a, "list", "w:fists", 100); expect(game.market.view(a).listings).toHaveLength(0);          // starting gear is not for sale
    m(game, a, "list", "w:pistol", 500);
    expect(a.weapons).not.toContain("pistol");
    const id = game.market.view(a).listings[0].id;
    m(game, a, "buy", undefined, undefined, id); expect(a.weapons).not.toContain("pistol");            // own offer
    b.money = 100; m(game, b, "buy", undefined, undefined, id); expect(b.weapons).not.toContain("pistol");   // too poor
    b.money = 1000; m(game, b, "buy", undefined, undefined, id);
    expect(b.weapons).toContain("pistol"); expect(b.money).toBe(500); expect(a.money).toBe(475);
    m(game, b, "buy", undefined, undefined, id); expect(b.money).toBe(500);                           // already gone
  });
  it("cars can be sold when parked; cancelling gives the item back; guests cannot trade", () => {
    const { game, a } = mk();
    a.inv.car_taxi = 1; m(game, a, "list", "c:taxi", 3000);
    expect(a.inv.car_taxi).toBeUndefined(); const id = game.market.view(a).listings[0].id;
    m(game, a, "cancel", undefined, undefined, id); expect(a.inv.car_taxi).toBe(1);
    const g = new Player("guest", "Guest", { head: "default", body: "default" }, fakeConn(), 0, 0, null); game.join(g); g.weapons.push("pistol");
    m(game, g, "list", "w:pistol", 100); expect(g.weapons).toContain("pistol");
  });
});


describe("admin tools, staff titles, halls and planting", () => {
  const mk2 = (admin: boolean, name: string) => {
    const spawn = map.spawns[0], c = fakeConn();
    const p = new Player(name, name, { head: "default", body: "default" }, c, spawn.x, spawn.y, null);
    p.admin = admin; return { p, c };
  };
  const run = (g: Game, p: Player, text: string) => { p.lastChat = 0; p.tokens = 40; g.handle(p, { t: "chat", text }); };
  const mkGame = () => new Game(map, meta, new FileStore("/tmp/urban-admin3.json"));

  it("/set changes kills, deaths and stars for admins only", () => {
    const g = mkGame(), A = mk2(true, "Boss"), B = mk2(false, "Vic");
    g.join(A.p); g.join(B.p);
    run(g, B.p, "/set Vic kills 99"); expect(B.p.kills).toBe(0);
    run(g, A.p, "/set Vic kills 99"); run(g, A.p, "/set Vic deaths 7"); run(g, A.p, "/set Vic stars 3");
    expect(B.p.kills).toBe(99); expect(B.p.deaths).toBe(7); expect(B.p.wanted).toBe(3);
    run(g, A.p, "/set Vic kills -5"); expect(B.p.kills).toBe(99);              // invalid numbers are ignored
    g.leave(A.p.id); g.leave(B.p.id);
  });
  it("Manager title and red ADMIN show in the profile; only admins can grant the title", async () => {
    const g = mkGame(), A = mk2(true, "Boss"), B = mk2(false, "Vic");
    g.join(A.p); g.join(B.p);
    run(g, B.p, "/title Vic manager"); expect(B.p.inv.title_manager ?? 0).toBe(0);
    run(g, A.p, "/title manager"); expect(A.p.inv.title_manager).toBe(1);
    g.handle(A.p, { t: "profile", id: "Boss" });
    await new Promise((r) => setTimeout(r, 5));
    const pr = (A.c.got.find((x) => x.t === "profile") as Extract<ServerMsg, { t: "profile" }>).profile;
    expect(pr.admin).toBe(true); expect(pr.title).toBe("Manager");
    run(g, A.p, "/title off"); expect(A.p.inv.title_manager).toBe(0);
    g.leave(A.p.id); g.leave(B.p.id);
  });
  it("mute, freeze, ban and base tools work", () => {
    const g = mkGame(), A = mk2(true, "Boss"), B = mk2(false, "Vic");
    g.join(A.p); g.join(B.p);
    run(g, A.p, "/mute Vic 5"); expect(B.p.mutedUntil).toBeGreaterThan(Date.now());
    run(g, B.p, "hola"); expect(B.c.got.some((m) => m.t === "notice" && /muted/.test(m.text))).toBe(true);
    run(g, A.p, "/unmute Vic"); expect(B.p.mutedUntil).toBe(0);
    run(g, A.p, "/freeze Vic 10"); expect(B.p.rootUntil).toBeGreaterThan(Date.now() + 5000);
    run(g, A.p, "/unfreeze Vic"); expect(B.p.rootUntil).toBe(0);
    run(g, A.p, "/turf hp 10 Industrial Zone"); expect(g.turf.health("Industrial Zone")).toBe(10);
    run(g, A.p, "/turf reset"); expect(g.turf.health("Industrial Zone")).toBe(50);
    run(g, A.p, "/turf list"); expect(A.c.got.some((m) => m.t === "notice" && /Industrial Zone: free/.test(m.text))).toBe(true);
    run(g, A.p, "/ban Vic 30"); expect(g.jailOf(B.p)).toBeTruthy(); expect(g.jailOf(A.p)).toBeNull();
    g.leave(A.p.id);
  });
  it("the Admin House only opens for admins; the Events Hall is open and safe", () => {
    const g = mkGame(), A = mk2(true, "Boss"), B = mk2(false, "Vic");
    g.join(A.p); g.join(B.p);
    const ad = g.map.doors.find((d) => d.id === "hall_admin_in")!, ev = g.map.doors.find((d) => d.id === "hall_events_in")!;
    expect(ad.admin).toBe(true); expect(ev.admin).toBeFalsy();
    for (const d of [ad, ev]) expect(g.world.playerBlocked(d.to.x, d.to.y)).toBe(false);
    const stand = (p: Player, d: typeof ad) => { p.x = d.rect.x + d.rect.w / 2; p.y = d.rect.y + d.rect.h / 2; };
    stand(B.p, ad); g.handle(B.p, { t: "door", id: ad.id });
    expect(Math.hypot(B.p.x - ad.to.x, B.p.y - ad.to.y)).toBeGreaterThan(50);       // refused
    stand(A.p, ad); g.handle(A.p, { t: "door", id: ad.id });
    expect(Math.hypot(A.p.x - ad.to.x, A.p.y - ad.to.y)).toBeLessThan(5);          // admin gets in
    stand(B.p, ev); g.handle(B.p, { t: "door", id: ev.id });
    expect(Math.hypot(B.p.x - ev.to.x, B.p.y - ev.to.y)).toBeLessThan(5);
    expect(g.inSafeZone(ev.to.x, ev.to.y)).toBe(true);
    run(g, A.p, "/event prize Vic 500"); expect(B.p.money).toBeGreaterThanOrEqual(500);
    g.leave(A.p.id); g.leave(B.p.id);
  });
  it("quick weapons only slow you down while planted; heavy ones stop you", async () => {
    const { plantFactor } = await import("../shared/src");
    expect(plantFactor("fists")).toBeGreaterThan(0); expect(plantFactor("smg")).toBeGreaterThan(0);
    expect(plantFactor("shotgun")).toBe(0); expect(plantFactor("hunter")).toBe(0);
  });
});

describe("TEMPESTAD: limited edition, ability and the weapon on the back", () => {
  const mkp = (id: string, x: number, y: number) => new Player(id, id, { head: "default", body: "default" }, fakeConn(), x, y, null);
  const mkg = () => new Game(map, meta, new FileStore(`/tmp/urban-tempest-${Date.now()}-${Math.random()}.json`));
  it("costs $1,500,000 at the Armory, is numbered and sells out after 250 copies", () => {
    const g = mkg(), arm = map.shops!.find((s) => s.kind === "armory")!;
    const a = mkp("ta", arm.x, arm.y + 20), b = mkp("tb", arm.x, arm.y + 20);
    g.join(a); g.join(b);
    expect(WEAPONS.tempest.price).toBe(1_500_000);
    a.money = 1_499_999; g.handle(a, { t: "weapon", op: "buy", id: "tempest" }); expect(a.weapons).not.toContain("tempest");
    a.money = 1_500_000; a.tokens = 40; g.handle(a, { t: "weapon", op: "buy", id: "tempest" });
    expect(a.weapons).toContain("tempest"); expect(a.money).toBe(0); expect(a.inv.serial_tempest).toBe(1);
    (g as unknown as { limitedSold: Record<string, number> }).limitedSold.tempest = 250;
    b.money = 9_999_999; g.handle(b, { t: "weapon", op: "buy", id: "tempest" });
    expect(b.weapons).not.toContain("tempest"); expect(b.money).toBe(9_999_999);
    const last = (b.conn as unknown as { got: ServerMsg[] }).got.filter((m) => m.t === "arsenal").pop() as Extract<ServerMsg, { t: "arsenal" }>;
    expect(last.left?.tempest).toBe(0);
    g.leave(a.id); g.leave(b.id);
  });
  it("Sobrecarga pierces and chains lightning, has a 20 s cooldown and only works with the Tempestad in hand", () => {
    const g = mkg(), zone = map.zones.find((z) => z.name === "Industrial Zone")!;
    const x = zone.x + 5 * map.tile, y = zone.y + 11 * map.tile;
    const s = mkp("ts", x, y), v1 = mkp("t1", x + 50, y), v2 = mkp("t2", x + 100, y), v3 = mkp("t3", x + 100, y + 90);
    for (const p of [s, v1, v2, v3]) g.join(p);
    g.mobs.clear();
    s.weapons.push("tempest"); s.equipped = "tempest"; s.dir = "east";
    const stepBullets = () => { for (let i = 0; i < 60; i++) (g as unknown as { tickBullets(): void }).tickBullets(); };
    g.handle(s, { t: "ability" }); expect(s.abilityActive).toBe(true);                      // ability works
    const wait = Date.now(); s.lastPunch = 0; g.handle(s, { t: "attack", dir: "east" }); stepBullets();
    expect(v1.hp).toBeLessThan(50); expect(v2.hp).toBeLessThan(50);                       // pierced through the first victim
    expect(v3.hp).toBeLessThan(50);                                                         // and jumped to the one off the line
    expect(s.ammo.tempest ?? WEAPONS.tempest.magazine).toBe(WEAPONS.tempest.magazine);       // free ammo while charged
    s.abilityActive = false; s.abilityUntil = 0;
    const before = s.abReady["tempest:overcharge"]; g.handle(s, { t: "ability" }); expect(s.abilityActive).toBe(false);   // still cooling down
    expect(before - wait).toBeGreaterThan(19_000);
    s.equipped = "fists"; s.abReady = {}; g.handle(s, { t: "ability" }); expect(s.abilityActive).toBe(false);   // needs the weapon
    for (const p of [s, v1, v2, v3]) g.leave(p.id);
  });
  it("without Sobrecarga a bolt stops at the first victim; the ability bolts and shockwave hit people nearby", () => {
    const g = mkg(), zone = map.zones.find((z) => z.name === "Industrial Zone")!;
    const x = zone.x + 5 * map.tile, y = zone.y + 11 * map.tile;
    const s = mkp("ts2", x, y), v1 = mkp("u1", x + 50, y), v2 = mkp("u2", x + 100, y), near = mkp("u3", x - 70, y + 20);
    for (const p of [s, v1, v2, near]) g.join(p);
    g.mobs.clear(); s.weapons.push("tempest"); s.equipped = "tempest"; s.dir = "east";
    g.handle(s, { t: "attack", dir: "east" });
    for (let i = 0; i < 60; i++) (g as unknown as { tickBullets(): void }).tickBullets();
    expect(v1.hp).toBeLessThan(50); expect(v2.hp).toBe(50);
    g.handle(s, { t: "ability" });
    s.abilityUntil = Date.now() - 1;                                                         // the shockwave fires when the ability ends
    (g as unknown as { tickAbilities(): void }).tickAbilities();
    expect(near.hp).toBeLessThan(50); expect(s.abilityActive).toBe(false);
    for (const p of [s, v1, v2, near]) g.leave(p.id);
  });
  it("Riel (2nd button of the Tempestad) is a long beam that pierces everybody on the line and has its own cooldown", () => {
    const g = mkg(), zone = map.zones.find((z) => z.name === "Industrial Zone")!;
    const x = zone.x + 5 * map.tile, y = zone.y + 11 * map.tile;
    const s = mkp("rs", x, y), v1 = mkp("r1", x + 80, y), v2 = mkp("r2", x + 200, y), off = mkp("r3", x + 120, y + 90);
    for (const p of [s, v1, v2, off]) g.join(p);
    g.mobs.clear(); s.weapons.push("tempest"); s.equipped = "tempest"; s.dir = "east";
    g.handle(s, { t: "ability", n: 1 });
    expect(v1.hp).toBeLessThan(50); expect(v2.hp).toBeLessThan(50); expect(off.hp).toBe(50);
    const hp = v1.hp; g.handle(s, { t: "ability", n: 1 }); expect(v1.hp).toBe(hp);               // cooling down
    g.handle(s, { t: "ability", n: 0 }); expect(s.abilityActive).toBe(true);                      // the other button is independent
    for (const p of [s, v1, v2, off]) g.leave(p.id);
  });
  it("ECLIPSE: $1,000,000, 100 copies, and its three buttons (dash, crescent wave, eclipse burst)", () => {
    const g = mkg(), arm = map.shops!.find((q) => q.kind === "armory")!;
    expect(WEAPONS.eclipse.price).toBe(1_000_000); expect(WEAPONS.eclipse.limited).toBe(100); expect(WEAPONS.eclipse.abilities).toHaveLength(4);
    const a = mkp("ea", arm.x, arm.y + 20); g.join(a);
    a.money = 1_000_000; g.handle(a, { t: "weapon", op: "buy", id: "eclipse" });
    expect(a.weapons).toContain("eclipse"); expect(a.inv.serial_eclipse).toBe(1); g.leave(a.id);
    const zone = map.zones.find((z) => z.name === "Industrial Zone")!;
    const x = zone.x + 5 * map.tile, y = zone.y + 11 * map.tile;
    const s = mkp("es", x, y), v1 = mkp("e1", x + 90, y), v2 = mkp("e2", x + 180, y), v3 = mkp("e3", x - 60, y + 40);
    for (const p of [s, v1, v2, v3]) g.join(p);
    g.mobs.clear(); s.weapons.push("eclipse"); s.equipped = "eclipse"; s.dir = "east";
    g.handle(s, { t: "ability", n: 0 }); expect(s.dashLeft).toBe(3); expect(s.x).toBe(x);          // Corte Lunar only ARMS 3 dashes
    s.hp = 20; g.handle(s, { t: "attack", dir: "east" });                                         // the next attack dashes: moves forward, cuts v1 and steals life
    expect(s.x).toBeGreaterThan(x + 100); expect(v1.hp).toBeLessThan(50); expect(s.hp).toBeGreaterThan(20); expect(s.dashLeft).toBe(2);
    const x2 = s.x; g.handle(s, { t: "attack", dir: "east" }); expect(s.x).toBe(x2);                // 330 ms between dashes
    s.nextDash = 0; g.handle(s, { t: "attack", dir: "west" }); expect(s.x).toBeLessThan(x2);        // any direction
    s.nextDash = 0; g.handle(s, { t: "attack", dir: "west" }); expect(s.dashLeft).toBe(0);          // third dash: charges spent, cooldown starts
    expect(s.abReady["eclipse:dash"]).toBeGreaterThan(Date.now() + 5000);
    s.x = x; s.y = y; s.nextDash = 0;
    s.rootUntil = 0; g.handle(s, { t: "ability", n: 1 });                                          // Media Luna: pierces, damage arrives while it travels
    for (let i = 0; i < 80; i++) (g as unknown as { tickBullets(): void }).tickBullets();
    expect(v2.hp).toBeLessThan(50);
    s.x = x; s.y = y;                                                                             // Eclipse: nothing at once, then the burst around the owner
    g.handle(s, { t: "ability", n: 2 }); expect(s.pending).not.toBeNull(); const hp3 = v3.hp;
    (g as unknown as { tickAbilities(): void }).tickAbilities(); expect(v3.hp).toBe(hp3);
    s.pending!.at = Date.now() - 1; (g as unknown as { tickAbilities(): void }).tickAbilities();
    expect(v3.hp).toBeLessThan(hp3); expect(s.pending).toBeNull();
    for (const p of [s, v1, v2, v3]) g.leave(p.id);
  });
  it("ECLIPSE: 10 dmg and fast; a hit curses (slow walk), steals life; Círculo Maldito and Tormenta tick on people inside", () => {
    const g = mkg(), zone = map.zones.find((z) => z.name === "Industrial Zone")!;
    const x = zone.x + 5 * map.tile, y = zone.y + 11 * map.tile;
    const s = mkp("cs", x, y), v = mkp("cv", x + 60, y), w = mkp("cw", x + 40, y + 80), t = mkp("ct", x + 170, y);
    for (const p of [s, v, w, t]) g.join(p);
    g.mobs.clear(); s.weapons.push("eclipse", "tempest"); s.equipped = "eclipse"; s.dir = "east";
    expect(WEAPONS.eclipse.damage).toBe(10); expect(WEAPONS.eclipse.cooldown).toBeLessThan(400); expect(WEAPONS.eclipse.abilities).toHaveLength(4);
    s.hp = 20; g.handle(s, { t: "attack", dir: "east" });
    expect(v.hp).toBe(40); expect(v.curseUntil).toBeGreaterThan(Date.now()); expect(s.hp).toBeGreaterThan(20);
    g.handle(s, { t: "ability", n: 3 }); expect(s.zone).not.toBeNull();
    const hp = w.hp; s.zone!.next = 0; (g as unknown as { tickAbilities(): void }).tickAbilities();
    expect(w.hp).toBeLessThan(hp); expect(w.curseUntil).toBeGreaterThan(Date.now());
    s.equipped = "tempest"; s.dir = "east"; g.handle(s, { t: "ability", n: 2 }); expect(s.storm).not.toBeNull();
    for (let i = 0; i < 60; i++) { s.storm!.next = 0; (g as unknown as { tickAbilities(): void }).tickAbilities(); }
    expect(t.hp).toBeLessThan(50);                                                              // the storm falls in front of you
    for (const p of [s, v, w, t]) g.leave(p.id);
  });
  it("the weapon on the back is shared in the snapshot and only if you own it", () => {
    const g = mkg(), p = mkp("tbk", 100, 100); g.join(p);
    p.weapons.push("tempest");
    g.handle(p, { t: "weapon", op: "back", id: "tempest" }); expect(p.snap().back).toBe("tempest");
    p.equipped = "tempest"; expect(p.snap().back).toBeUndefined();                           // in the hand: not on the back
    p.equipped = "fists"; g.handle(p, { t: "weapon", op: "back", id: "rifle" }); expect(p.snap().back).toBeUndefined();   // not owned
    g.leave(p.id);
  });
});

describe("trading swords between players", () => {
  const mk = (id: string, x = map.spawns[0].x, y = map.spawns[0].y) => { const c = fakeConn(); const p = new Player(id, id, { head: "default", body: "default" }, c, x, y, null); return { p, c }; };
  const setup = () => {
    const g = new Game(map, meta, new FileStore(`/tmp/urban-trade-${Date.now()}-${Math.random()}.json`));
    const A = mk("seller"), B = mk("buyer", map.spawns[0].x + 60, map.spawns[0].y);
    g.join(A.p); g.join(B.p); return { g, A, B };
  };
  const send = (g: Game, p: Player, m: ClientMsg) => g.handle(p, m);
  const last = (c: { got: ServerMsg[] }, ev: string) => c.got.filter((m) => m.t === "trade" && m.ev === ev).pop() as Extract<ServerMsg, { t: "trade" }> | undefined;
  it("sells a limited sword with its serial number for money", () => {
    const { g, A, B } = setup();
    A.p.weapons.push("eclipse"); A.p.inv.serial_eclipse = 7; A.p.equipped = "eclipse"; B.p.money = 2_000_000; A.p.money = 10;
    send(g, A.p, { t: "trade", op: "offer", to: B.p.id, give: "eclipse", askMoney: 900_000 });
    const inc = last(B.c, "incoming")!; expect(inc).toMatchObject({ give: "eclipse", askMoney: 900_000, serial: 7 });
    send(g, A.p, { t: "trade", op: "accept", id: inc.id }); expect(B.p.weapons).not.toContain("eclipse");                         // only the buyer can accept
    send(g, B.p, { t: "trade", op: "accept", id: inc.id });
    expect(B.p.weapons).toContain("eclipse"); expect(A.p.weapons).not.toContain("eclipse");
    expect(B.p.inv.serial_eclipse).toBe(7); expect(A.p.inv.serial_eclipse).toBeFalsy(); expect(A.p.equipped).toBe("fists");
    expect(B.p.money).toBe(1_100_000); expect(A.p.money).toBe(900_010);
    expect(last(A.c, "done")).toBeTruthy(); expect(last(B.c, "done")).toBeTruthy();
    send(g, B.p, { t: "trade", op: "accept", id: inc.id }); expect(B.p.money).toBe(1_100_000);                                    // an offer cannot be used twice
  });
  it("only swords: guns, other melee and made-up ids are refused", () => {
    const { g, A, B } = setup();
    A.p.weapons.push("pistol", "bat"); B.p.money = 99999;
    for (const give of ["pistol", "bat", "knife", "nonsense"]) { send(g, A.p, { t: "trade", op: "offer", to: B.p.id, give, askMoney: 1 }); expect(last(B.c, "incoming")).toBeUndefined(); }
    A.p.weapons.push("sword"); send(g, A.p, { t: "trade", op: "offer", to: B.p.id, give: "sword", askWeapon: "pistol", askMoney: 0 });
    expect(last(B.c, "incoming")).toBeUndefined();                                                                                  // asking for a gun in return is refused too
    send(g, A.p, { t: "trade", op: "offer", to: B.p.id, give: "sword", askMoney: 120 });
    expect(last(B.c, "incoming")).toBeTruthy();
  });
  it("needs both players close, enough money, and a sword the buyer does not own", () => {
    const { g, A, B } = setup();
    A.p.weapons.push("sword"); B.p.money = 100;
    send(g, A.p, { t: "trade", op: "offer", to: B.p.id, give: "sword", askMoney: 420 });
    const id = last(B.c, "incoming")!.id;
    send(g, B.p, { t: "trade", op: "accept", id }); expect(B.p.weapons).not.toContain("sword"); expect(last(B.c, "gone")?.reason).toMatch(/no tiene/);
    B.p.money = 1000; B.p.x += 600;
    send(g, A.p, { t: "trade", op: "offer", to: B.p.id, give: "sword", askMoney: 420 }); expect(A.c.got.some((m) => m.t === "notice" && /lejos/.test(m.text))).toBe(true);
    B.p.x -= 600; B.p.weapons.push("sword");
    send(g, A.p, { t: "trade", op: "offer", to: B.p.id, give: "sword", askMoney: 420 }); expect(A.c.got.some((m) => m.t === "notice" && /ya tiene/.test(m.text))).toBe(true);
    expect(B.p.money).toBe(1000);
  });
  it("swaps sword for sword and expires old offers", () => {
    vi.useFakeTimers();
    try {
      const { g, A, B } = setup();
      A.p.weapons.push("sword"); B.p.weapons.push("eclipse"); B.p.inv.serial_eclipse = 3;
      send(g, A.p, { t: "trade", op: "offer", to: B.p.id, give: "sword", askWeapon: "eclipse", askMoney: 0 });
      send(g, B.p, { t: "trade", op: "accept", id: last(B.c, "incoming")!.id });
      expect(A.p.weapons).toContain("eclipse"); expect(B.p.weapons).toContain("sword"); expect(A.p.inv.serial_eclipse).toBe(3);
      send(g, B.p, { t: "trade", op: "offer", to: A.p.id, give: "sword", askMoney: 5 });
      const id = last(A.c, "incoming")!.id; vi.advanceTimersByTime(31_000); (g as unknown as { expireTrades(): void }).expireTrades();
      expect(last(A.c, "gone")?.reason).toMatch(/caducó/); send(g, A.p, { t: "trade", op: "accept", id }); expect(A.p.weapons).not.toContain("sword");
    } finally { vi.useRealTimers(); }
  });
  it("tutorial reward: registered accounts, after buying a first weapon, once", async () => {
    const store = new FileStore(`/tmp/urban-tut-${Date.now()}.json`); await store.init();
    const user = await store.createUser("Newbie", "hash", { head: "default", body: "default" });
    const g = new Game(map, meta, store), c = fakeConn();
    const p = new Player("nb", user.name, user.look, c, map.spawns[0].x, map.spawns[0].y, user.id); g.join(p); p.money = 100;
    send(g, p, { t: "tutorial" }); expect(p.money).toBe(100);                       // no weapon bought yet
    p.weapons.push("bat"); send(g, p, { t: "tutorial" }); expect(p.money).toBe(250);
    send(g, p, { t: "tutorial" }); expect(p.money).toBe(250);                       // only once
    const guest = mk("guesty"); g.join(guest.p); guest.p.weapons.push("bat"); guest.p.money = 5; send(g, guest.p, { t: "tutorial" }); expect(guest.p.money).toBe(5);
  });
});

describe("NOCTURNA: vampire sniper with twin pistols and four buttons", () => {
  const mkp = (id: string, x: number, y: number) => new Player(id, id, { head: "default", body: "default" }, fakeConn(), x, y, null);
  const mkg = () => new Game(map, meta, new FileStore(`/tmp/urban-noc-${Date.now()}-${Math.random()}.json`));
  const zone = () => map.zones.find((z) => z.name === "Industrial Zone")!;
  const bullets = (g: Game) => { for (let i = 0; i < 80; i++) (g as unknown as { tickBullets(): void }).tickBullets(); };
  const press = (g: Game, p: Player, n: number) => { p.abReady = {}; g.handle(p, { t: "ability", n }); };
  const setup = (n = 3) => {
    const g = mkg(), x = zone().x + 5 * map.tile, y = zone().y + 11 * map.tile, s = mkp("ns", x, y);
    const vs = Array.from({ length: n }, (_, i) => mkp("nv" + i, x + 60 * (i + 1), y));
    g.join(s); for (const v of vs) g.join(v); g.mobs.clear();
    s.weapons.push("nocturna"); s.equipped = "nocturna"; s.dir = "east"; return { g, s, vs, x, y };
  };
  it("costs $2,000,000 at the Armory, is numbered, sells out after 75 and its twin pistols can never be bought or given", () => {
    const g = mkg(), arm = map.shops!.find((s) => s.kind === "armory")!;
    const a = mkp("na", arm.x, arm.y + 20); g.join(a);
    expect(WEAPONS.nocturna.limited).toBe(75); expect(WEAPONS.nocturna.price).toBe(2_000_000); expect(WEAPONS.nocturna.abilities).toHaveLength(4);
    a.money = 2_000_000; a.tokens = 40; g.handle(a, { t: "weapon", op: "buy", id: "nocturna" });
    expect(a.weapons).toContain("nocturna"); expect(a.inv.serial_nocturna).toBe(1);
    g.handle(a, { t: "weapon", op: "buy", id: "nocturna_fangs" }); g.handle(a, { t: "weapon", op: "equip", id: "nocturna_fangs" });
    expect(a.weapons).not.toContain("nocturna_fangs"); expect(a.equipped).not.toBe("nocturna_fangs");
    g.handle(a, { t: "chat", text: "/giveweapon all" }); expect(a.weapons).not.toContain("nocturna_fangs");
    g.leave(a.id);
  });
  it("Colmillos: the rifle becomes the twin pistols (shown to everybody, own magazine, fast fire) and back", () => {
    const { g, s, vs } = setup(1);
    expect(s.shown()).toBe("nocturna");
    press(g, s, 0); expect(s.noc.pistols).toBe(true); expect(s.shown()).toBe("nocturna_fangs"); expect(s.snap().weapon).toBe("nocturna_fangs");
    s.lastPunch = 0; g.handle(s, { t: "attack", dir: "east" });
    expect(s.ammo.nocturna_fangs).toBe(WEAPONS.nocturna_fangs.magazine - 1); expect(s.ammo.nocturna ?? 5).toBe(5);
    bullets(g); expect(vs[0].hp).toBe(50 - 7);
    s.lastPunch = Date.now() - 200; g.handle(s, { t: "attack", dir: "east" }); expect(s.ammo.nocturna_fangs).toBe(WEAPONS.nocturna_fangs.magazine - 2);   // 115 ms cooldown
    press(g, s, 0); expect(s.shown()).toBe("nocturna");
    g.handle(s, { t: "weapon", op: "equip", id: "knife" }); press(g, s, 0); expect(s.noc.pistols).toBe(false);       // buttons need the rifle in hand
    g.leave(s.id); g.leave(vs[0].id);
  });
  it("Silenciador: only people close hear the shot, with less damage", () => {
    const { g, s, vs, x, y } = setup(1);
    const far = mkp("nfar", x, y + 600); g.join(far);
    press(g, s, 1); expect(s.noc.silent).toBe(true);
    const swings = (p: Player) => (p.conn as unknown as { got: ServerMsg[] }).got.filter((m) => m.t === "swing") as Extract<ServerMsg, { t: "swing" }>[];
    s.lastPunch = 0; g.handle(s, { t: "attack", dir: "east" }); bullets(g);
    expect(swings(vs[0])[0]?.silent).toBe(true); expect(swings(far)).toHaveLength(0);
    expect(vs[0].hp).toBe(50 - Math.round(48 * .9));
    press(g, s, 1); expect(s.noc.silent).toBe(false);
    for (const p of [s, vs[0], far]) g.leave(p.id);
  });
  it("Francotirador: lying down you cannot walk, fire automatically (weaker shots, faster cadence), pierce and reach further", () => {
    const { g, s, vs, x, y } = setup(2);
    vs[0].hp = vs[1].hp = 200 as number;
    press(g, s, 2); expect(s.noc.prone).toBe(true);
    g.handle(s, { t: "move", seq: 1, x: x + 40, y, dir: "east", anim: "walk" }); expect(Math.round(s.x)).toBe(Math.round(x));   // planted
    s.lastPunch = 0; g.handle(s, { t: "attack", dir: "east" }); bullets(g);
    expect(vs[0].hp).toBe(200 - Math.round(48 * .42)); expect(vs[1].hp).toBe(200 - Math.round(48 * .42));                           // pierced both, weaker bullet
    const ammo0 = s.ammo.nocturna, hp0 = vs[0].hp;
    s.lastPunch = Date.now() - 200; g.handle(s, { t: "attack", dir: "east" }); bullets(g); expect(vs[0].hp).toBe(hp0);                  // too soon even for automatic fire
    s.lastPunch = Date.now() - 400; g.handle(s, { t: "attack", dir: "east" }); bullets(g); expect(vs[0].hp).toBeLessThan(hp0);       // automatic cadence is faster than the standing 1050 ms
    expect(s.ammo.nocturna).toBe(ammo0);                                                                                              // only every third shot costs a bullet
    press(g, s, 2); expect(s.noc.prone).toBe(false);
    s.rootUntil = 0; s.lastMoveAt = Date.now() - 500; g.handle(s, { t: "move", seq: 2, x: x + 6, y, dir: "east", anim: "walk" }); expect(s.x).toBeGreaterThan(x);   // standing again
    press(g, s, 0); press(g, s, 2); expect(s.noc.prone).toBe(false);                                                               // not in pistol mode
    for (const p of [s, ...vs]) g.leave(p.id);
  });
  it("Mordisco de sangre: the next rifle shot hits harder, heals half and is used up; dying or switching puts everything back", () => {
    const { g, s, vs } = setup(1);
    vs[0].hp = 200 as number; s.hp = 10;
    press(g, s, 3); expect(s.noc.biteUntil).toBeGreaterThan(Date.now());
    s.lastPunch = 0; g.handle(s, { t: "attack", dir: "east" }); bullets(g);
    const dmg = 200 - vs[0].hp; expect(dmg).toBe(Math.round(48 * 1.4)); expect(s.hp).toBe(10 + Math.round(dmg * .5)); expect(s.noc.biteUntil).toBe(0);
    s.lastPunch = 0; vs[0].hp = 200; s.hp = 10; g.handle(s, { t: "attack", dir: "east" }); bullets(g); expect(s.hp).toBe(10);       // a normal shot does not heal
    press(g, s, 0); press(g, s, 1); expect(s.noc.pistols && s.noc.silent).toBe(true);
    g.handle(s, { t: "weapon", op: "equip", id: "knife" }); expect(s.noc).toMatchObject({ pistols: false, silent: false, prone: false });
    for (const p of [s, ...vs]) g.leave(p.id);
  });
});

describe("street crime: mugging citizens and the bank heist", () => {
  const mk = (where?: { x: number; y: number }) => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-crime-${Date.now()}-${Math.random()}.json`)), c = fakeConn();
    game.police = true;
    const z = map.zones.find((q) => q.name === "Eastside")!;
    const p = new Player("thief", "Thief", { head: "default", body: "default" }, c, where?.x ?? z.x + 5 * map.tile, where?.y ?? z.y + 5 * map.tile, null);
    game.join(p);
    return { game, p, c };
  };
  const citizens = (g: Game) => (g.mobs.mobs.size ? 0 : g.mobs.spawnAll(), [...g.mobs.mobs.values()]).filter((m) => m.kind === "civilian");
  const notices = (c: ReturnType<typeof fakeConn>) => c.got.filter((m) => m.t === "notice").map((m) => (m as { text: string }).text);

  it("the city has peaceful citizens and none of them is a police body", () => {
    const { game } = mk();
    const list = citizens(game);
    expect(list.length).toBeGreaterThanOrEqual(20);
    expect(list.every((m) => !/police|cop|guard/i.test(m.body))).toBe(true);
  });

  it("needs a weapon, pays once, raises one star and the citizen runs", () => {
    const { game, p, c } = mk();
    const m = citizens(game)[0]; p.x = m.x + 10; p.y = m.y;
    p.equipped = "fists"; game.handle(p, { t: "crime", op: "mug" });
    expect(notices(c).pop()).toMatch(/weapon/i); expect(p.money).toBe(0);
    p.equipped = "pistol"; game.handle(p, { t: "crime", op: "mug", id: m.id });
    expect(p.money).toBeGreaterThanOrEqual(15); expect(p.money).toBeLessThanOrEqual(70); expect(p.wanted).toBe(1);
    expect(c.got.some((x) => x.t === "mugged" && x.id === m.id)).toBe(true);
    const had = p.money; game.handle(p, { t: "crime", op: "mug", id: m.id });
    expect(p.money).toBe(had); expect(p.wanted).toBe(1);
    const d0 = Math.hypot(m.x - p.x, m.y - p.y);
    for (let i = 0; i < 10; i++) game.mobs.tick(0.1);
    expect(Math.hypot(m.x - p.x, m.y - p.y)).toBeGreaterThan(d0);
  });

  it("killing a citizen gives two stars and no reward; it comes back later", () => {
    const { game, p } = mk();
    const m = citizens(game)[0]; const before = p.money;
    game.mobs.damage(p, m, 999);
    expect(p.wanted).toBe(2); expect(p.money).toBe(before); expect(p.npcKills).toBe(0);
    expect(m.deadUntil).toBeGreaterThan(Date.now());
  });

  it("nothing happens when nobody is close, or inside a safe zone", () => {
    const { game, p, c } = mk(); p.equipped = "pistol"; p.x = 5; p.y = 5;
    game.handle(p, { t: "crime", op: "mug" });
    expect(notices(c).pop()).toMatch(/closer|here/i); expect(p.wanted).toBe(0);
  });

  const bank = () => map.rooms!.find((r) => r.title === "City Bank")!;
  const vault = () => map.objects.find((o) => o.type === "safe" && o.x > bank().x && o.x < bank().x + bank().w && o.y > bank().y && o.y < bank().y + bank().h)!;

  it("a heist needs the bank, a vault and a weapon; it brings 3 stars and officers through the door", () => {
    vi.useFakeTimers(); vi.setSystemTime(1_000_000);
    const { game, p, c } = mk({ x: vault().x, y: vault().y + 40 });
    p.equipped = "fists"; game.handle(p, { t: "crime", op: "heist" });
    expect(notices(c).pop()).toMatch(/weapon/i); expect(game.heist.by).toBeNull();
    p.equipped = "pistol"; game.handle(p, { t: "crime", op: "heist" });
    expect(game.heist.by).toBe(p.id); expect(p.wanted).toBe(3);
    expect(c.got.some((m) => m.t === "heist" && m.sec === 45)).toBe(true);
    vi.setSystemTime(1_000_000 + 3500); game.heist.tick();
    expect(game.mobs.copsOf(p.id)).toBe(1);
    const other = mk({ x: vault().x, y: vault().y + 40 });
    other.p.equipped = "pistol"; game.join(other.p); game.handle(other.p, { t: "crime", op: "heist" });
    expect(notices(other.c).pop()).toMatch(/already/i);
  });

  it("holding the vault 45 s pays $2,500-$4,000 once, then the bank is on cooldown", () => {
    vi.useFakeTimers(); vi.setSystemTime(2_000_000);
    const { game, p, c } = mk({ x: vault().x, y: vault().y + 40 });
    p.equipped = "pistol"; game.handle(p, { t: "crime", op: "heist" });
    vi.setSystemTime(2_000_000 + 46_000); game.heist.tick();
    expect(p.money).toBeGreaterThanOrEqual(2500); expect(p.money).toBeLessThanOrEqual(4000);
    expect(game.heist.by).toBeNull();
    const had = p.money; game.handle(p, { t: "crime", op: "heist" });
    expect(notices(c).pop()).toMatch(/empty/i); expect(p.money).toBe(had);
  });

  it("leaving the bank or going down ends the heist with no loot", () => {
    vi.useFakeTimers(); vi.setSystemTime(3_000_000);
    const a = mk({ x: vault().x, y: vault().y + 40 }); a.p.equipped = "pistol";
    a.game.handle(a.p, { t: "crime", op: "heist" }); a.p.x = 100; a.p.y = 100; a.game.heist.tick();
    expect(a.game.heist.by).toBeNull(); expect(a.p.money).toBe(0);
    expect(notices(a.c).pop()).toMatch(/failed/i);
    vi.setSystemTime(3_000_000 + 7 * 60_000);
    a.p.x = vault().x; a.p.y = vault().y + 40; a.game.handle(a.p, { t: "crime", op: "heist" });
    expect(a.game.heist.by).toBe(a.p.id);
    a.p.deadUntil = Date.now() + 5000; a.game.heist.tick();
    expect(a.game.heist.by).toBeNull(); expect(a.p.money).toBe(0);
  });

  it("robbing a shop register: needs a weapon and the register, pays, 2 stars, a cop comes, then a cooldown", () => {
    const isReg = (o: { type: string }) => o.type === "register" || o.type === "arm_register";
    const inRoom = (o: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) => o.x > r.x && o.x < r.x + r.w && o.y > r.y && o.y < r.y + r.h;
    const room = map.rooms!.find((r) => r.title !== "City Bank" && map.objects.some((o) => isReg(o) && inRoom(o, r)))!;
    const reg = map.objects.find((o) => isReg(o) && inRoom(o, room))!;
    const { game, p, c } = mk({ x: reg.x, y: reg.y + 30 });
    p.equipped = "fists"; game.handle(p, { t: "crime", op: "rob" });
    expect(notices(c).pop()).toMatch(/weapon/i); expect(p.money).toBe(0);
    p.equipped = "pistol"; game.handle(p, { t: "crime", op: "rob" });
    expect(p.money).toBeGreaterThanOrEqual(150); expect(p.money).toBeLessThanOrEqual(420); expect(p.wanted).toBe(2);
    expect(game.mobs.copsOf(p.id)).toBeGreaterThan(0);
    const had = p.money; game.handle(p, { t: "crime", op: "rob" });
    expect(p.money).toBe(had); expect(notices(c).pop()).toMatch(/empty/i);
  });

  it("at 4+ stars the officers have double health", () => {
    const { game, p } = mk();
    p.wanted = 2; game.mobs.spawnCopAt(p, p.x + 50, p.y);
    p.wanted = 4; game.mobs.spawnCopAt(p, p.x + 60, p.y);
    const cops = [...game.mobs.mobs.values()].filter((m) => m.cop === p.id);
    expect(cops.map((m) => m.maxHp).sort((a, b) => a - b)).toEqual([55, 110]);
  });

  it("surrendering: needs an officer near, charges a fine, clears the record and moves you to the station", () => {
    const { game, p, c } = mk(); p.money = 1000;
    game.handle(p, { t: "crime", op: "surrender" });
    expect(notices(c).pop()).toMatch(/not wanted/i);
    game.addWanted(p, 2);
    game.handle(p, { t: "crime", op: "surrender" });
    expect(notices(c).pop()).toMatch(/officer/i); expect(p.wanted).toBe(2);
    game.mobs.spawnCopAt(p, p.x + 40, p.y);
    game.handle(p, { t: "crime", op: "surrender" });
    expect(p.wanted).toBe(0); expect(p.money).toBeLessThan(1000); expect(game.mobs.copsOf(p.id)).toBe(0);
    expect(p.rootUntil).toBeGreaterThan(Date.now());
    game.addWanted(p, 4); game.mobs.spawnCopAt(p, p.x + 40, p.y);
    game.handle(p, { t: "crime", op: "surrender" });
    expect(p.wanted).toBe(4);
  });

  it("parked cars can be stolen (a star), become your active car, and are chopped at the Scrapyard", () => {
    const { game, p, c } = mk();
    game.cars.spawnNpc();
    const npc = [...game.cars.cars.values()].filter((x) => x.owner.startsWith("npc"));
    expect(npc.length).toBeGreaterThanOrEqual(10);
    const car = npc[0]; p.x = car.x; p.y = car.y;
    game.handle(p, { t: "car", op: "enter" });
    expect(p.carOf).toBe(p.id); expect(game.cars.role(p)).toBe("driver"); expect(p.wanted).toBe(1);
    expect(game.cars.cars.has(car.owner)).toBe(false);
    const z = map.zones.find((q) => q.name === "Scrapyard")!;
    p.x = z.x + z.w / 2; p.y = z.y + z.h / 2; const had = p.money;
    game.handle(p, { t: "car", op: "park" });
    expect(p.money).toBeGreaterThan(had); expect(game.cars.cars.has(p.id)).toBe(false);
    expect(notices(c).pop()).toMatch(/paid/i);
  });

  it("the street-crime contracts exist, advance and can be claimed", () => {
    const inv: Record<string, number> = {};
    for (let i = 0; i < 3; i++) advanceContract(inv, "mugger");
    expect(claimContract(inv, "mugger")).toBeGreaterThan(0);
    advanceContract(inv, "heist");
    expect(claimContract(inv, "heist")).toBe(600);
  });
});

describe("admin jail", () => {
  const mk = () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-jail-${Date.now()}-${Math.random()}.json`));
    const ca = fakeConn(), cb = fakeConn();
    const admin = new Player("adm", "Boss", { head: "default", body: "default" }, ca, 500, 500, null); admin.admin = true;
    const s = map.spawns[0];
    const bad = new Player("bad", "Troll", { head: "default", body: "default" }, cb, s.x, s.y, null);
    game.join(admin); game.join(bad);
    const cmd = (t: string) => { admin.lastChat = 0; admin.tokens = 40; game.handle(admin, { t: "chat", text: t }); };
    const room = map.rooms!.find((r) => r.title === "Jail")!;
    return { game, admin, bad, cb, cmd, room };
  };
  const inRoom = (p: Player, r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const tick = (g: Game) => (g as unknown as { tickJail(): void }).tickJail();
  it("the map has a closed jail cell with no door into it", () => {
    const room = map.rooms!.find((r) => r.title === "Jail")!;
    expect(room).toBeTruthy();
    expect(map.doors.some((d) => d.to.x >= room.x && d.to.x <= room.x + room.w && d.to.y >= room.y && d.to.y <= room.y + room.h)).toBe(false);
  });
  it("/ban sends the player to the cell instead of kicking, with a banner and a countdown", () => {
    const { game, bad, cb, cmd, room } = mk();
    cmd("/ban Troll 5 spam en el chat");
    expect(inRoom(bad, room)).toBe(true);
    expect(cb.got.some((m) => m.t === "error")).toBe(false);
    const j = cb.got.find((m) => m.t === "jail") as { until: number; reason: string };
    expect(j.until).toBeGreaterThan(Date.now()); expect(j.reason).toBe("spam en el chat");
    expect(game.jailOf(bad)).toBeTruthy();
  });
  it("a jailed player can't use doors and is put back if they get out", () => {
    const { game, bad, cmd, room } = mk();
    cmd("/jail Troll 5");
    const d = map.doors[0]; bad.x = d.rect.x + 2; bad.y = d.rect.y + 2;
    game.handle(bad, { t: "door", id: d.id });
    expect(bad.x).toBe(d.rect.x + 2);
    tick(game);
    expect(inRoom(bad, room)).toBe(true);
  });
  it("is released when the time is up, and by /unjail", () => {
    const { game, bad, cb, cmd, room } = mk();
    cmd("/jail Troll 5");
    (game as unknown as { jailed: Map<string, { until: number }> }).jailed.get("troll")!.until = Date.now() - 1;
    tick(game);
    expect(inRoom(bad, room)).toBe(false);
    expect(cb.got.some((m) => m.t === "jail" && m.until === 0)).toBe(true);
    cmd("/jail Troll 5"); expect(inRoom(bad, room)).toBe(true);
    cmd("/unjail Troll"); expect(inRoom(bad, room)).toBe(false); expect(game.jailOf(bad)).toBeNull();
  });
  it("admins can't be jailed and players can't use the command", () => {
    const { game, admin, bad, room } = mk();
    bad.lastChat = 0; game.handle(bad, { t: "chat", text: "/jail Boss 5" });
    expect(inRoom(admin, room)).toBe(false);
  });
});

describe("respawn", () => {
  it("a knocked-out player gets back up where they fell, not at the hospital", () => {
    vi.useFakeTimers();
    try {
      const game = new Game(map, meta, new FileStore(`/tmp/urban-respawn-${Date.now()}.json`)), c = fakeConn();
      const s = map.spawns[0];
      const p = new Player("r", "Rider", { head: "default", body: "default" }, c, s.x, s.y, null); game.join(p);
      p.x = s.x + 96; p.y = s.y;
      game.kill(p);
      vi.advanceTimersByTime(5100);                    // RESPAWN_MS (5 s)
      expect(p.deadUntil).toBe(0);
      expect(p.x).toBe(s.x + 96); expect(p.y).toBe(s.y);
      expect(c.got.some((m) => m.t === "respawn" && m.x === s.x + 96 && m.shield === 3000)).toBe(true);
      expect(p.god).toBe(true);                       // a few seconds of protection after getting up
      vi.advanceTimersByTime(3100);
      expect(p.god).toBe(false);
    } finally { vi.useRealTimers(); }
  });
});

describe("admin powers", () => {
  const mk = () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-powers-${Date.now()}-${Math.random()}.json`));
    const ca = fakeConn(), cb = fakeConn(), s = map.spawns[0];
    const admin = new Player("adm", "Boss", { head: "default", body: "default" }, ca, s.x, s.y, null); admin.admin = true;
    const v = new Player("v", "Vic", { head: "default", body: "default" }, cb, s.x + 60, s.y, null);
    game.join(admin); game.join(v);
    const cmd = (who: Player, t: string) => { who.lastChat = 0; who.tokens = 40; game.handle(who, { t: "chat", text: t }); };
    return { game, admin, v, ca, cb, cmd };
  };
  it("fireworks, confetti and heal send their effect to players nearby", () => {
    const { admin, cb, cmd } = mk();
    cmd(admin, "/fireworks 5"); cmd(admin, "/confetti"); cmd(admin, "/heal Vic");
    const kinds = cb.got.filter((m) => m.t === "power").map((m) => (m as { kind: string; n?: number }).kind);
    expect(kinds).toEqual(["fireworks", "confetti", "heal"]);
    expect(cb.got.some((m) => m.t === "power" && m.kind === "fireworks" && m.n === 5)).toBe(true);
  });
  it("/smite throws a bolt and knocks the player out; admins can't be smitten and players can't use it", () => {
    vi.useFakeTimers();
    try {
      const { admin, v, cb, cmd } = mk();
      cmd(v, "/smite Boss"); expect(admin.deadUntil).toBe(0);
      cmd(admin, "/smite Vic");
      expect(cb.got.some((m) => m.t === "power" && m.kind === "smite")).toBe(true);
      vi.advanceTimersByTime(300);
      expect(v.deadUntil).toBeGreaterThan(0);
    } finally { vi.useRealTimers(); }
  });
  it("an admin teleport leaves a puff where they left and where they land", () => {
    const { admin, cb, cmd } = mk();
    cmd(admin, `/tp ${Math.round(admin.x + 40)} ${Math.round(admin.y)}`);
    expect(cb.got.filter((m) => m.t === "power" && m.kind === "tp").length).toBe(2);
  });
});

describe("delete my account", () => {
  it("needs the exact name, then erases the account, its session and friendships and nothing is saved again", async () => {
    const store = new FileStore(`/tmp/urban-del-${Date.now()}.json`); await store.init();
    const game = new Game(map, meta, store);
    const u = await store.createUser("Leaver", "hash", { head: "default", body: "default" });
    const other = await store.createUser("Pal", "hash", { head: "default", body: "default" });
    await store.createSession("tok1", u.id); await store.setFriend(u.id, other.id, true);
    let closed = false; const got: ServerMsg[] = [];
    const conn = { got, send: (m: ServerMsg) => got.push(m), close: () => { closed = true; } };
    const s = map.spawns[0];
    const p = new Player("pl", "Leaver", { head: "default", body: "default" }, conn, s.x, s.y, u.id); game.join(p);
    await game.deleteAccount(p, "wrong");
    expect(await store.userById(u.id)).not.toBeNull(); expect(closed).toBe(false);
    await game.deleteAccount(p, "leaver");
    expect(await store.userById(u.id)).toBeNull();
    expect(await store.sessionUser("tok1")).toBeNull();
    expect((await store.friendRows(other.id)).length).toBe(0);
    expect(closed).toBe(true); expect(got.some((m) => m.t === "error" && m.code === "deleted")).toBe(true);
    expect(game.players.has(p.id)).toBe(false);
    game.saveAll(); expect(await store.userByName("Leaver")).toBeNull();
  });
  it("guests have nothing to delete", async () => {
    const game = new Game(map, meta, new FileStore(`/tmp/urban-del2-${Date.now()}.json`)), c = fakeConn();
    const p = new Player("g", "Guest1", { head: "default", body: "default" }, c, 500, 500, null); game.join(p);
    await game.deleteAccount(p, "Guest1");
    expect(c.got.some((m) => m.t === "notice" && /invitado/.test(m.text))).toBe(true);
  });
});

describe("upper floors", () => {
  it("six kinds of building have stairs up to a first floor and back down, all landing on free floor", () => {
    const ups = map.doors.filter((d) => d.id.startsWith("stairs_up_"));
    expect(ups.length).toBeGreaterThanOrEqual(6);
    const world = new CollisionWorld(map, meta);
    const roomAt = (x: number, y: number) => map.rooms!.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    for (const u of ups) {
      const down = map.doors.find((d) => d.id === u.id.replace("stairs_up_", "stairs_down_"))!;
      expect(down).toBeTruthy();
      expect(roomAt(u.to.x, u.to.y)).toBe(roomAt(down.rect.x + 1, down.rect.y + 1));        // you arrive next to the way back
      expect(roomAt(down.to.x, down.to.y)).toBe(roomAt(u.rect.x + 1, u.rect.y + 1));
      expect(world.playerBlocked(u.to.x, u.to.y)).toBe(false); expect(world.playerBlocked(down.to.x, down.to.y)).toBe(false);
    }
  });
});
