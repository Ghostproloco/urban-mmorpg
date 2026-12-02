import type { MapData } from "./types";
import { CollisionWorld } from "./collision";

/** A reproducible free sidewalk in the industrial district, shared by client and server. */
export function cityBase(map: MapData, world: CollisionWorld): { x: number; y: number } | null {
  const district = map.zones.find((z) => z.name === "Industrial Zone");
  if (!district) return null;
  const cx = district.x + district.w / 2, cy = district.y + district.h / 2;
  const choices: { x: number; y: number }[] = [];
  for (let y = district.y + map.tile; y < district.y + district.h - map.tile; y += map.tile)
    for (let x = district.x + map.tile; x < district.x + district.w - map.tile; x += map.tile) {
      const tx = Math.floor(x / map.tile), ty = Math.floor(y / map.tile);
      const ground = map.palette[map.ground[ty * map.width + tx]] ?? "";
      if (!/^(sidewalk|pavers|cobble|plaza|concrete)/.test(ground) || world.playerBlocked(x, y)) continue;
      choices.push({ x, y });
    }
  choices.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
  return choices[0] ?? null;
}
