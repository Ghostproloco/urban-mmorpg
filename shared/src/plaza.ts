import type { MapData } from "./types";

/** Central Plaza block (tiles) and the four lawn beds around its cherry trees, relative to it */
export const PLAZA = { x: 32, y: 32, size: 15 };
export const PLAZA_BEDS = [[0, 0], [12, 0], [0, 10], [12, 10]].map(([x, y]) => ({ x, y, w: 3, h: 5 }));
const MARK = "plaza-beds-v1";

/**
 * Lawn beds in the four corners of the Central Plaza. Only repaints untouched plaza paving, once per map (map.art),
 * so maps edited and saved by admins get the beds without losing any of their changes.
 */
export function ensurePlazaBeds(map: MapData): boolean {
  if (map.art?.includes(MARK)) return false;
  const T = map.tile, z = map.zones.find((q) => q.name === "Central Plaza");
  if (!z || z.x !== PLAZA.x * T || z.y !== PLAZA.y * T) return false;
  let grass = map.palette.indexOf("grass1");
  if (grass < 0) { grass = map.palette.length; map.palette.push("grass1"); }
  for (const b of PLAZA_BEDS) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = (PLAZA.y + b.y + y) * map.width + PLAZA.x + b.x + x;
    if (map.palette[map.ground[i]] === "pavers") map.ground[i] = grass;
  }
  map.art = [...(map.art ?? []), MARK];
  return true;
}
