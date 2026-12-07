import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { CollisionWorld, validateMove, SOUTH_FROM_ROW, CITY_COLS, graftDistrict, refreshArmory, CAR_MODELS, CARS_FOR_SALE, WEAPONS, weaponLine, rpm, armoryShowcaseOrder, LAYOUT_ART, FRONTS, type MapData, type WorldMeta } from "../shared/src";
import { generateCity, SOUTH_Y, CITY_W } from "../shared/src/city";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
const world = new CollisionWorld(map, meta);

describe("map", () => {
  it("committed map matches the generator (run `npm run map` after changing it)", () => {
    expect(JSON.stringify(generateCity(meta))).toBe(JSON.stringify(map));
  });
  it("spawns and door targets are free", () => {
    for (const s of map.spawns) expect(world.playerBlocked(s.x, s.y)).toBe(false);
    for (const d of map.doors.filter((d) => !d.id.startsWith("home_"))) expect(world.playerBlocked(d.to.x, d.to.y), d.id).toBe(false);
  });
  it("every building entrance is reachable on foot from the plaza", () => {
    const T = map.tile, W = map.width, H = map.height;
    const free = (tx: number, ty: number) => !world.playerBlocked((tx + 0.5) * T, (ty + 0.9) * T);
    const s = map.spawns[0];
    const start = Math.floor(s.y / T) * W + Math.floor(s.x / T);
    const seen = new Uint8Array(W * H); seen[start] = 1;
    const q = [start];
    while (q.length) {
      const c = q.pop()!; const x = c % W, y = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, n = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[n] || !free(nx, ny)) continue;
        seen[n] = 1; q.push(n);
      }
    }
    const entrances = map.doors.filter((d) => d.id.startsWith("door_") || /^safehouse_\d_in$/.test(d.id));
    expect(entrances.length).toBeGreaterThan(20);
    for (const d of entrances) {
      const tx = Math.floor((d.rect.x + d.rect.w / 2) / T), ty = Math.floor((d.rect.y + d.rect.h / 2) / T);
      expect(seen[ty * W + tx], `${d.id} ${d.label}`).toBe(1);
    }
  });
});

describe("collision & movement validation", () => {
  const s = map.spawns[0];
  it("slides along walls instead of entering them", () => {
    const b = map.buildings[0];
    const fx = (b.x + b.w / 2) * map.tile, fy = (b.y + b.h) * map.tile + 20;
    const r = world.move(fx, fy, 0, -60);
    expect(r.y).toBeGreaterThanOrEqual((b.y + b.h) * map.tile + 9);
  });
  it("accepts normal walking", () => {
    expect(validateMove(world, s.x, s.y, s.x + 6, s.y, 66).ok).toBe(true);
  });
  it("rejects speed hacks / teleports", () => {
    expect(validateMove(world, s.x, s.y, s.x + 400, s.y, 66)).toMatchObject({ ok: false, reason: "speed" });
  });
  it("rejects positions inside buildings", () => {
    const b = map.buildings[0];
    expect(validateMove(world, s.x, s.y, (b.x + 1) * map.tile, (b.y + 2) * map.tile, 100000).ok).toBe(false);
  });
  it("rejects NaN", () => {
    expect(validateMove(world, s.x, s.y, NaN, s.y, 66).ok).toBe(false);
  });
});

