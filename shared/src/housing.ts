// Player homes. Each home is a "plot" in a housing region on the far side of the map, away from the city
// (like every interior): the player is teleported there from the phone. The shell is built from a house type and
// an interior style; the inside starts empty and the owner furnishes it. All rules are validated on the server.
import type { Dir, MapData, Rect, WorldMeta } from "./types";
import type { EditOp } from "./edit";

export const PLOT_W = 26, PLOT_H = 20, PLOT_COLS = 8, PLOT_ROWS = 6, PLOT_GAP = 1;
export const HOME_CHANGE_PRICE = 250;      // switching to another house type (the first house is free)
export const MAX_FURNITURE = 150;

export interface HouseType { id: string; name: string; w: number; h: number; blurb: string }
/** w/h = footprint in tiles, walls included. Even widths so the door sits in the middle. */
export const HOUSE_TYPES: HouseType[] = [
  { id: "studio", name: "Studio", w: 14, h: 10, blurb: "Cosy single room. Easy to fill." },
  { id: "apartment", name: "Apartment", w: 18, h: 11, blurb: "Wide living space for a couple of zones." },
  { id: "townhouse", name: "Townhouse", w: 16, h: 14, blurb: "Tall and deep: room for bedroom and kitchen." },
  { id: "loft", name: "Loft", w: 22, h: 12, blurb: "Open-plan loft, great for parties." },
  { id: "villa", name: "Villa", w: 22, h: 16, blurb: "Big house with space for everything." },
  { id: "mansion", name: "Mansion", w: 24, h: 18, blurb: "The biggest place in the city." },
];

export interface InteriorStyle { id: string; name: string; floor: string; wall: string }
export const INTERIOR_STYLES: InteriorStyle[] = [
  { id: "warm", name: "Warm wood", floor: "fl_oak", wall: "cream" },
  { id: "walnut", name: "Dark walnut", floor: "fl_walnut", wall: "brick" },
  { id: "marble", name: "White marble", floor: "fl_marble_white", wall: "marble_white" },
  { id: "concrete", name: "Urban concrete", floor: "fl_slate", wall: "concrete" },
  { id: "navy", name: "Navy carpet", floor: "fl_carpet_blue", wall: "grey" },
  { id: "luxury", name: "Black marble", floor: "fl_marble_black", wall: "marble_black" },
];

export const FURNITURE: { id: string; name: string; items: string[] }[] = [
  { id: "living", name: "Living", items: ["sofa", "armchair", "table_coffee", "tv_stand", "bookshelf", "glass_cabinet", "dresser", "lamp_floor", "lamp_arc", "lamp_paper", "gaming_chair", "desk_gaming", "desk_laptop"] },
  { id: "bedroom", name: "Bedroom", items: ["bed_double", "bed_single", "nightstand", "wardrobe", "closet", "vanity", "shoe_rack"] },
  { id: "kitchen", name: "Kitchen", items: ["kitchen", "fridge", "stove", "kitchen_island", "table_dining", "pantry", "wine_rack", "sink_counter"] },
  { id: "bath", name: "Bath", items: ["shower", "bathtub", "toilet", "double_sink", "washer"] },
  { id: "plants", name: "Plants", items: ["plant_palm", "plant_monstera", "plant_snake", "plant_tall", "plant_stand", "plant_flowers", "plant_bonsai", "plant_bamboo", "cactus", "pot_plant", "pot_palm", "pot_flowers", "pot_topiary"] },
  { id: "fun", name: "Fun", items: ["treadmill", "weight_bench", "dumbbells", "dj_booth", "bar", "arcade_vending", "safe", "storage_shelf", "lockers", "statue", "filing", "bin_office", "crate", "barrel_wood"] },
  { id: "walls", name: "Walls", items: ["pic_city", "pic_mountain", "pic_wave", "pic_sunset", "pic_vinyl", "pic_jersey", "pic_mirror", "win_day", "win_night", "win_rain", "win_dusk", "win_arch", "curtain_beige", "curtain_black", "curtain_red", "curtain_white", "wall_lamp", "wall_sconce"] },
  { id: "rugs", name: "Rugs", items: ["rug_persian", "rug_navy", "rug_beige", "rug_diamond", "rug_round_beige", "rug_round_black", "rug_zebra", "rug_gold"] },
];
export const FURNITURE_IDS = new Set(FURNITURE.flatMap((c) => c.items));
/** price per piece by category; removing a piece gives back FURNITURE_REFUND of it */
export const FURNITURE_PRICES: Record<string, number> = { living: 60, bedroom: 80, kitchen: 90, bath: 70, plants: 25, fun: 75, walls: 30, rugs: 40 };
export const FURNITURE_REFUND = 0.5;
export const furniturePrice = (id: string) => FURNITURE_PRICES[FURNITURE.find((c) => c.items.includes(id))?.id ?? ""] ?? 0;

