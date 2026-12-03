import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CollisionWorld, validateMove, type MapData, type WorldMeta } from "../shared/src";
import { generateCity } from "../shared/src/city";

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
    const entrances = map.doors.filter((d) => d.id.startsWith("door_"));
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
