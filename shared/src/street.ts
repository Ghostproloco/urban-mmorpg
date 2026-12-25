import type { MapData } from "./types";
import { PLAZA } from "./plaza";

/** What a ground tile is, whatever variant the map painted there. Only the drawing uses this; rules keep using the tile names. */
export type Surface = "walk" | "plaza" | "stone" | "brick" | "fan" | "planks" | "lawn" | "dirt" | "gravel" | "sand" | "damp" | "tide" | "water" | "road" | "crossing" | "wall" | "cap" | "floor" | "void" | "other";

const CITY_COLS = 101;
const BLOCK_X = [10, 32, 54, 76], BLOCK_Y = [10, 32, 54, 95];
/** inside one of the 15x15 city blocks (not on the streets between them) */
export const inBlock = (x: number, y: number) => BLOCK_X.some((a) => x >= a && x < a + 15) && BLOCK_Y.some((a) => y >= a && y < a + 15);
export const inPlaza = (x: number, y: number) => x >= PLAZA.x && y >= PLAZA.y && x < PLAZA.x + PLAZA.size && y < PLAZA.y + PLAZA.size;

const SLABS = /^(sidewalk|pavers|plaza_light|arm_stone|cobble)/;

export function surfaceOf(name: string, block = false, plaza = false, city = true): Surface {
  if (!name || name === "void") return "void";
  if (name === "wall_in_edge") return "cap";
  if (name.startsWith("wall_")) return "wall";
  if (city && name === "floor_wood") return "planks";
  if (/^(fl_|floor_)/.test(name)) return "floor";
  if (name === "crosswalk_v") return "crossing";
  if (/^(asphalt|road_|manhole|drain|arrow_up|parking)/.test(name)) return "road";
  if (name.startsWith("grass")) return "lawn";
  if (name === "dirt") return "dirt";
  if (name === "arm_gravel") return "gravel";
  if (name === "sand") return "sand";
  if (name === "sand_damp") return "damp";
  if (name === "water_shore") return "tide";
  if (name.startsWith("water") && name !== "water_shore") return "water";
  if (plaza && (SLABS.test(name) || name === "brick_paving")) return "plaza";
  if (name === "brick_paving") return "brick";
  if (block && name === "cobble1") return "fan";
  if (block && /^(sidewalk_dark|arm_stone)/.test(name)) return "stone";
  if (block && /^(pavers|plaza_light)/.test(name)) return "plaza";
  if (SLABS.test(name)) return "walk";
  return "other";
}

export function surfaceAt(map: MapData, x: number, y: number): Surface {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return "void";
  return surfaceOf(map.palette[map.ground[y * map.width + x]] ?? "", inBlock(x, y), inPlaza(x, y), x < CITY_COLS);
}

const PAVED = new Set<Surface>(["walk", "plaza", "stone", "brick", "fan"]);
export const isPavement = (s: Surface) => PAVED.has(s);
export const isRoad = (s: Surface) => s === "road" || s === "crossing";
/** loose ground whose edges melt into each other instead of ending in a straight line */
export const isLoose = (s: Surface) => s === "dirt" || s === "gravel" || s === "sand" || s === "damp";
