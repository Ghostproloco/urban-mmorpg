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

// ---- colours: repaint your board / bike at the Wheels & Boards stall (inv `ridecol_<ride>` = colour index + 1)
export interface RideColor { id: string; name: string; hex: string; rgb: [number, number, number] }
export const RIDE_COLORS: RideColor[] = [
  { id: "red", name: "Rojo", hex: "#d6403a", rgb: [214, 64, 58] },
  { id: "blue", name: "Azul", hex: "#288cdc", rgb: [40, 140, 220] },
  { id: "green", name: "Verde", hex: "#3caa50", rgb: [60, 170, 80] },
  { id: "yellow", name: "Amarillo", hex: "#f0c030", rgb: [240, 192, 48] },
  { id: "pink", name: "Rosa", hex: "#f06eb4", rgb: [240, 110, 180] },
  { id: "purple", name: "Morado", hex: "#8c50dc", rgb: [140, 80, 220] },
  { id: "black", name: "Negro", hex: "#3a3a46", rgb: [58, 58, 70] },
  { id: "white", name: "Blanco", hex: "#e8eaf0", rgb: [232, 234, 240] },
];
export const RIDE_PAINT_PRICE = 150;
/** colour the ride starts with */
export const RIDE_DEFAULT_COLOR: Record<string, number> = { skateboard: 0, bike: 1 };
export const rideColorKey = (ride: string) => `ridecol_${ride}`;
export const rideColorOf = (inv: Record<string, number>, ride: string) => {
  const c = (inv[rideColorKey(ride)] ?? 0) - 1;
  return c >= 0 && c < RIDE_COLORS.length ? c : RIDE_DEFAULT_COLOR[ride] ?? 0;
};

// ---- tricks in the Skatepark while riding: chain them (each within RIDE_COMBO_MS of the last) for more points.
// A combo of 3+ tricks pays points / 10 dollars, at most RIDE_TRICK_HOURLY_CAP an hour.
export const RIDE_TRICKS = [
  { id: "ollie", name: "Ollie", pts: 10 },
  { id: "kickflip", name: "Kickflip", pts: 20 },
  { id: "spin", name: "360", pts: 30 },
] as const;
export const RIDE_TRICK_CD_MS = 1100;
export const RIDE_COMBO_MS = 3000;
export const RIDE_COMBO_MAX_MULT = 5;
export const RIDE_TRICK_HOURLY_CAP = 300;
export const RIDE_TRICK_ZONE = "Skatepark";
