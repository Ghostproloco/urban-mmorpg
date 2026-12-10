// The JAIL: a closed cell on the far east of the map with no door. Admins send players there (/jail, and /ban now
// jails instead of kicking); the server keeps them inside until the time is up. Deterministic and idempotent, so it
// can be added to the generated map and to maps saved by admins.
import type { MapData, WorldMeta } from "./types";
import { growMap } from "./housing";

export const JAIL_ROOM = "Jail";
export const JAIL_MAX_MIN = 7 * 24 * 60;
const IW = 14, IH = 11;

export function ensureJail(map: MapData, meta: WorldMeta): boolean {
  if (map.rooms?.some((r) => r.title === JAIL_ROOM)) return false;
  const T = map.tile, x0 = map.width + 2, ry = 2;
  const pal = (name: string) => { let i = map.palette.indexOf(name); if (i < 0) { i = map.palette.length; map.palette.push(name); } return i; };
  growMap(map, x0 + IW + 1, Math.max(map.height, ry + IH + 2));
  const set = (x: number, y: number, name: string) => { map.ground[y * map.width + x] = pal(name); };
  for (let dy = 0; dy < IH; dy++) for (let dx = 0; dx < IW; dx++) {
    const edge = dx === 0 || dx === IW - 1 || dy === IH - 1;
    set(x0 + dx, ry + dy, edge ? "wall_in_edge" : dy < 2 ? `wall_in_bsconcrete_${dy ? "b" : "t"}` : "fl_bs_concrete");
  }
  const obj = (type: string, dx: number, dy: number) => { if (meta.objects[type]) map.objects.push({ type, x: Math.round((x0 + dx) * T), y: Math.round((ry + dy) * T) }); };
  // two cells behind a fence line, a bench and a guard desk in the corridor
  for (const dx of [2.5, 4.5, 9.5, 11.5]) obj("arm_fence", dx, 6.2);
  obj("bed_single", 2, 4); obj("toilet", 5.5, 3.6); obj("bed_single", 9, 4); obj("toilet", 12.5, 3.6);
  obj("bench_stone", 4, 9); obj("bench_stone", 10, 9); obj("lamp_floor", 7, 3.5); obj("first_aid", 1.5, 9.6);
  const room = { x: x0 * T, y: ry * T, w: IW * T, h: IH * T };
  map.rooms ??= []; map.rooms.push({ ...room, title: JAIL_ROOM });
  map.zones.push({ ...room, name: JAIL_ROOM, safe: true });
  map.labels.push({ x: (x0 + IW / 2) * T, y: (ry + 0.45) * T, text: "CÁRCEL" });
  return true;
}

/** where a jailed player stands */
export function jailSpot(map: MapData) {
  const r = map.rooms?.find((q) => q.title === JAIL_ROOM);
  return r ? { x: r.x + r.w / 2, y: r.y + r.h - map.tile * 2.4 } : null;
}
