// Player homes. Each home is a pair of "plots" far from the city (like every interior): a front YARD with the house
// exterior, and the INTERIOR behind its door. The owner picks an exterior model and an interior model (walls; the floor
// is always wood) and furnishes the inside. Everything is validated on the server.
import type { Building, Dir, MapData, Rect, WorldMeta } from "./types";
import { layerFor, type EditOp } from "./edit";

export const PLOT_W = 26, PLOT_H = 20, PLOT_COLS = 8, PLOT_ROWS = 6, PLOT_GAP = 1;
export const YARD_W = 28, YARD_H = 20, YARD_BH = 6;   // yard size in tiles; the exterior building is always 6 tiles tall
export const HOME_CHANGE_PRICE = 250;      // switching to another exterior model (the first house is free)
export const MAX_FURNITURE = 150;

export interface Exterior { bw: number; facade: 2 | 4; wall: string; roof: string; flat?: boolean; door: string; windows: string[]; upper?: string[]; tree: string }
export interface HouseType { id: string; name: string; w: number; h: number; blurb: string; ext: Exterior }
/** w/h = interior footprint in tiles, walls included. Even widths so the door sits in the middle. */
export const HOUSE_TYPES: HouseType[] = [
  { id: "studio", name: "Cottage", w: 14, h: 10, blurb: "Cosy pink-roof cottage.",
    ext: { bw: 14, facade: 2, wall: "wall_cream", roof: "roof_red", door: "door_wood", windows: ["window_warm"], tree: "tree_pink" } },
  { id: "apartment", name: "Modern flat", w: 18, h: 11, blurb: "Clean modern lines, glass door.",
    ext: { bw: 18, facade: 4, wall: "wall_cream", roof: "roof_flat", flat: true, door: "door_glass_warm", windows: ["window_frame"], upper: ["window_plants"], tree: "tree_round" } },
  { id: "townhouse", name: "Brick townhouse", w: 16, h: 14, blurb: "Red brick, two floors, slate roof.",
    ext: { bw: 16, facade: 4, wall: "wall_brick_red", roof: "roof_slate", door: "door_wood_dark", windows: ["window_double"], upper: ["window_shutter"], tree: "tree_autumn" } },
  { id: "loft", name: "Industrial loft", w: 22, h: 12, blurb: "Dark brick, big shop windows.",
    ext: { bw: 22, facade: 4, wall: "wall_brick_dark", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_shop"], upper: ["window_frame"], tree: "tree_green" } },
  { id: "villa", name: "Garden villa", w: 22, h: 16, blurb: "Wooden villa with a green roof.",
    ext: { bw: 22, facade: 2, wall: "wall_wood", roof: "roof_metal", door: "door_wood_lamp", windows: ["window_wide_flowers"], tree: "tree_sakura" } },
  { id: "mansion", name: "Grand mansion", w: 24, h: 18, blurb: "Navy stone and a blue roof.",
    ext: { bw: 24, facade: 4, wall: "wall_navy", roof: "roof_blue", door: "door_double_dark", windows: ["window_double"], upper: ["window_blinds"], tree: "tree_lilac" } },
];

/** the floor is always wood; only the walls change */
export const HOME_FLOOR = "fl_oak";
export interface InteriorStyle { id: string; name: string; floor: string; wall: string }
export const INTERIOR_STYLES: InteriorStyle[] = [
  { id: "warm", name: "Cream", floor: HOME_FLOOR, wall: "cream" },
  { id: "walnut", name: "Red brick", floor: HOME_FLOOR, wall: "brick" },
  { id: "marble", name: "White marble", floor: HOME_FLOOR, wall: "marble_white" },
  { id: "concrete", name: "Concrete", floor: HOME_FLOOR, wall: "concrete" },
  { id: "navy", name: "Slate grey", floor: HOME_FLOOR, wall: "grey" },
  { id: "luxury", name: "Black marble", floor: HOME_FLOOR, wall: "marble_black" },
  { id: "timber", name: "Timber", floor: HOME_FLOOR, wall: "woodlit" },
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

export interface Housing { x0: number; y0: number; cols: number; rows: number; pw: number; ph: number; gap: number; yx0?: number }

export const houseType = (id: unknown) => HOUSE_TYPES.find((t) => t.id === id);
export const interiorStyle = (id: unknown) => INTERIOR_STYLES.find((s) => s.id === id);

export function growMap(map: MapData, newW: number, newH: number) {
  const oldW = map.width;
  let voidIdx = map.palette.indexOf("void");
  if (voidIdx < 0) { voidIdx = map.palette.length; map.palette.push("void"); }
  const ground = new Array<number>(newW * newH).fill(voidIdx);
  const rot = new Array<number>(newW * newH).fill(0);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < oldW; x++) {
    ground[y * newW + x] = map.ground[y * oldW + x];
    if (map.rot) rot[y * newW + x] = map.rot[y * oldW + x] ?? 0;
  }
  map.ground = ground; map.rot = rot; map.width = newW; map.height = newH;
}

const yardFront = (h: Housing, plot: number, T: number) => { const y = yardRect(h, plot); return { x: (y.x + YARD_W / 2) * T, y: (y.y + 2 + YARD_BH) * T + 34 }; };
const homeEntry = (h: Housing, plot: number, T: number) => { const r = plotRect(h, plot); return { x: (r.x + Math.floor(r.w / 2) + 0.5) * T, y: (r.y + r.h - 2) * T + 20 }; };

/** Add the housing region (interior plots + front yards) to a map that lacks it, and keep the doors of every plot
 *  correct (also upgrades saved/edited maps). Returns true if the map changed. */
export function ensureHousing(map: MapData): boolean {
  const T = map.tile;
  let changed = false;
  if (!map.housing) {
    changed = true;
    const x0 = map.width + 1, y0 = 1;
    growMap(map, x0 + PLOT_COLS * (PLOT_W + PLOT_GAP), Math.max(map.height, y0 + PLOT_ROWS * (PLOT_H + PLOT_GAP)));
    map.housing = { x0, y0, cols: PLOT_COLS, rows: PLOT_ROWS, pw: PLOT_W, ph: PLOT_H, gap: PLOT_GAP };
    map.rooms ??= [];
    for (let i = 0; i < PLOT_COLS * PLOT_ROWS; i++) { const r = plotRect(map.housing, i); map.rooms.push({ x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T, title: "Home" }); }
  }
  const h = map.housing;
  if (h.yx0 === undefined) {          // front yards: a second block to the right of the interiors
    changed = true;
    h.yx0 = h.x0 + h.cols * (h.pw + h.gap) + 1;
    growMap(map, h.yx0 + h.cols * (YARD_W + h.gap), Math.max(map.height, h.y0 + h.rows * (YARD_H + h.gap)));
    map.rooms ??= [];
    for (let i = 0; i < plotCount(h); i++) { const r = yardRect(h, i); map.rooms.push({ x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T, title: "Home yard" }); }
  }
  const out = map.spawns[0] ?? { x: 10 * T, y: 10 * T };
  const want = (id: string, d: { rect: Rect; to: { x: number; y: number; dir: Dir }; label: string }) => {
    const cur = map.doors.find((x) => x.id === id);
    if (!cur) { map.doors.push({ id, ...d }); changed = true; return; }
    if (JSON.stringify([cur.rect, cur.to, cur.label]) !== JSON.stringify([d.rect, d.to, d.label])) { cur.rect = d.rect; cur.to = d.to; cur.label = d.label; changed = true; }
  };
  for (let i = 0; i < plotCount(h); i++) {
    const r = plotRect(h, i), y = yardRect(h, i), front = yardFront(h, i, T), entry = homeEntry(h, i, T);
    // inside -> yard (the door in the bottom wall of the interior)
    want(`home_exit_${i}`, { rect: { x: (r.x + Math.floor(r.w / 2)) * T - 24, y: (r.y + r.h - 1) * T - 6, w: T + 48, h: 54 }, to: { ...front, dir: "south" }, label: "Go outside" });
    // yard -> inside (the front door of the exterior building)
    want(`home_door_${i}`, { rect: { x: front.x - 44, y: (y.y + 2 + YARD_BH) * T - 2, w: 88, h: 24 }, to: { ...entry, dir: "north" }, label: "Enter home" });
    // yard -> city (the gate)
    want(`home_gate_${i}`, { rect: { x: (y.x + YARD_W / 2 - 1) * T, y: (y.y + YARD_H - 1) * T + 18, w: 2 * T, h: 30 }, to: { ...out, dir: "south" }, label: "Leave to the city" });
  }
  return changed;
}

export function plotCount(h: Housing) { return h.cols * h.rows; }
export function plotRect(h: Housing, i: number): Rect {
  return { x: h.x0 + (i % h.cols) * (h.pw + h.gap), y: h.y0 + Math.floor(i / h.cols) * (h.ph + h.gap), w: h.pw, h: h.ph };
}
export function yardRect(h: Housing, i: number): Rect {
  return { x: (h.yx0 ?? 0) + (i % h.cols) * (YARD_W + h.gap), y: h.y0 + Math.floor(i / h.cols) * (YARD_H + h.gap), w: YARD_W, h: YARD_H };
}
function cellAt(map: MapData, px: number, py: number, x0: number, w: number, ph: number): number {
  const h = map.housing; if (!h) return -1;
  const tx = Math.floor(px / map.tile) - x0, ty = Math.floor(py / map.tile) - h.y0;
  if (tx < 0 || ty < 0) return -1;
  const col = Math.floor(tx / (w + h.gap)), row = Math.floor(ty / (ph + h.gap));
  if (col >= h.cols || row >= h.rows || tx % (w + h.gap) >= w || ty % (ph + h.gap) >= ph) return -1;
  return row * h.cols + col;
}
/** plot index of the INTERIOR containing a pixel position, or -1 */
export function plotAt(map: MapData, px: number, py: number): number { return map.housing ? cellAt(map, px, py, map.housing.x0, map.housing.pw, map.housing.ph) : -1; }
/** plot index of the front YARD containing a pixel position, or -1 */
export function yardAt(map: MapData, px: number, py: number): number { return map.housing?.yx0 === undefined ? -1 : cellAt(map, px, py, map.housing.yx0, YARD_W, YARD_H); }
/** home index (interior or yard) for private-space rules, or -1 in the city */
export function homeAreaAt(map: MapData, px: number, py: number): number { const a = plotAt(map, px, py); return a >= 0 ? a : yardAt(map, px, py); }
/** where a visitor appears: in the yard, in front of the door */
export function yardEntry(map: MapData, plot: number) { return yardFront(map.housing!, plot, map.tile); }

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

/** The exterior building of a home (what you see from the yard). Same pieces as the city buildings. */
export function exteriorBuilding(map: MapData, meta: WorldMeta, plot: number, type: HouseType): Building {
  const h = map.housing!, T = map.tile, y = yardRect(h, plot), e = type.ext, bm = meta.building;
  const W = e.bw * T, H = YARD_BH * T;
  const b: Building = { id: `home_${plot}_${type.id}`, x: y.x + Math.floor((YARD_W - e.bw) / 2), y: y.y + 2, w: e.bw, h: YARD_BH, facade: e.facade,
    wall: e.wall, roof: e.roof, flat: !!e.flat, cornice: e.wall.includes("brick_red") ? "cornice_red" : e.wall.includes("dark") || e.wall.includes("navy") ? "cornice_dark" : "cornice_cream",
    windows: [], roofProps: [] };
  const dm = bm[e.door], doorX = Math.round((W - dm.w) / 2);
  b.door = { piece: e.door, x: doorX };
  const place = (row: "ground" | "upper") => {
    const list = row === "ground" ? e.windows : (e.upper ?? e.windows);
    let x = 10, i = 0;
    for (;;) {
      const name = list[i % list.length], wm = bm[name];
      if (x + wm.w > W - 8) break;
      if (row === "ground" && x + wm.w > doorX - 6 && x < doorX + dm.w + 6) { x = doorX + dm.w + 10; continue; }
      b.windows.push({ piece: name, x, y: row === "ground" ? H - wm.h - 12 : H - e.facade * T + 8 });
      x += wm.w + 12; i++;
    }
  };
  place("ground");
  if (e.facade === 4) place("upper");
  return b;
}

/** Yard: grass, a path from the door to the gate, trees, lamps, flowers and a fence; plus the exterior building. */
export function buildYardOps(map: MapData, meta: WorldMeta, plot: number, type: HouseType): EditOp[] {
  const h = map.housing!, T = map.tile, y = yardRect(h, plot), e = type.ext, ops: EditOp[] = [];
  const cx = y.x + YARD_W / 2;
  const hash = (a: number, b: number) => ((a * 73856093) ^ (b * 19349663)) >>> 0;
  for (let ty = y.y; ty < y.y + YARD_H; ty++) for (let tx = y.x; tx < y.x + YARD_W; tx++) {
    const path = (tx === cx - 1 || tx === cx) && ty >= y.y + 2 + YARD_BH;
    const hh = hash(tx, ty) % 13;
    ops.push({ k: "tile", x: tx, y: ty, name: path ? "sidewalk1" : hh === 0 ? "grass_flowers" : hh < 4 ? "grass2" : "grass_lush" });
  }
  // clear previous yard props
  const px0 = y.x * T, px1 = (y.x + YARD_W) * T, py0 = y.y * T, py1 = (y.y + YARD_H) * T + 4;
  for (const layer of ["objects", "decals"] as const) for (const o of map[layer]) if (o.x >= px0 && o.x < px1 && o.y >= py0 && o.y <= py1) ops.push({ k: "obj-", layer, type: o.type, x: o.x, y: o.y });
  const put = (type: string, col: number, row: number, dx = 0) => ops.push({ k: "obj+", layer: layerFor(meta, type), type, x: Math.round((col + 0.5) * T + dx), y: Math.round((row + 1) * T - 6) });
  const by = y.y + 2, below = by + YARD_BH;
  put(e.tree, y.x + 2, y.y + 1); put(e.tree, y.x + YARD_W - 3, y.y + 1);
  put(e.tree, y.x + 3, y.y + 15); put(e.tree, y.x + YARD_W - 4, y.y + 15);
  put("bush_red", y.x + 5, below); put("bush_white", y.x + YARD_W - 6, below);
  put("planter_flowers", cx - 4, below); put("planter_flowers", cx + 3, below);
  put("lamp_classic", cx - 3, below + 3); put("lamp_classic", cx + 2, below + 3);
  put("flowers_mix", y.x + 7, below + 3); put("flowers_red", y.x + YARD_W - 8, below + 3);
  put("mailbox", cx + 2, y.y + 15);
  put("bench_wood", y.x + 8, y.y + 12);
  // fence across the yard just above the gate row, with a gap for the path
  const fy = y.y + YARD_H - 2;
  for (let c = y.x; c < y.x + YARD_W; c++) if (c < cx - 2 || c > cx + 1) put("fence_low", c, fy, 0);
  // exterior building
  for (const b of map.buildings) if (b.id.startsWith(`home_${plot}_`)) ops.push({ k: "bld-", id: b.id });
  ops.push({ k: "bld+", b: exteriorBuilding(map, meta, plot, type) });
  return ops;
}

/** Everything needed to build or rebuild a home: interior shell + yard + exterior. */
export const buildHomeOps = (map: MapData, meta: WorldMeta, plot: number, type: HouseType, style: InteriorStyle): EditOp[] =>
  [...buildHouseOps(map, meta, plot, type, style), ...buildYardOps(map, meta, plot, type)];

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
