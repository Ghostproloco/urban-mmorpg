import type { MapData } from "./types";
import { PLAZA } from "./plaza";

/** tiles drawn with the composed street ground (the plaza block and the streets around it) */
export const STREET_AREA = { x: PLAZA.x - 7, y: PLAZA.y - 7, w: PLAZA.size + 14, h: PLAZA.size + 14 };

export type Surface = "walk" | "plaza" | "lawn" | "road" | "crossing" | "other";
const PAVED = /^(sidewalk|pavers|plaza_light|cobble|arm_stone|brick_paving)/;

/** what a ground tile is, whatever variant the map painted there (mossy, dark or lone paver slabs are all just pavement) */
export function surfaceOf(name: string, inPlaza = false): Surface {
  if (PAVED.test(name)) return inPlaza ? "plaza" : "walk";
  if (name.startsWith("grass")) return "lawn";
  if (name === "crosswalk_v") return "crossing";
  if (/^(asphalt|road_|manhole|drain|arrow_up|parking)/.test(name)) return "road";
  return "other";
}

export function surfaceAt(map: MapData, x: number, y: number): Surface {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return "other";
  const p = PLAZA, inPlaza = x >= p.x && y >= p.y && x < p.x + p.size && y < p.y + p.size;
  return surfaceOf(map.palette[map.ground[y * map.width + x]] ?? "", inPlaza);
}

export const isPavement = (s: Surface) => s === "walk" || s === "plaza";
export const isRoad = (s: Surface) => s === "road" || s === "crossing";
