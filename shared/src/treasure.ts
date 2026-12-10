// Hidden treasures: 20 small chests tucked behind trees, crates and bins around the city. Walk over one to open it.
// The spots are worked out the same way on the client and the server from the map (seeded, no randomness at runtime).
import type { MapData, WorldMeta } from "./types";
import { CollisionWorld } from "./collision";
import { plotAt, yardAt } from "./housing";

export const TREASURE_COUNT = 20;
export const TREASURE_RANGE = 44;            // server accepts the pickup within this distance
export const TREASURE_REWARD = 150;
export const TREASURE_XP = 15;
export const TREASURE_BONUS = 600;           // every 5 found
export const TREASURE_ALL_REWARD = 5000;     // all 20 + the Explorer medal
export const treasureKey = (i: number) => `treasure_${i}`;
export const EXPLORER_MEDAL = "medal_explorer";

const HIDE_BEHIND = /^(tree_|pine|bush|crate|trash_bags|dumpster|barrel_|electric_box|recycle|planter|water_tower|plant_palm)/;
const SKIP_ZONES = new Set(["Combat Zone", "Combat Zone Gate", "Jail", "Admin House", "Industrial Base"]);

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const cache = new WeakMap<MapData, { x: number; y: number }[]>();
/** where the treasures are (same list on client and server) */
export function treasureSpots(map: MapData, meta: Pick<WorldMeta, "objects">): { x: number; y: number }[] {
  const hit = cache.get(map); if (hit) return hit;
  const world = new CollisionWorld(map, meta), r = rng(2026_12_10);
  const inRect = (x: number, y: number, z: { x: number; y: number; w: number; h: number }) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h;
  const ok = (x: number, y: number) => x > 96 && y > 200 && x < map.width * map.tile - 64 && y < map.height * map.tile - 64
    && !world.playerBlocked(x, y) && !world.isWater(x, y) && !world.playerBlocked(x, y + 14)
    && !map.rooms?.some((z) => inRect(x, y, z)) && !map.zones.some((z) => SKIP_ZONES.has(z.name) && inRect(x, y, z))
    && plotAt(map, x, y) < 0 && yardAt(map, x, y) < 0
    && !map.doors.some((d) => Math.hypot(d.rect.x + d.rect.w / 2 - x, d.rect.y + d.rect.h / 2 - y) < 90);
  // candidate hiding places: just behind or beside a tree, crate, bin...
  const cands: { x: number; y: number }[] = [];
  for (const o of map.objects) {
    if (!HIDE_BEHIND.test(o.type)) continue;
    const offs = [[30, 12], [-30, 12], [34, 6], [-34, 6]];          // beside it and a bit in front, so it peeks out
    const [dx, dy] = offs[Math.floor(r() * offs.length)];
    if (ok(o.x + dx, o.y + dy)) cands.push({ x: Math.round(o.x + dx), y: Math.round(o.y + dy) });
  }
  // spread them out: a 4x5 grid over the part of the city with hiding places, one per cell, never two close together
  const xs = cands.map((c) => c.x), ys = cands.map((c) => c.y), out: { x: number; y: number }[] = [];
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1, GX = 4, GY = 5;
  const far = (c: { x: number; y: number }) => out.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > 600);
  for (let s = 0; s < GX * GY; s++) {
    const cx = x0 + (x1 - x0) * (s % GX) / GX, cy = y0 + (y1 - y0) * Math.floor(s / GX) / GY;
    let pool = cands.filter((c) => c.x >= cx && c.x < cx + (x1 - x0) / GX && c.y >= cy && c.y < cy + (y1 - y0) / GY && far(c));
    if (!pool.length) pool = cands.filter(far);
    if (!pool.length) break;
    out.push(pool[Math.floor(r() * pool.length)]);
  }
  cache.set(map, out);
  return out;
}
const hideCache = new WeakMap<MapData, { x: number; y: number }[]>();
/** every outdoor spot beside a tree, crate, bin... (used by the golden chest event) */
export function hidingSpots(map: MapData, meta: Pick<WorldMeta, "objects">): { x: number; y: number }[] {
  const hit = hideCache.get(map); if (hit) return hit;
  const world = new CollisionWorld(map, meta);
  const inRect = (x: number, y: number, z: { x: number; y: number; w: number; h: number }) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h;
  const out: { x: number; y: number }[] = [];
  for (const [i, o] of map.objects.entries()) {
    if (!HIDE_BEHIND.test(o.type)) continue;
    const x = o.x + (i % 2 ? 30 : -30), y = o.y + 12;
    if (x > 96 && y > 200 && !world.playerBlocked(x, y) && !world.isWater(x, y) && !world.playerBlocked(x, y + 14)
      && !map.rooms?.some((z) => inRect(x, y, z)) && !map.zones.some((z) => SKIP_ZONES.has(z.name) && inRect(x, y, z))
      && plotAt(map, x, y) < 0 && yardAt(map, x, y) < 0) out.push({ x: Math.round(x), y: Math.round(y) });
  }
  hideCache.set(map, out);
  return out;
}
/** how many the player has found */
export const treasuresFound = (inv: Record<string, number>) => { let n = 0; for (let i = 0; i < TREASURE_COUNT; i++) if (inv[treasureKey(i)]) n++; return n; };