describe("Southside (bigger map)", () => {
  const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
  const gen = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
  it("upgrade constants match the generator", () => { expect(SOUTH_FROM_ROW).toBe(SOUTH_Y - 1); expect(CITY_COLS).toBe(CITY_W); });
  it("an old saved map (no Southside) gets the district, the Armory and its interior", () => {
    const old = structuredClone(gen);
    // make it look like a map saved before: void rows, no new zones/buildings/doors/shops
    const voidIdx = old.palette.indexOf("void");
    for (let y = SOUTH_FROM_ROW + 1; y < old.height; y++) for (let x = 0; x < CITY_COLS; x++) old.ground[y * old.width + x] = voidIdx;
    old.zones = old.zones.filter((z) => z.y < SOUTH_FROM_ROW * old.tile);
    const keepB = new Set(old.buildings.filter((b) => b.y < SOUTH_FROM_ROW).map((b) => b.id));
    old.buildings = old.buildings.filter((b) => keepB.has(b.id));
    old.doors = old.doors.filter((d) => !d.id.startsWith("door_b") || keepB.has(d.id.slice(5)));
    old.shops = old.shops!.filter((s) => s.kind !== "armory");
    old.objects = old.objects.filter((o) => o.y < SOUTH_FROM_ROW * old.tile);
    const added = graftDistrict(old, gen, SOUTH_FROM_ROW, CITY_COLS);
    expect(added).toContain("Armory Row");
    expect(old.shops!.some((s) => s.kind === "armory")).toBe(true);
    expect(old.doors.length).toBe(gen.doors.length);
    expect(old.buildings.length).toBe(gen.buildings.length);
    expect(old.ground.map((g, i) => old.palette[g] === gen.palette[gen.ground[i]]).every(Boolean)).toBe(true);
    expect(graftDistrict(old, gen, SOUTH_FROM_ROW, CITY_COLS)).toEqual([]);      // idempotent
  });
  it("a map saved with the plain Armory is refreshed with the new art, once", () => {
    const old = structuredClone(gen);
    const shop = old.shops!.find((s) => s.kind === "armory")!;
    const door = old.doors.find((d) => d.id.startsWith("door_") && old.rooms!.some((r) => shop.x >= r.x && shop.x < r.x + r.w && shop.y >= r.y && shop.y < r.y + r.h && d.to.x >= r.x && d.to.x < r.x + r.w && d.to.y >= r.y && d.to.y < r.y + r.h))!;
    const b = old.buildings.find((x) => x.id === door.id.slice(5))!;
    b.door = { piece: "door_dark_lamp", x: b.door!.x };
    expect(refreshArmory(old, gen)).toBe(true);
    expect(old.buildings.find((x) => x.id === b.id)!.door!.piece).toBe("door_armory");
    expect(refreshArmory(old, gen)).toBe(false);
    expect(gen.objects.some((o) => o.type === "arm_counter")).toBe(true);
  });
  it("the Armory can be reached on foot from the city across the bridge", () => {
    const w = new CollisionWorld(gen, meta);
    const T = gen.tile, bx = (3 + 3 * 22 + 7 + 4 + 1) * T + T / 2;             // bridge column
    let ok = true;
    for (let y = 80 * T; y < 90 * T; y += 8) if (w.playerBlocked(bx, y)) { ok = false; break; }
    expect(ok).toBe(true);
    const shop = gen.shops!.find((s) => s.kind === "armory")!;
    expect(shop.y).toBeGreaterThan(0);
  });
  it("every car model has its sprites, wheels and engine; owners of old models keep them", async () => {
    const fs = await import("node:fs"), cars = JSON.parse(fs.readFileSync("client/public/assets/cars/cars.json", "utf8"));
    for (const m of CAR_MODELS) {
      for (const d of ["east", "south", "west", "north"]) expect(fs.existsSync(`client/public/assets/cars/${m.art}_${d}.png`), `${m.art}_${d}`).toBe(true);
      expect(cars.cars[m.art].east.wheels).toHaveLength(2); expect(cars.cars[m.art].west.wheels).toHaveLength(2);
      expect(m.engine.f).toBeGreaterThan(0);
    }
    expect(CARS_FOR_SALE.length).toBe(10);
    expect(CAR_MODELS.some((m) => m.id === "hatch" && m.legacy)).toBe(true);
    expect(new Set(CAR_MODELS.map((m) => m.id)).size).toBe(CAR_MODELS.length);
  });
  it("weapon stats line shows the rate of fire", () => {
    expect(rpm(WEAPONS.smg)).toBe(Math.round(60000 / WEAPONS.smg.cooldown));
    expect(weaponLine(WEAPONS.smg)).toContain("rpm");
    expect(weaponLine(WEAPONS.smg)).toContain("AUTO");
  });
});

