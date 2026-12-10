// Dancing and DJ booths: everybody dances to the same beat (the clock is shared), a DJ can "drop the beat".
import type { MapData } from "./types";

/** dance moves (index = id sent over the network) */
export const DANCES = ["Saltar", "Paso lateral", "Giro", "Groove"] as const;
/** one beat of the club music (120 BPM): dancers move on the same beat on every screen */
export const DANCE_BEAT_MS = 500;
export const DJ_BOOTH = "dj_booth";
export const DJ_RANGE = 80;
export const DJ_COOLDOWN_MS = 15_000;
/** how close to a booth (inside a room) the music and the party lights are on */
export const PARTY_RADIUS = 520;

/** the DJ booth within `r` px of (x, y), if any */
export function boothNear(map: MapData, x: number, y: number, r = DJ_RANGE) {
  let best: { x: number; y: number } | null = null, bd = r;
  for (const o of map.objects) {
    if (o.type !== DJ_BOOTH) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    if (d <= bd) { bd = d; best = { x: o.x, y: o.y }; }
  }
  return best;
}
