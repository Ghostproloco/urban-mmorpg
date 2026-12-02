// Deterministic generator for the starting city. Produces plain MapData JSON that
// the map editor can later load, edit and save. Buildings are assembled from
// modular pieces (wall patch, roof patch, windows, door, cornice, roof props).
import type { Building, Dir, MapData, Placed, WorldMeta, Zone } from "./types";

const T = 48;
const M = 3;           // outer margin (tiles)
const C = 7;           // road corridor: 2 sidewalk + 3 asphalt + 2 sidewalk
const B = 15;          // block size
const NX = 4, NY = 3;
export const CITY_W = 2 * M + (NX + 1) * C + NX * B;          // 101
const BEACH_SAND = 4, BEACH_WATER = 7;
export const CITY_H = M + (NY + 1) * C + NY * B + BEACH_SAND + BEACH_WATER; // 87
const ROOM_W = 13, ROOM_H = 10, ROOM_COLS = 5;
export const MAP_W = CITY_W + 2 + ROOM_COLS * (ROOM_W + 1);
export const MAP_H = CITY_H;

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type InteriorKind = "house" | "shop" | "cafe" | "restaurant" | "hospital" | "police" | "bank" | "gym" | "club" | "warehouse" | "hq";

export function generateCity(meta: WorldMeta, seed = 1337): MapData {
  const R = rng(seed);
  const pick = <V>(a: V[]) => a[Math.floor(R() * a.length)];
  const palette: string[] = [];
  const pal = (name: string) => {
    let i = palette.indexOf(name);
    if (i < 0) { i = palette.length; palette.push(name); }
    return i;
  };
  const ground = new Array<number>(MAP_W * MAP_H).fill(pal("void"));
  const rot = new Array<number>(MAP_W * MAP_H).fill(0);
  const set = (x: number, y: number, name: string, r = 0) => {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    ground[y * MAP_W + x] = pal(name); rot[y * MAP_W + x] = r;
  };
  const fill = (x: number, y: number, w: number, h: number, name: string | (() => string)) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, typeof name === "string" ? name : name());
  };
  const grass = () => { const v = R(); return v < 0.06 ? "grass_flowers" : v < 0.35 ? "grass2" : v < 0.55 ? "grass3" : "grass1"; };

  const objects: Placed[] = [];
  const decals: Placed[] = [];
  const buildings: Building[] = [];
  const doors: MapData["doors"] = [];
  const zones: Zone[] = [];
  const labels: MapData["labels"] = [];
  const spawns: MapData["spawns"] = [];
  const rooms: NonNullable<MapData["rooms"]> = [];
  /** place an object on tile (tx, ty): feet at bottom-centre of the tile */
  const obj = (type: string, tx: number, ty: number, dx = 0, dy = 0) => {
    if (!meta.objects[type]) throw new Error("unknown object " + type);
    objects.push({ type, x: Math.round((tx + 0.5) * T + dx), y: Math.round((ty + 1) * T - 6 + dy) });
  };
  const decal = (type: string, px: number, py: number) => decals.push({ type, x: Math.round(px), y: Math.round(py) });

  // ---------- base terrain ----------
  fill(0, 0, CITY_W, CITY_H, grass);

  // ---------- roads ----------
  const vx = (k: number) => M + k * (C + B);
  const hy = (k: number) => M + k * (C + B);
  const roadTop = hy(0), roadBottom = hy(NY) + C;    // vertical road extent
  const roadLeft = vx(0), roadRight = vx(NX) + C;
  for (let k = 0; k <= NX; k++) {
    const x = vx(k);
    for (let y = roadTop; y < roadBottom; y++) {
      set(x, y, "sidewalk1"); set(x + 1, y, "sidewalk2");
      set(x + 2, y, "asphalt"); set(x + 3, y, "road_dash_v"); set(x + 4, y, "asphalt");
      set(x + 5, y, "sidewalk2"); set(x + 6, y, "sidewalk1");
    }
  }
  for (let k = 0; k <= NY; k++) {
    const y = hy(k);
    for (let x = roadLeft; x < roadRight; x++) {
      const inV = (x - M) % (C + B) < C;   // inside a vertical corridor
      const off = (x - M) % (C + B);
      for (let j = 0; j < C; j++) {
        if (inV && off >= 2 && off <= 4 && (j === 0 || j === 1 || j === 5 || j === 6)) {
          // vertical road crossing this horizontal corridor's sidewalk rows -> crosswalk
          set(x, y + j, j === 1 || j === 5 ? "crosswalk_v" : "asphalt");
          continue;
        }
        if (j === 0 || j === 6) { if (!inV) set(x, y + j, "sidewalk1"); continue; }
        if (j === 1 || j === 5) { if (!inV) set(x, y + j, "sidewalk2"); continue; }
        if (inV && off >= 2 && off <= 4) { set(x, y + j, "asphalt"); continue; }   // intersection
        if (inV && (off === 1 || off === 5)) { set(x, y + j, "crosswalk_v", 1); continue; }
        set(x, y + j, j === 3 ? "road_dash_v" : "asphalt", j === 3 ? 1 : 0);
      }
    }
  }
  // street furniture along corridors
  for (let k = 0; k <= NX; k++) {
    const x = vx(k);
    for (let y = roadTop + 3; y < roadBottom - 2; y += 6) {
      const inH = (y - M) % (C + B) < C;
      if (inH) continue;
      obj("lamp_curved", x, y, 8);
      obj("lamp_curved", x + 6, y + 3, -8);
      if (R() < 0.3) obj(pick(["trash", "recycle"]), x, y + 2);
    }
  }
  for (let k = 0; k <= NY; k++) {
    const y = hy(k);
    for (let x = roadLeft + 4; x < roadRight - 2; x += 7) {
      if ((x - M) % (C + B) < C + 1) continue;
      obj("lamp_double", x, y, 0, 4);
      if (R() < 0.35) obj(pick(["trash", "parking_meter", "bench_metal"]), x + 2, y);
    }
  }

  // ---------- beach & harbour ----------
  const beachY = roadBottom;
  fill(0, beachY, CITY_W, BEACH_SAND, "sand");
  fill(0, beachY + BEACH_SAND, CITY_W, 1, "shore_n");
  fill(0, beachY + BEACH_SAND + 1, CITY_W, BEACH_WATER - 1, () => (R() < 0.5 ? "water1" : "water2"));
  // pier into the water (walkable wooden deck)
  const pierX = vx(3) + C + 4;
  fill(pierX, beachY + BEACH_SAND, 4, BEACH_WATER - 1, "floor_wood");
  fill(pierX - 4, beachY + BEACH_SAND + 3, 12, 2, "floor_wood");
  for (let i = 0; i < 6; i++) obj("palm", 4 + i * 15 + Math.floor(R() * 5), beachY + 1);
  obj("cafe_table", 22, beachY + 1); obj("cafe_table", 58, beachY + 2);
  zones.push({ name: "Beach", x: 0, y: beachY * T, w: CITY_W * T, h: BEACH_SAND * T });
  zones.push({ name: "Harbor", x: (pierX - 4) * T, y: (beachY + BEACH_SAND) * T, w: 12 * T, h: 6 * T });
  labels.push({ x: (pierX + 2) * T, y: (beachY + BEACH_SAND + 1) * T, text: "HARBOR" });

  // ---------- margins ----------
  for (let x = 1; x < CITY_W - 1; x += 3) obj(pick(["tree_green", "pine", "tree_green", "tree_orange"]), x, 1, R() * 10 - 5);
  for (let y = 5; y < beachY - 1; y += 3) {
    obj(pick(["pine", "tree_green"]), 1, y);
    obj(pick(["pine", "tree_green"]), CITY_W - 2, y);
  }

  // ---------- interiors ----------
  let roomIdx = 0;
  const makeRoom = (kind: InteriorKind, title: string, wall: string, outside: { x: number; y: number }) => {
    const rx = CITY_W + 2 + (roomIdx % ROOM_COLS) * (ROOM_W + 1);
    const ry = 1 + Math.floor(roomIdx / ROOM_COLS) * (ROOM_H + 1);
    roomIdx++;
    const floor = ({ house: "floor_wood", shop: "floor_tile_light", cafe: "floor_checker", restaurant: "floor_parquet",
      hospital: "floor_tile_light", police: "floor_tile_dark", bank: "floor_marble", gym: "floor_wood_dark",
      club: "floor_tile_dark", warehouse: "sidewalk_dark", hq: "floor_wood_dark" } as Record<InteriorKind, string>)[kind];
    fill(rx, ry, ROOM_W, 2, wall);
    fill(rx, ry, 1, ROOM_H, "wall_dark"); fill(rx + ROOM_W - 1, ry, 1, ROOM_H, "wall_dark");
    fill(rx, ry + ROOM_H - 1, ROOM_W, 1, "wall_dark");
    fill(rx + 1, ry + 2, ROOM_W - 2, ROOM_H - 3, floor);
    const gx = rx + Math.floor(ROOM_W / 2);
    set(gx, ry + ROOM_H - 1, floor);
    labels.push({ x: (rx + ROOM_W / 2) * T, y: (ry + 1) * T, text: title });
    rooms.push({ x: rx * T, y: ry * T, w: ROOM_W * T, h: ROOM_H * T, title });
    // furniture
    const f = (t: string, lx: number, ly: number) => obj(t, rx + lx, ry + ly);
    const furn: Record<InteriorKind, () => void> = {
      house: () => { f("cafe_table", 3, 4); f("pot_palm", 1, 2); f("pot_plant", 11, 2); f("bench_wood", 9, 6); },
      shop: () => { f("pot_plant", 1, 2); f("pot_flowers", 11, 2); f("bench_stone", 3, 5); f("bench_stone", 9, 5); f("notice_board", 6, 2); },
      cafe: () => { f("cafe_table", 3, 3); f("cafe_table", 9, 3); f("cafe_table", 3, 6); f("pot_topiary", 11, 6); f("snack_vending", 1, 2); },
      restaurant: () => { f("cafe_table", 3, 4); f("cafe_table", 6, 6); f("cafe_table", 9, 4); f("pot_palm", 1, 2); f("pot_palm", 11, 2); },
      hospital: () => { f("bench_metal", 3, 3); f("bench_metal", 3, 6); f("pot_plant", 11, 2); f("snack_vending", 9, 2); f("notice_board", 6, 2); },
      police: () => { f("notice_board", 3, 2); f("bench_metal", 9, 4); f("electric_box", 11, 2); f("barrier", 6, 5); },
      bank: () => { f("pot_palm", 1, 2); f("pot_palm", 11, 2); f("bench_stone", 4, 6); f("bench_stone", 8, 6); f("notice_board", 6, 2); },
      gym: () => { f("bench_metal", 3, 4); f("bench_metal", 8, 4); f("snack_vending", 11, 2); f("barrier_red", 6, 6); },
      club: () => { f("arcade_vending", 2, 2); f("arcade_vending", 10, 2); f("bollard_light", 4, 5); f("bollard_light", 8, 5); f("snack_vending", 6, 2); },
      warehouse: () => { f("barrier_yellow", 3, 4); f("cone", 8, 5); f("cone", 9, 5); f("electric_box", 11, 2); },
      hq: () => { f("cafe_table", 6, 5); f("arcade_vending", 1, 2); f("bench_metal", 10, 6); f("electric_box", 11, 2); },
    };
    furn[kind]();
    const exitId = `exit_${roomIdx}`;
    doors.push({ id: exitId, rect: { x: gx * T, y: (ry + ROOM_H - 1) * T + 18, w: T, h: 30 }, to: { ...outside, dir: "south" }, label: "Exit" });
    return { x: (gx + 0.5) * T, y: (ry + ROOM_H - 2) * T + 20 };
  };

  // ---------- buildings ----------
  const bmeta = meta.building;
  let bid = 0;
  const building = (o: {
    x: number; y: number; w: number; h: number; facade: 2 | 4; wall: string; roof: string; flat?: boolean;
    door?: string; windows?: string[]; upper?: string[]; sign?: string; kind?: InteriorKind; title?: string; garage?: string;
  }) => {
    const id = `b${bid++}`;
    const W = o.w * T, H = o.h * T;
    const b: Building = { id, x: o.x, y: o.y, w: o.w, h: o.h, facade: o.facade, wall: o.wall, roof: o.roof,
      flat: !!o.flat, cornice: o.wall.includes("brick_red") ? "cornice_red" : o.wall.includes("dark") || o.wall.includes("navy") ? "cornice_dark" : "cornice_cream",
      windows: [], roofProps: [], sign: o.sign };
    const front = o.door ?? o.garage;
    const dm = front ? bmeta[front] : undefined;
    let doorX = 0;
    if (dm) {
      doorX = Math.round((W - dm.w) / 2);
      b.door = { piece: front!, x: doorX };
    }
    // ground-floor windows left and right of the door
    const wins = o.windows ?? ["window_double"];
    const place = (row: "ground" | "upper") => {
      const list = row === "ground" ? wins : (o.upper ?? wins);
      let x = 10; let i = 0;
      while (true) {
        const name = list[i % list.length]; const wm = bmeta[name];
        if (x + wm.w > W - 8) break;
        if (row === "ground" && dm && x + wm.w > doorX - 6 && x < doorX + dm.w + 6) { x = doorX + dm.w + 10; continue; }
        const y = row === "ground" ? H - wm.h - 12 : H - o.facade * T + 8;
        b.windows.push({ piece: name, x, y });
        x += wm.w + 12; i++;
      }
    };
    place("ground");
    if (o.facade === 4) place("upper");
    if (o.flat) {
      const roofH = (o.h - o.facade) * T;
      const props = ["ac_unit", "solar", "dish"];
      for (let i = 0; i < Math.min(3, Math.floor(o.w / 3)); i++) {
        const piece = pick(props); const pm = meta.objects[piece];
        b.roofProps!.push({ piece,
          x: 16 + i * Math.floor((W - 32) / 3) + Math.floor(R() * 10), y: Math.max(6, Math.floor(roofH / 2 - pm.h / 2)) });
      }
    }
    buildings.push(b);
    if (dm && o.kind) {
      const outside = { x: o.x * T + doorX + dm.w / 2, y: (o.y + o.h) * T + 30 };
      const inside = makeRoom(o.kind, o.title ?? o.sign ?? "Home", o.wall, outside);
      doors.push({ id: `door_${id}`, rect: { x: o.x * T + doorX + 4, y: (o.y + o.h) * T - 2, w: dm.w - 8, h: 22 },
        to: { x: inside.x, y: inside.y, dir: "north" as Dir }, label: o.title ?? o.sign ?? "Enter" });
    }
    return b;
  };

  const block = (i: number, j: number) => ({ x: vx(i) + C, y: hy(j) + C });
  const walls = ["wall_brick_red", "wall_cream", "wall_brick_light", "wall_wood", "wall_brick_dark"];
  const roofs = ["roof_red", "roof_blue", "roof_slate"];
  const houseWins = ["window_double", "window_plants", "window_wide_flowers", "window_shutter", "window_frame"];
  const houseDoors = ["door_wood", "door_wood_light", "door_wood_lamp", "door_intercom", "door_wood_dark"];

  const residential = (i: number, j: number, name: string) => {
    const { x, y } = block(i, j);
    fill(x, y + 6, B, 2, "pavers");
    for (const [lx, ly] of [[0, 0], [8, 0], [0, 8], [8, 8]]) {
      const two = R() < 0.4;
      building({ x: x + lx + (lx ? 1 : 0), y: y + ly, w: 6, h: two ? 6 : 6, facade: two ? 4 : 2, wall: pick(walls), roof: pick(roofs),
        door: pick(houseDoors), windows: [pick(houseWins)], upper: [pick(houseWins)], kind: "house", title: "House" });
    }
    obj(pick(["tree_green", "tree_pink"]), x + 7, y + 4); obj("bush_red", x + 7, y + 12);
    obj("lamp_classic", x + 7, y + 7); obj("bench_wood", x + 3, y + 7, 0, -4); obj("bench_wood", x + 11, y + 7, 0, -4);
    obj(pick(["bush1", "bush_white", "bush_purple"]), x, y + 14); obj(pick(["bush1", "bush2"]), x + 14, y + 14);
    zones.push({ name, x: x * T, y: y * T, w: B * T, h: B * T });
  };

  // Row 0
  residential(0, 0, "Maple Residences");
  { // Park with basketball court
    const { x, y } = block(1, 0);
    fill(x, y + 7, B, 1, "dirt"); fill(x + 7, y, 1, B, "dirt");
    const cm = meta.objects.court;
    decal("court", (x + 3.6) * T, (y + 0.6) * T + cm.h);
    for (const [tx, ty] of [[10, 1], [13, 2], [11, 4], [9, 10], [13, 11], [1, 10], [3, 13], [12, 13]]) obj(pick(["tree_green", "tree_orange", "willow", "tree_pink"]), x + tx, y + ty);
    obj("bench_wood", x + 2, y + 8); obj("bench_wood", x + 5, y + 8); obj("lamp_globe", x + 6, y + 6); obj("lamp_globe", x + 8, y + 8);
    obj("bush_white", x + 10, y + 8); obj("rocks", x + 4, y + 11); obj("stump", x + 12, y + 7); obj("log", x + 1, y + 13);
    zones.push({ name: "Sunset Park", x: x * T, y: y * T, w: B * T, h: B * T });
    labels.push({ x: (x + 7.5) * T, y: (y + 7.5) * T, text: "SUNSET PARK" });
  }
  { // Commercial district
    const { x, y } = block(2, 0);
    fill(x, y, B, B, "sidewalk_dark");
    building({ x, y, w: 7, h: 6, facade: 4, wall: "wall_brick_light", roof: "roof_flat", flat: true, door: "door_intercom", windows: ["window_blinds"], upper: ["window_frame"], kind: "house", title: "Apartments" });
    building({ x: x + 8, y, w: 7, h: 6, facade: 4, wall: "wall_cream", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_frame"], upper: ["window_plants"], kind: "house", title: "Apartments" });
    obj("cafe_table", x + 3, y + 7); obj("cafe_table", x + 11, y + 7); obj("planter_flowers", x + 7, y + 7);
    building({ x, y: y + 9, w: 5, h: 6, facade: 4, wall: "wall_navy", roof: "roof_flat", flat: true, door: "door_neon", windows: ["window_shop"], upper: ["window_small"], sign: "STREETWEAR", kind: "shop", title: "Clothing Store" });
    building({ x: x + 5, y: y + 9, w: 5, h: 6, facade: 4, wall: "wall_wood", roof: "roof_flat", flat: true, door: "door_glass_warm", windows: ["window_warm"], upper: ["window_plants"], sign: "CAFE", kind: "cafe", title: "Cafe" });
    building({ x: x + 10, y: y + 9, w: 5, h: 6, facade: 4, wall: "wall_brick_red", roof: "roof_flat", flat: true, door: "door_wood_lamp", windows: ["window_warm"], upper: ["window_wide_flowers"], sign: "RESTAURANT", kind: "restaurant", title: "Restaurant" });
    zones.push({ name: "Commercial District", x: x * T, y: y * T, w: B * T, h: B * T });
  }
  residential(3, 0, "Oak Hill Residences");

  // Row 1
  { // Industrial
    const { x, y } = block(0, 1);
    fill(x, y, B, B, "sidewalk_dark");
    building({ x, y, w: 7, h: 6, facade: 2, wall: "wall_dark", roof: "roof_metal", garage: "garage_industrial", windows: ["window_small"], kind: "warehouse", title: "Warehouse" });
    building({ x: x + 8, y, w: 7, h: 6, facade: 2, wall: "wall_brick_dark", roof: "roof_metal", garage: "garage_lamps", windows: ["window_small"], kind: "warehouse", title: "Workshop" });
    fill(x, y + 8, B, 7, "asphalt");
    for (let k = 0; k < 6; k++) set(x + 1 + k * 2, y + 9, "parking");
    obj("barrier_yellow", x + 2, y + 6, 0, 10); obj("cone", x + 6, y + 7); obj("cone", x + 7, y + 7); obj("electric_box", x + 14, y + 7);
    obj("barrier", x + 12, y + 12); obj("bollard_light", x + 1, y + 13); obj("bollard_light", x + 13, y + 13);
    zones.push({ name: "Industrial Zone", x: x * T, y: y * T, w: B * T, h: B * T });
  }
  { // Central plaza (safe zone, spawn)
    const { x, y } = block(1, 1);
    fill(x, y, B, B, "pavers");
    fill(x + 4, y + 4, 7, 7, "plaza_light");
    for (const [tx, ty] of [[1, 1], [13, 1], [1, 13], [13, 13]]) obj("tree_pink", x + tx, y + ty);
    for (const [tx, ty] of [[4, 3], [10, 3], [4, 11], [10, 11]]) obj("lamp_globe", x + tx, y + ty);
    obj("planter_long", x + 7, y + 6); obj("planter_orange", x + 7, y + 9);
    obj("bench_stone", x + 3, y + 7); obj("bench_stone", x + 11, y + 7);
    obj("pergola", x + 7, y + 1, 0, 10); obj("bus_stop", x + 7, y + 13, 0, 4);
    obj("snack_vending", x + 1, y + 7); obj("arcade_vending", x + 13, y + 7);
    obj("pot_topiary", x + 5, y + 5); obj("pot_topiary", x + 9, y + 5); obj("notice_board", x + 4, y + 13);
    zones.push({ name: "Central Plaza", x: x * T, y: y * T, w: B * T, h: B * T, safe: true });
    labels.push({ x: (x + 7.5) * T, y: (y + 4.5) * T, text: "CENTRAL PLAZA" });
    for (const [sx, sy] of [[6, 8], [8, 8], [7, 10], [5, 9], [9, 9]]) spawns.push({ x: (x + sx + 0.5) * T, y: (y + sy + 0.5) * T });
  }
  { // Civic: hospital, police, bank
    const { x, y } = block(2, 1);
    fill(x, y, B, B, "plaza_light");
    building({ x, y, w: 8, h: 7, facade: 4, wall: "wall_cream", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_frame"], upper: ["window_frame"], sign: "HOSPITAL", kind: "hospital", title: "Hospital" });
    building({ x: x + 9, y, w: 6, h: 7, facade: 4, wall: "wall_navy", roof: "roof_flat", flat: true, door: "door_dark_lamp", windows: ["window_blinds"], upper: ["window_small"], sign: "POLICE", kind: "police", title: "Police Station" });
    building({ x: x + 3, y: y + 9, w: 9, h: 6, facade: 4, wall: "wall_dark", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_shop"], upper: ["window_frame"], sign: "BANK", kind: "bank", title: "City Bank" });
    obj("pot_palm", x + 1, y + 8); obj("pot_palm", x + 13, y + 8); obj("bench_metal", x + 7, y + 8);
    obj("pot_plant", x + 2, y + 13); obj("pot_plant", x + 12, y + 13);
    zones.push({ name: "Civic Center", x: x * T, y: y * T, w: 9 * T, h: 8 * T, safe: true });
  }
  { // Gym + nightclub
    const { x, y } = block(3, 1);
    fill(x, y, B, B, "sidewalk_dark");
    building({ x, y, w: 7, h: 7, facade: 4, wall: "wall_brick_dark", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_shop_shutter"], upper: ["window_small"], sign: "GYM", kind: "gym", title: "Iron Gym" });
    building({ x: x + 8, y, w: 7, h: 7, facade: 4, wall: "wall_navy", roof: "roof_flat", flat: true, door: "door_neon", windows: ["window_small"], upper: ["window_small"], sign: "NEON CLUB", kind: "club", title: "Neon Club" });
    for (let k = 0; k < 5; k++) obj("bollard_light", x + 8 + k * 1.5, y + 8);
    obj("bench_metal", x + 3, y + 9);
    building({ x: x + 2, y: y + 10, w: 11, h: 5, facade: 2, wall: "wall_wood", roof: "roof_green", door: "door_wood", windows: ["window_warm"], sign: "DINER", kind: "restaurant", title: "Night Diner" });
    zones.push({ name: "Nightlife", x: x * T, y: y * T, w: B * T, h: B * T });
  }

  // Row 2
  { // Skatepark + parking
    const { x, y } = block(0, 2);
    fill(x, y, B, B, "sidewalk_dark");
    const sm = meta.objects.skatepark;
    decal("skatepark", (x + 7.5) * T, (y + 1) * T + sm.h);
    obj("bench_metal", x + 1, y + 9); obj("bench_metal", x + 13, y + 9);
    obj("lamp_double", x + 7, y + 10); obj("cone", x + 3, y + 11); obj("cone", x + 11, y + 11);
    decal("graffiti_tag", (x + 3) * T, (y + 13) * T); decal("graffiti_crown", (x + 11) * T, (y + 13) * T);
    zones.push({ name: "Skatepark", x: x * T, y: y * T, w: B * T, h: B * T });
    labels.push({ x: (x + 7.5) * T, y: (y + 12) * T, text: "SKATEPARK" });
  }
  residential(1, 2, "Player Housing");
  { // Gang HQ & warehouses
    const { x, y } = block(2, 2);
    fill(x, y, B, B, "sidewalk_dark");
    building({ x: x + 1, y, w: 8, h: 7, facade: 4, wall: "wall_brick_dark", roof: "roof_flat", flat: true, door: "door_dark_lamp", windows: ["window_small"], upper: ["window_small"], sign: "HQ", kind: "hq", title: "Gang HQ" });
    building({ x: x + 10, y, w: 5, h: 6, facade: 2, wall: "wall_dark", roof: "roof_metal", garage: "garage_light", windows: ["window_small"], kind: "warehouse", title: "Storage" });
    decal("graffiti_skull", (x + 2) * T, (y + 9) * T); decal("graffiti_tag", (x + 9) * T, (y + 10) * T);
    building({ x: x + 2, y: y + 10, w: 11, h: 5, facade: 2, wall: "wall_brick_red", roof: "roof_metal", garage: "garage_industrial", windows: ["window_small"], kind: "warehouse", title: "Depot" });
    obj("barrier_red", x + 6, y + 8); obj("trash", x + 13, y + 8); obj("electric_box", x, y + 8);
    zones.push({ name: "Eastside", x: x * T, y: y * T, w: B * T, h: B * T });
  }
  { // Harbour front
    const { x, y } = block(3, 2);
    fill(x, y, B, B, "cobble1");
    building({ x: x + 1, y, w: 8, h: 6, facade: 2, wall: "wall_wood", roof: "roof_red", door: "door_wood_lamp", windows: ["window_warm"], sign: "FISH & BAIT", kind: "shop", title: "Bait Shop" });
    obj("pergola", x + 12, y + 3); obj("palm", x + 2, y + 9); obj("palm", x + 12, y + 9);
    obj("cafe_table", x + 5, y + 10); obj("cafe_table", x + 9, y + 12); obj("lamp_classic", x + 7, y + 8);
    zones.push({ name: "Harbor Front", x: x * T, y: y * T, w: B * T, h: B * T });
  }

  // keep entrances clear: drop anything placed right in front of a door
  const clear = objects.filter((o) => !doors.some((d) => d.id.startsWith("door_")
    && o.x > d.rect.x - 34 && o.x < d.rect.x + d.rect.w + 34 && o.y > d.rect.y - 8 && o.y < d.rect.y + 100));
  objects.length = 0; objects.push(...clear);

  return {
    name: "city", version: 1, width: MAP_W, height: MAP_H, tile: T,
    palette, ground, rot: rot.some((r) => r) ? rot : undefined,
    decals, objects, buildings, doors, spawns, zones, labels, rooms,
  };
}