export interface HomeInfo { plot: number; type: string; style: string }

export interface Housing { x0: number; y0: number; cols: number; rows: number; pw: number; ph: number; gap: number }

export const houseType = (id: unknown) => HOUSE_TYPES.find((t) => t.id === id);
export const interiorStyle = (id: unknown) => INTERIOR_STYLES.find((s) => s.id === id);

/** Add the housing region to a map that lacks it (also upgrades saved/edited maps). Returns true if the map changed. */
export function ensureHousing(map: MapData): boolean {
  if (map.housing) return false;
  const gap = PLOT_GAP, oldW = map.width, T = map.tile;
  const x0 = oldW + 1, y0 = 1;
  const newW = x0 + PLOT_COLS * (PLOT_W + gap), newH = Math.max(map.height, y0 + PLOT_ROWS * (PLOT_H + gap));
  let voidIdx = map.palette.indexOf("void");
  if (voidIdx < 0) { voidIdx = map.palette.length; map.palette.push("void"); }
  const ground = new Array<number>(newW * newH).fill(voidIdx);
  const rot = new Array<number>(newW * newH).fill(0);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < oldW; x++) {
    ground[y * newW + x] = map.ground[y * oldW + x];
    if (map.rot) rot[y * newW + x] = map.rot[y * oldW + x] ?? 0;
  }
  map.ground = ground; map.rot = rot; map.width = newW; map.height = newH;
  map.housing = { x0, y0, cols: PLOT_COLS, rows: PLOT_ROWS, pw: PLOT_W, ph: PLOT_H, gap };
  const out = map.spawns[0] ?? { x: 10 * T, y: 10 * T };
  map.rooms ??= [];
  for (let i = 0; i < PLOT_COLS * PLOT_ROWS; i++) {
    const r = plotRect(map.housing, i);
    map.rooms.push({ x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T, title: "Home" });
    map.doors.push({ id: `home_exit_${i}`, rect: { x: (r.x + Math.floor(r.w / 2)) * T, y: (r.y + r.h - 1) * T + 18, w: T, h: 30 },
      to: { x: out.x, y: out.y, dir: "south" as Dir }, label: "Exit" });
  }
  return true;
}

export function plotCount(h: Housing) { return h.cols * h.rows; }
export function plotRect(h: Housing, i: number): Rect {
  return { x: h.x0 + (i % h.cols) * (h.pw + h.gap), y: h.y0 + Math.floor(i / h.cols) * (h.ph + h.gap), w: h.pw, h: h.ph };
}
/** plot index containing a pixel position, or -1 when the position is outside the housing region */
export function plotAt(map: MapData, px: number, py: number): number {
  const h = map.housing; if (!h) return -1;
  const tx = Math.floor(px / map.tile) - h.x0, ty = Math.floor(py / map.tile) - h.y0;
  if (tx < 0 || ty < 0) return -1;
  const col = Math.floor(tx / (h.pw + h.gap)), row = Math.floor(ty / (h.ph + h.gap));
  if (col >= h.cols || row >= h.rows || tx % (h.pw + h.gap) >= h.pw || ty % (h.ph + h.gap) >= h.ph) return -1;
  return row * h.cols + col;
}

/** Tile geometry of a built house inside its plot: footprint, floor area and door. */
export function houseLayout(h: Housing, plot: number, type: HouseType) {
  const r = plotRect(h, plot);
  const hx = r.x + Math.floor((r.w - type.w) / 2), hy = r.y + r.h - type.h;
  const gx = r.x + Math.floor(r.w / 2), bottom = r.y + r.h - 1;
  return { plot: r, hx, hy, w: type.w, h: type.h, gx, bottom,
    floor: { x0: hx + 1, x1: hx + type.w - 2, y0: hy + 2, y1: hy + type.h - 2 },       // inclusive tile range
    wallY: hy + 2 };
}