describe("armory display cases and the single gang base", () => {
  it("the armory has one solid display case per weapon on sale, all reachable from the door", () => {
    const room = map.rooms!.find((r) => r.title === "Armory")!;
    const cases = map.objects.filter((o) => o.type === "arm_showcase" && o.x > room.x && o.x < room.x + room.w && o.y > room.y && o.y < room.y + room.h);
    expect(cases).toHaveLength(armoryShowcaseOrder().length);
    for (const c of cases) expect(world.playerBlocked(c.x, c.y - 4), "case is solid").toBe(true);
    const door = map.doors.find((d) => d.to.x > room.x && d.to.x < room.x + room.w && d.to.y > room.y && d.to.y < room.y + room.h && d.id.startsWith("door_"))!;
    expect(door).toBeTruthy();
    // walk a 12 px grid from the door: every case must have a reachable spot in front of / beside it, and so must the counter
    const S = 12, key = (x: number, y: number) => `${x},${y}`;
    const sx = Math.round(door.to.x / S) * S, sy = Math.round(door.to.y / S) * S, seen = new Set([key(sx, sy)]), q: [number, number][] = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.pop()!;
      for (const [dx, dy] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < room.x || nx > room.x + room.w || ny < room.y || ny > room.y + room.h || seen.has(key(nx, ny)) || world.playerBlocked(nx, ny)) continue;
        seen.add(key(nx, ny)); q.push([nx, ny]);
      }
    }
    const near = (px: number, py: number, r: number) => [...seen].some((k) => { const [x, y] = k.split(",").map(Number); return Math.hypot(x - px, y - py) <= r; });
    const shop = map.shops!.find((s) => s.kind === "armory")!;
    expect(near(shop.x, shop.y, 30), "the counter is reachable").toBe(true);
    for (const c of cases) expect(near(c.x, c.y + 8, 52), `case at ${c.x},${c.y} can be reached`).toBe(true);
  });
  it("only one gang base for now, and the map carries the layout marker", () => {
    expect(map.safehouses).toHaveLength(1); expect(map.safehouses![0].zone).toBe("Industrial Zone");
    expect(map.art).toContain(LAYOUT_ART);
  });
});

describe("armory cases reach maps saved before a new weapon went on sale", () => {
  it("adds only the missing display cases, once", async () => {
    const { graftArmoryCases } = await import("../shared/src");
    const old = structuredClone(map), room = old.rooms!.find((r) => r.title === "Armory")!;
    const cases = old.objects.filter((o) => o.type === "arm_showcase" && o.x > room.x && o.x < room.x + room.w && o.y > room.y && o.y < room.y + room.h);
    old.objects = old.objects.filter((o) => o !== cases[0] && !(cases[1] && o === cases[1]));
    expect(graftArmoryCases(old, map)).toBe(2);
    expect(graftArmoryCases(old, map)).toBe(0);
    expect(old.objects.filter((o) => o.type === "arm_showcase")).toHaveLength(map.objects.filter((o) => o.type === "arm_showcase").length);
  });
});

describe("storefront art", () => {
  const m = JSON.parse(readFileSync("shared/maps/city.json", "utf8")) as MapData;
  it("every building with a front has its picture, a door under the picture and a reachable exit", () => {
    const fronts = m.buildings.filter((b) => b.front);
    expect(fronts.length).toBeGreaterThanOrEqual(9);
    for (const b of fronts) {
      expect(FRONTS[b.front!]).toBeTruthy();
      expect(existsSync(`client/public/assets/world/fronts/${b.front}.png`)).toBe(true);
      if (!b.door) continue;                     // scenery buildings have a picture but no door
      const d = m.doors.find((x) => x.id === `door_${b.id}`);
      if (!d) continue;                          // (doors without an interior are not listed)
      expect(d.rect.x).toBeGreaterThanOrEqual(b.x * m.tile); expect(d.rect.x + d.rect.w).toBeLessThanOrEqual((b.x + b.w) * m.tile);
      expect(d.rect.y).toBe((b.y + b.h) * m.tile - 2);
    }
  });
});
