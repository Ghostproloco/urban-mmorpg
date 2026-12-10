// Skateboard and bike: bought at the Skatepark stall; "use" one from the bag to ride it (faster than running).
// Not indoors and not in the water. The server checks the speed like any other move.
import type { MapData, WorldMeta } from "./types";
import { placeStall } from "./pets";

export interface RideDef { id: string; name: string; price: number; /** speed, times RUN_SPEED */ speed: number; /** how high the rider stands */ lift: number }
export const RIDES: RideDef[] = [
  { id: "skateboard", name: "Monopatín", price: 800, speed: 1.4, lift: 5 },
  { id: "bike", name: "Bici", price: 1500, speed: 1.75, lift: 11 },
];
export const RIDE_BY_ID: Record<string, RideDef> = Object.fromEntries(RIDES.map((r) => [r.id, r]));
export const RIDE_SHOP_ID = "rides";
/** inside a building (rooms): no riding there */
export const inRoom = (map: MapData, x: number, y: number) => !!map.rooms?.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

export function ensureRideShop(map: MapData, meta: WorldMeta): boolean {
  return placeStall(map, meta, { zone: "Skatepark", object: "st_bikes", id: RIDE_SHOP_ID, kind: "rides", title: "Wheels & Boards", label: "WHEELS & BOARDS" });
}
