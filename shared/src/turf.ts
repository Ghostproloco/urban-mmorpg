// Gang turf: besides the Industrial Base, four districts have a flag that gangs can take. Server and client compute the
// same flag position from the map.
import type { MapData } from "./types";
import type { CollisionWorld } from "./collision";

export const TURF_ZONES = ["Eastside", "Skatepark", "Nightlife", "Harbor Front"] as const;
export const TURF_REQUIRED = 20;          // seconds the gang must hold the flag alone
export const TURF_RADIUS = 68;
export const TURF_TAX = 40;               // $ per owned turf, every minute, to each online member of the owning gang
export const TURF_TAX_MS = 60_000;

/** a free walkable spot near the centre of a zone */
export function turfPoint(map: MapData, world: CollisionWorld, zoneName: string): { x: number; y: number } | null {
  const z = map.zones.find((q) => q.name === zoneName);
  if (!z) return null;
  const cx = z.x + z.w / 2, cy = z.y + z.h / 2;
  let best: { x: number; y: number; d: number } | null = null;
  for (let y = z.y + map.tile; y < z.y + z.h - map.tile; y += map.tile / 2)
    for (let x = z.x + map.tile; x < z.x + z.w - map.tile; x += map.tile / 2) {
      if (world.playerBlocked(x, y) || world.playerBlocked(x + 40, y) || world.playerBlocked(x - 40, y) || world.playerBlocked(x, y + 30) || world.playerBlocked(x, y - 30)) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (!best || d < best.d) best = { x, y, d };
    }
  return best ? { x: best.x, y: best.y } : null;
}

export interface TurfInfo { zone: string; x: number; y: number; owner: string | null; challenger: string | null; progress: number; required: number }
export interface GangRank { tag: string; name: string; baseMs: number; turfMs: number; baseOwner: boolean; turfs: number }

/** "3h 12m" / "45m" / "20s" */
export function holdText(ms: number): string {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m` : `${s}s`;
}