/** Tile/object operations that turn a plot into an empty (or furniture-preserving) house of the given type and style. */
export function buildHouseOps(map: MapData, meta: WorldMeta, plot: number, type: HouseType, style: InteriorStyle): EditOp[] {
  const h = map.housing!, T = map.tile, L = houseLayout(h, plot, type), ops: EditOp[] = [];
  const t = (x: number, y: number, name: string) => ops.push({ k: "tile", x, y, name });
  for (let y = L.plot.y; y < L.plot.y + L.plot.h; y++) for (let x = L.plot.x; x < L.plot.x + L.plot.w; x++) {
    const inside = x >= L.hx && x < L.hx + L.w && y >= L.hy && y < L.hy + L.h;
    if (!inside) { t(x, y, "void"); continue; }
    const lx = x - L.hx, ly = y - L.hy;
    if (ly === 0) t(x, y, `wall_in_${style.wall}_t`);
    else if (ly === 1) t(x, y, `wall_in_${style.wall}_b`);
    else if (lx === 0 || lx === L.w - 1 || ly === L.h - 1) t(x, y, x === L.gx && y === L.bottom ? style.floor : "wall_in_edge");
    else t(x, y, style.floor);
  }
  // keep furniture that still fits the new floor, drop the rest; the door mat is always kept/added
  const inFloor = (px: number, py: number) => px >= L.floor.x0 * T && px < (L.floor.x1 + 1) * T && py > L.floor.y0 * T && py <= (L.floor.y1 + 1) * T;
  const inPlot = (px: number, py: number) => px >= L.plot.x * T && px < (L.plot.x + L.plot.w) * T && py >= L.plot.y * T && py <= (L.plot.y + L.plot.h) * T + 4;
  const matX = Math.round((L.gx + 0.5) * T), matY = Math.round((L.bottom + 1) * T - 4);
  let hasMat = false;
  for (const layer of ["objects", "decals"] as const) for (const o of map[layer]) {
    if (!inPlot(o.x, o.y)) continue;
    if (o.type === "mat" && o.x === matX && o.y === matY) { hasMat = true; continue; }
    const wall = meta.objects[o.type]?.kind === "wall" && o.y === L.wallY * T - 10 && o.x >= L.floor.x0 * T && o.x < (L.floor.x1 + 1) * T;
    if (!wall && !inFloor(o.x, o.y)) ops.push({ k: "obj-", layer, type: o.type, x: o.x, y: o.y });
  }
  if (!hasMat) ops.push({ k: "obj+", layer: "decals", type: "mat", x: matX, y: matY });
  return ops;
}

/** Where a furniture piece lands for a clicked floor tile, or null when it is not allowed there. */
export function furnitureSpot(map: MapData, meta: WorldMeta, plot: number, type: HouseType, id: string, tx: number, ty: number): { layer: "objects" | "decals"; x: number; y: number } | null {
  const def = meta.objects[id];
  if (!def || !FURNITURE_IDS.has(id) || !Number.isInteger(tx) || !Number.isInteger(ty)) return null;
  const L = houseLayout(map.housing!, plot, type), T = map.tile;
  if (tx < L.floor.x0 || tx > L.floor.x1) return null;
  const x = Math.round((tx + 0.5) * T);
  if (def.kind === "wall") return { layer: "decals", x, y: L.wallY * T - 10 };
  if (ty < L.floor.y0 || ty > L.floor.y1) return null;
  if (def.kind === "decal") return { layer: "decals", x, y: Math.round((ty + 0.5) * T + def.h / 2) };
  return { layer: "objects", x, y: Math.round((ty + 1) * T - 6) };
}

/** Furniture currently placed in a plot (everything except the door mat). */
export function furnitureIn(map: MapData, plot: number) {
  const r = plotRect(map.housing!, plot), T = map.tile;
  const inside = (o: { x: number; y: number }) => o.x >= r.x * T && o.x < (r.x + r.w) * T && o.y >= r.y * T && o.y <= (r.y + r.h) * T + 4;
  return [...map.objects, ...map.decals].filter((o) => o.type !== "mat" && inside(o));
}
