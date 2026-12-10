// Lifeguard job: take a shift at the beach tower; now and then a bather gets into trouble in the sea.
// Swim out to them, tow them back to the sand and get paid. Daytime only (when the beach is open).
import type { MapData } from "./types";

export const LIFEGUARD_TOWER = "bch_lifeguard";
export const LIFEGUARD_RANGE = 90;                    // px from the tower to start / end a shift
export const LIFEGUARD_SHIFT_MS = 4 * 60_000;
export const RESCUE_TIME_MS = 45_000;                 // to reach a bather before they give up and paddle back alone
export const RESCUE_GRAB = 48;                        // px: close enough to take hold of them
export const RESCUE_REWARD: [number, number] = [90, 160];
export const RESCUE_XP = 12;
export const RESCUE_CALL_MS: [number, number] = [15_000, 30_000];

/** the lifeguard tower on the beach (where the shift starts), if the map has one */
export function lifeguardTower(map: MapData): { x: number; y: number } | null {
  const o = map.objects.find((q) => q.type === LIFEGUARD_TOWER);
  return o ? { x: o.x, y: o.y + 20 } : null;
}
