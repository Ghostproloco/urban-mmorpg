// Deterministic generator for the starting city. Produces plain MapData JSON that
// the map editor can later load, edit and save. Buildings are assembled from
// modular pieces (wall patch, roof patch, windows, door, cornice, roof props).
import { frontLayout } from "./fronts";
import { LAYOUT_ART, type Building, type Dir, type MapData, type Placed, type WorldMeta, type Zone } from "./types";
import { ensureHousing } from "./housing";
import { armoryShowcaseOrder } from "./weapons";
import { ensureBaseSiege } from "./siege";
import { ensureSafehouses } from "./safehouses";
import { ensureCombatZone } from "./combat";
import { ensureHalls } from "./halls";
import { ensureJail } from "./jail";
import { ensurePetShop } from "./pets";
import { ensureRideShop } from "./ride";
import { ensureUpperFloors } from "./floors";
import { ensurePlazaBeds } from "./plaza";
import { ensureCozyCity } from "./cozy";
import { refreshHallArt, refreshBaseFronts } from "./hallart";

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
export const SOUTH_Y = CITY_H;                                 // first row of Southside (across the sea)
export const MAP_H = 127;                                      // = the player-home region height: Southside fills the rows under the city

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type InteriorKind = "house" | "shop" | "cafe" | "restaurant" | "hospital" | "police" | "bank" | "gym" | "club" | "warehouse" | "hq" | "armory" | "gunshop" | "carshop" | "trophy";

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
  const shops: NonNullable<MapData["shops"]> = [];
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

  // tree-lined avenues: a street tree on the sidewalk between lamp posts, benches and planters here and there
  for (let k = 0; k <= NX; k++) {
    const x = vx(k);
    for (let y = roadTop + 6; y < roadBottom - 3; y += 6) {
      if ((y - M) % (C + B) < C + 1 || (y + 1 - M) % (C + B) < C + 1) continue;        // not inside a crossing
      obj(pick(["tree_city", "tree_city2", "tree_maple", "tree_green"]), (k + y) % 2 ? x + 1 : x + 5, y);
      if (R() < 0.35) obj(pick(["bench_metal", "planter_long", "bus_sign"]), (k + y) % 2 ? x + 5 : x + 1, y + 2);
    }
  }
  for (let k = 0; k <= NY; k++) {
    const y = hy(k);
    for (let x = roadLeft + 10; x < roadRight - 4; x += 8) {
      const off = (x - M) % (C + B);
      if (off < C + 1 || off > C + B - 2) continue;
      if (R() < 0.8) obj(pick(["tree_city", "tree_maple", "tree_green", "planter_long"]), x, (k + x) % 2 ? y + 1 : y + 5);
    }
  }

  // ---------- street life: varied paving, manholes and the little things that make a street feel lived-in ----------
  { // its own random stream, so tuning it does not move the rest of the map
    let seed = 7081207;
    const B2 = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const bpick = <V>(a: V[]) => a[Math.floor(B2() * a.length)];
    const nameAt = (x: number, y: number) => palette[ground[y * MAP_W + x]] ?? "";
    for (let y = roadTop; y < roadBottom; y++) for (let x = roadLeft; x < roadRight; x++) {
      const n = nameAt(x, y), r = B2();
      if (n === "sidewalk1" || n === "sidewalk2") {
        if (r < 0.05) set(x, y, "sidewalk_dark"); else if (r < 0.085) set(x, y, "sidewalk_moss"); else if (r < 0.11) set(x, y, "pavers");
      } else if (n === "asphalt" && r < 0.006) set(x, y, "manhole");
      else if (n === "asphalt" && r < 0.012 && (nameAt(x, y - 1).startsWith("sidewalk") || nameAt(x, y + 1).startsWith("sidewalk"))) set(x, y, "drain");
    }
    // small furniture along the vertical corridors and the horizontal ones
    const spots: [number, number][] = [];
    for (let k = 0; k <= NX; k++) for (let y = roadTop + 4; y < roadBottom - 3; y += 5) { if ((y - M) % (C + B) < C + 1) continue; spots.push([vx(k) + (B2() < 0.5 ? 1 : 5), y]); }
    for (let k = 0; k <= NY; k++) for (let x = roadLeft + 5; x < roadRight - 3; x += 5) { const off = (x - M) % (C + B); if (off < C + 1 || off > C + B - 2) continue; spots.push([x, hy(k) + (B2() < 0.5 ? 1 : 5)]); }
    for (const [x, y] of spots) {
      const r = B2();
      if (r < 0.1) obj("st_hydrant", x, y);
      else if (r < 0.16) obj("st_phone", x, y);
      else if (r < 0.22) obj("st_news", x, y);
      else if (r < 0.3) obj(bpick(["mailbox", "parking_meter", "bench_wood"]), x, y);
      else if (r < 0.36) obj(bpick(["planter_flowers", "planter_orange", "planter_pink", "planter_yellow", "planter_purple"]), x, y);
      else if (r < 0.4) obj(bpick(["vending_drinks", "snack_vending"]), x, y);
      else if (r < 0.43) obj("trash_bags", x, y);
    }
  }

  // ---------- beach & harbour ----------
  const beachY = roadBottom;
  fill(0, beachY, CITY_W, BEACH_SAND - 1, "sand");
  fill(0, beachY + BEACH_SAND - 1, CITY_W, 1, "sand_damp");
  fill(0, beachY + BEACH_SAND, CITY_W, 1, "water_shore");          // wet sand -> foam -> water (solid: you can't walk into it)
  for (let k = 1; k < BEACH_WATER; k++)
    fill(0, beachY + BEACH_SAND + k, CITY_W, 1, () => (k > 3 ? "water_deep" : R() < 0.15 ? "water2" : "water1"));
  // pier into the water (walkable wooden deck)
  const pierX = vx(3) + C + 4;
  fill(pierX, beachY + BEACH_SAND, 4, BEACH_WATER - 1, "floor_wood");
  fill(pierX - 4, beachY + BEACH_SAND + 3, 12, 2, "floor_wood");
  { // beach life: its own random stream so the rest of the map does not change when this is tuned
    let seed = 20261209;
    const B = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const bpick = <V>(a: V[]) => a[Math.floor(B() * a.length)];
    const free = (x: number, w: number) => x + w < pierX - 5 || x > pierX + 9;      // keep the pier clear
    const fixed: [string, number, number][] = [["bch_lifeguard", 14, 1], ["bch_hut", 30, 1], ["bch_tiki", 40, 1], ["bch_stand_red", 47, 1], ["bch_stand_blue", 51, 1],
      ["bch_volleyball", 66, 2], ["bch_gazebo", 82, 1]];
    const taken: number[] = [];
    for (const [t, x, dy] of fixed) { if (free(x, 4)) { obj(t, x, beachY + dy); taken.push(x); } }
    const near = (x: number) => taken.some((t) => Math.abs(t - x) < 4);
    for (let x = 3; x < CITY_W - 4; ) {
      if (!free(x, 4) || near(x)) { x += 2; continue; }
      const r = B();
      if (r < 0.46) {                                        // umbrella + lounger(s) + towel
        obj(bpick(["bch_umbrella_red", "bch_umbrella_blue", "bch_umbrella_yellow", "bch_umbrella_green", "bch_umbrella_pink", "bch_umbrella_purple"]), x, beachY + 1);
        obj(bpick(["bch_lounger_blue", "bch_lounger_white"]), x + 1, beachY + 2, 4, 0);
        if (B() < 0.5) decal(bpick(["bch_towel_red", "bch_towel_blue", "bch_towel_yellow", "bch_towel_green"]), (x + 2.4) * T, (beachY + 2.9) * T);
        x += 3 + Math.floor(B() * 2);
      } else if (r < 0.6) {                                 // palm
        obj(bpick(["bch_palm_1", "bch_palm_2", "bch_palm_3", "bch_palm_4", "palm_big"]), x, beachY + 1, 0, 0);
        x += 3;
      } else if (r < 0.7) {                                 // surfboards stuck in the sand
        for (let i = 0; i < 2 + Math.floor(B() * 2); i++) obj(bpick(["bch_surf_1", "bch_surf_2", "bch_surf_3", "bch_surf_4"]), x + i, beachY + 1, 6, 0);
        x += 4;
      } else if (r < 0.82) {                                 // picnic blanket, sometimes with a shell
        decal(bpick(["bch_blanket_red", "bch_blanket_blue", "bch_blanket_yellow", "bch_blanket_green"]), (x + 1) * T, (beachY + 2.8) * T);
        if (B() < 0.5) decal(bpick(["bch_shell", "bch_starfish"]), (x + 2.8) * T, (beachY + 3.2) * T);
        x += 4;
      } else if (r < 0.92) {                                  // sandcastle
        obj(bpick(["bch_sandcastle_1", "bch_sandcastle_2"]), x, beachY + 2);
        x += 3;
      } else { decal(bpick(["bch_starfish", "bch_shell"]), (x + 0.5) * T, (beachY + 3.1) * T); x += 2; }
    }
    // things on the water (the sea is not walkable, so they are only scenery)
    const sea = beachY + BEACH_SAND;
    const boats: [string, number, number][] = [["bch_sailboat", 20, 4.6], ["bch_kayak", 36, 3.2], ["bch_jetski", 58, 3.8], ["bch_sailboat", 76, 5.3], ["bch_buoy_red", 9, 2.5], ["bch_buoy_yellow", 47, 2.4], ["bch_lifebuoy", 69, 2.6], ["bch_buoy_red", 90, 3]];
    for (const [t, x, k] of boats) if (free(x, 3) && x < CITY_W - 3) decal(t, x * T, (sea + k) * T);
  }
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
    const variant = roomIdx % 3;
    const style: Record<InteriorKind, [string, string]> = {   // [floor, wall]
      house: [["fl_oak", "fl_walnut", "fl_herring"][variant], ["cream", "brick", "woodlit"][variant]],
      shop: ["fl_marble_white", "marble_white"], cafe: ["fl_checker", "brick"], restaurant: ["fl_herring", "woodlit"],
      hospital: ["fl_tile_grey", "cream"], police: ["fl_tile_dark", "grey"], bank: ["fl_marble_black", "marble_white"],
      gym: ["fl_carpet_dark", "concrete"], club: ["fl_marble_black", "spot"], warehouse: ["fl_stone", "concrete"],
      hq: ["fl_walnut", "brick_black"], armory: ["fl_arm_wood", "armbrick"],
      gunshop: ["fl_arm_concrete", "armbrick"], carshop: ["fl_tile_beige", "cream"], trophy: ["fl_marble_gold", "brick_black"],
    };
    const [floor, w] = style[kind];
    fill(rx, ry, ROOM_W, 1, `wall_in_${w}_t`);
    fill(rx, ry + 1, ROOM_W, 1, `wall_in_${w}_b`);
    fill(rx, ry, 1, ROOM_H, "wall_in_edge"); fill(rx + ROOM_W - 1, ry, 1, ROOM_H, "wall_in_edge");
    fill(rx, ry + ROOM_H - 1, ROOM_W, 1, "wall_in_edge");
    fill(rx + 1, ry + 2, ROOM_W - 2, ROOM_H - 3, floor);
    const gx = rx + Math.floor(ROOM_W / 2);
    set(gx, ry + ROOM_H - 1, floor);
    labels.push({ x: (rx + ROOM_W / 2) * T, y: (ry + 0.45) * T, text: title });
    rooms.push({ x: rx * T, y: ry * T, w: ROOM_W * T, h: ROOM_H * T, title });
    // furniture: f() = y-sorted object on local tile (lx, ly); wl() = decoration hung on the back wall;
    // rug() = flat decal centred on (lx, ly)
    const f = (t: string, lx: number, ly: number, dx = 0) => obj(t, rx + lx, ry + ly, dx);
    const wl = (t: string, lx: number, up = 10) => decal(t, (rx + lx + 0.5) * T, (ry + 2) * T - up);
    const rug = (t: string, lx: number, ly: number) => decal(t, (rx + lx + 0.5) * T, (ry + ly + 0.5) * T + meta.objects[t].h / 2);
    decal("mat", (gx + 0.5) * T, (ry + ROOM_H) * T - 4);
    const furn: Record<InteriorKind, () => void> = {
      house: () => {
        if (variant === 0) {          // bedroom + living room
          wl("win_day", 2.5); wl("pic_city", 6); wl("win_day", 9.5); wl("wall_lamp", 4.5, 40);
          f("bed_double", 2, 3, 24); f("wardrobe", 5, 2, 24); f("lamp_floor", 1, 5);
          rug("rug_persian", 9, 4); f("tv_stand", 9, 2); f("table_coffee", 9, 4); f("sofa", 9, 6);
          f("plant_monstera", 1, 8); f("plant_palm", 11, 8); f("bookshelf", 11, 4, -6);
        } else if (variant === 1) {   // kitchen + dining
          wl("win_dusk", 7.5); wl("pic_mountain", 10); wl("curtain_beige", 7.5, 2);
          f("kitchen", 2, 2, 48); f("fridge", 5, 2); f("pantry", 6, 2, 10);
          rug("rug_beige", 3, 5); f("table_dining", 3, 5, 24);
          f("sofa", 9, 6); f("armchair", 11, 4); f("table_coffee", 9, 4); f("plant_tall", 11, 2); f("lamp_arc", 7, 4);
          f("plant_snake", 1, 8); f("bin_office", 11, 8);
        } else {                      // gamer studio + bathroom corner
          wl("win_night", 3); wl("pic_vinyl", 6); wl("pic_jersey", 7); wl("curtain_black", 3, 2);
          f("bed_single", 1, 3); f("desk_gaming", 3, 2, 24); f("gaming_chair", 4, 3); f("nightstand", 2, 4, -10);
          rug("rug_zebra", 5, 5); f("tv_stand", 9, 2); f("sofa", 9, 5);
          f("bathtub", 10, 8, -12); f("toilet", 8, 8); f("plant_bamboo", 1, 8); f("lamp_paper", 6, 2);
        }
      },
      shop: () => {
        wl("pic_mirror", 3); wl("win_day", 9); wl("wall_sconce", 6, 50);
        f("clothes_rack", 2, 2, 24); f("clothes_rack", 6, 2, 24); f("mannequin", 9, 3); f("mannequin", 10, 3);
        f("shoe_rack", 11, 2); f("register", 9, 6, 12); f("closet", 1, 6); f("plant_monstera", 4, 6); rug("rug_round_beige", 6, 5);
      },
      cafe: () => {
        wl("win_day", 2.5); wl("pic_sunset", 6); wl("win_day", 9.5);
        f("kitchen_island", 6, 3, 0); f("glass_cabinet", 2, 2); f("wine_rack", 10, 2); f("vending_drinks", 11, 2);
        f("cafe_table", 2, 6); f("cafe_table", 5, 7); f("cafe_table", 9, 6); f("plant_flowers", 1, 8); f("plant_stand", 11, 8);
      },
      restaurant: () => {
        wl("curtain_red", 3); wl("pic_wave", 6); wl("curtain_red", 9); wl("wall_lamp", 1.5, 40); wl("wall_lamp", 10.5, 40);
        f("bar", 6, 2, 0); f("table_dining", 2, 5, 24); f("table_dining", 8, 5, 24); f("plant_palm", 1, 8); f("plant_palm", 11, 8);
        rug("rug_persian", 3, 5); rug("rug_persian", 9, 5);
      },
      hospital: () => {
        wl("win_day", 5.5); wl("pic_mountain", 8);
        f("bed_hospital", 1, 3, 24); f("bed_hospital", 1, 6, 24); f("reception", 7, 4, 0); f("first_aid", 10, 2);
        f("vending_drinks", 11, 2, 4); f("bench_metal", 9, 7); f("plant_tall", 11, 8); f("filing", 5, 2);
      },
      police: () => {
        wl("win_rain", 3); wl("pic_city", 7);
        f("desk_laptop", 3, 3, 0); f("desk_laptop", 3, 6, 0); f("filing", 1, 2); f("lockers", 9, 2, 24); f("safe", 11, 4);
        f("bench_metal", 9, 7); f("plant_snake", 6, 2); f("storage_shelf", 6, 2, 30);
      },
      bank: () => {
        wl("win_arch", 2); wl("pic_sunset", 6); wl("win_arch", 10);
        f("bank_counter", 6, 3, 0); f("safe", 1, 2); f("safe", 11, 2); f("plant_bonsai", 1, 8); f("plant_bonsai", 11, 8);
        rug("rug_gold", 6, 6); f("bench_stone", 3, 7); f("bench_stone", 9, 7);
      },
      gym: () => {
        wl("pic_mirror", 2); wl("pic_mirror", 3); wl("pic_mirror", 4); wl("win_day", 8.5);
        f("treadmill", 2, 3); f("treadmill", 4, 3); f("weight_bench", 8, 4); f("dumbbells", 10, 2, 14);
        f("lockers", 1, 7, 12); f("weight_bench", 8, 7); f("vending_drinks", 11, 6); f("basketball", 5, 6);
      },
      club: () => {
        wl("wall_lamp", 2, 40); wl("wall_lamp", 10, 40); wl("pic_vinyl", 4); wl("pic_vinyl", 8);
        f("dj_booth", 6, 2, 0); rug("rug_round_black", 6, 5); f("bar", 2, 6, 24); f("sofa", 10, 7, -10);
        f("lamp_paper", 4, 3); f("lamp_paper", 8, 3); f("plant_bamboo", 11, 2); f("table_coffee", 10, 5, -10);
      },
      warehouse: () => {
        wl("win_rain", 6);
        f("storage_shelf", 2, 2, 12); f("storage_shelf", 4, 2, 12); f("storage_shelf", 9, 2, 12);
        f("crate_stack", 1, 6); f("crate", 2, 7); f("barrel_red", 10, 6); f("barrel_blue", 11, 6); f("hay", 10, 8);
        f("dumpster_blue", 4, 5); f("trash_bags", 8, 8);
      },
      hq: () => {
        wl("pic_jersey", 3); wl("pic_city", 6); wl("pic_vinyl", 9); wl("curtain_black", 6, 2);
        rug("rug_diamond", 6, 5); f("table_dining", 5, 5, 24); f("desk_gaming", 1, 2, 24); f("safe", 11, 2);
        f("sofa", 9, 7); f("tv_stand", 9, 2, 0); f("wine_rack", 4, 2); f("plant_monstera", 1, 8); f("lamp_arc", 11, 5);
      },
      gunshop: () => {
        wl("arm_rack_rifles", 1.5); wl("arm_rack_pistols", 3.5); wl("arm_poster1", 8); wl("arm_poster3", 9.5); wl("arm_open_sign", 11, 24); wl("arm_lamp", 6, 52);
        f("arm_counter", 6, 4, 0); f("arm_register", 6, 3, 14);          // the clerk stands behind this counter
        f("arm_cabinet", 1, 4, 10); f("arm_stand_shotguns", 10, 4); f("arm_shelf_ammo", 11, 3, 6); f("arm_locker", 11, 6, 0);
        f("arm_workbench", 2, 7, 0); f("arm_target_human", 10, 8); f("arm_mannequin_vest", 8, 8); f("arm_sandbags", 4, 8, 0); f("arm_barrel", 1, 8);
      },
      carshop: () => {
        wl("win_day", 2.5); wl("pic_city", 6); wl("win_day", 9.5); wl("curtain_beige", 2.5, 2); wl("curtain_beige", 9.5, 2);
        f("reception", 7, 4, 0); f("desk_laptop", 2, 3, 0); f("desk_laptop", 2, 6, 0); f("lamp_arc", 4, 4);
        f("sofa", 10, 7, -10); f("table_coffee", 10, 5, -10); f("vending_drinks", 11, 2); f("plant_tall", 11, 8); f("plant_monstera", 1, 8);
      },
      trophy: () => {
        wl("win_arch", 2); wl("pic_sunset", 6); wl("win_arch", 10);
        f("reception", 6, 4, 0); f("ad_trophies", 2, 2); f("ad_trophies", 10, 2); f("glass_cabinet", 1, 5); f("glass_cabinet", 11, 5);
        f("statue", 2, 8); f("statue", 10, 8);
      },
      armory: () => {
        wl("arm_rack_rifles", 1.5); wl("arm_rack_pistols", 3.5); wl("arm_poster1", 8); wl("arm_poster3", 9.5); wl("arm_open_sign", 11, 24); wl("arm_lamp", 6, 52);
        f("arm_counter", 6, 5, 0); f("arm_register", 6, 4, 14);
        // display cases: one per weapon on sale, in price order (the client puts the weapon inside, tapping it opens its buy card)
        const slots: [number, number][] = [];
        for (const fy of [3.5, 4.8, 6.1, 7.4, 8.7]) slots.push([1.7, fy]);
        for (const fy of [3.5, 4.8, 6.1, 7.4, 8.7]) slots.push([11.3, fy]);
        for (const fy of [3.5, 7.4, 8.7]) slots.push([3.7, fy]);
        for (const fy of [3.5, 7.4, 8.7]) slots.push([9.3, fy]);
        armoryShowcaseOrder().forEach((_, i) => { const [cx, fy] = slots[i] ?? [-1, -1]; if (cx > 0) objects.push({ type: "arm_showcase", x: Math.round((rx + cx) * T), y: Math.round((ry + fy) * T) }); });
      },
    };
    furn[kind]();
    // shop counter = in front of the till / bar / reception of this room
    // [shop kind, customer spot (tiles), clerk spot: behind the till / bar / counter, facing the customer]
    const shopKind = ({ "Hat Shop": "hats", "PK Rewards": "pk" } as const)[title as "Hat Shop"] ?? "clothes";
    const counter: Partial<Record<InteriorKind, [NonNullable<MapData["shops"]>[number]["kind"], number, number, number, number]>> = {
      cafe: ["cafe", 6.5, 4.6, 6.5, 3.25], restaurant: ["food", 6.5, 3.6, 8.5, 2.75], hospital: ["pharmacy", 7.5, 5.6, 7.5, 4.3],
      armory: ["armory", 6.5, 6.6, 5.9, 5.15], gunshop: ["weapons", 6.5, 5.6, 5.9, 4.15], carshop: ["cars", 7.5, 5.6, 7.5, 4.3], trophy: ["pk", 6.5, 5.6, 6.5, 4.3],
      shop: [shopKind, title === "Clothing Store" ? 9.9 : 9.5, 7.4, 9.75, 6.3],
    };
    const c = counter[kind];
    if (c) shops.push({ id: `shop_${roomIdx}`, kind: c[0], x: Math.round((rx + c[1]) * T), y: Math.round((ry + c[2]) * T), title, npc: { x: Math.round((rx + c[3]) * T), y: Math.round((ry + c[4]) * T) } });
    const exitId = `exit_${roomIdx}`;
    doors.push({ id: exitId, rect: { x: gx * T, y: (ry + ROOM_H - 1) * T + 18, w: T, h: 30 }, to: { ...outside, dir: "south" }, label: "Exit" });
    return { x: (gx + 0.5) * T, y: (ry + ROOM_H - 2) * T + 20 };
  };

  // ---------- buildings ----------
  const bmeta = meta.building;
  let bid = 0;
  const building = (o: {
    x: number; y: number; w: number; h: number; facade: 2 | 4; wall: string; roof: string; flat?: boolean;
    door?: string; windows?: string[]; upper?: string[]; sign?: string; kind?: InteriorKind; title?: string; garage?: string; front?: string;
  }) => {
    const id = `b${bid++}`;
    const W = o.w * T, H = o.h * T;
    const b: Building = { id, x: o.x, y: o.y, w: o.w, h: o.h, facade: o.facade, wall: o.wall, roof: o.roof,
      flat: !!o.flat, front: o.front, cornice: o.wall.includes("brick_red") ? "cornice_red" : o.wall.includes("dark") || o.wall.includes("navy") ? "cornice_dark" : "cornice_cream",
      windows: [], roofProps: [], sign: o.sign };
    const front = o.door ?? o.garage;
    const dm = front ? bmeta[front] : undefined;
    let doorX = 0, doorW = dm?.w ?? 0;
    if (dm) {
      doorX = Math.round((W - dm.w) / 2);
      if (o.front) { const fl = frontLayout(o.front, W, H); doorW = Math.round(fl.doorW); doorX = Math.round(fl.doorCx - doorW / 2); }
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
    if (!o.front) { place("ground"); if (o.facade === 4) place("upper"); }
    if (o.flat && !o.front) {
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
      const outside = { x: o.x * T + doorX + doorW / 2, y: (o.y + o.h) * T + 30 };
      const inside = makeRoom(o.kind, o.title ?? o.sign ?? "Home", o.wall, outside);
      doors.push({ id: `door_${id}`, rect: { x: o.x * T + doorX + 4, y: (o.y + o.h) * T - 2, w: doorW - 8, h: 22 },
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
      building({ x: x + lx + (lx ? 1 : 0), y: y + ly + 1, w: 5, h: 5, front: pick(["house1", "house2", "house3", "house4"]), facade: two ? 4 : 2, wall: pick(walls), roof: pick(roofs),
        door: pick(houseDoors), windows: [pick(houseWins)], upper: [pick(houseWins)], kind: "house", title: "House" });
    }
    obj(pick(["tree_city", "tree_cherry", "tree_city2"]), x + 7, y + 4); obj(pick(["tree_maple", "tree_city"]), x + 7, y + 12);
    obj("flowers_mix", x + 3, y + 6, 0, 2); obj("flowers_red", x + 11, y + 6, 0, 2); obj("mailbox", x + 6, y + 6);
    obj("hedge", x + 3, y + 14); obj("hedge", x + 11, y + 14);
    obj("lamp_classic", x + 7, y + 7); obj("bench_wood", x + 3, y + 7, 0, -4); obj("bench_wood", x + 11, y + 7, 0, -4);
    obj(pick(["bush1", "bush_white", "bush_purple"]), x, y + 14); obj(pick(["bush1", "bush2"]), x + 14, y + 14);
    zones.push({ name, x: x * T, y: y * T, w: B * T, h: B * T });
  };

  // scenery buildings: facade only (no door, no interior), used to fill the blocks so they feel like a city
  const scenery = (o: { x: number; y: number; w: number; h: number; facade: 2 | 4; wall: string; roof: string; flat?: boolean; windows?: string[]; upper?: string[]; garage?: string; sign?: string }) => building(o);

  // Row 0
  residential(0, 0, "Maple Residences");
  { // Park with basketball court and a pond
    const { x, y } = block(1, 0);
    fill(x, y + 7, B, 1, "dirt"); fill(x + 7, y, 1, B, "dirt");
    fill(x + 2, y + 9, 7, 5, "sand_damp"); fill(x + 3, y + 10, 5, 3, () => (R() < 0.2 ? "water2" : "water1"));
    const cm = meta.objects.court;
    decal("court", (x + 3.6) * T, (y + 0.6) * T + cm.h);
    for (const [tx, ty] of [[10, 1], [13, 2], [11, 4], [10, 10], [13, 11], [1, 10], [1, 4], [12, 13], [14, 6]]) obj(pick(["tree_round", "tree_autumn", "tree_sakura", "tree_lilac", "tree_city"]), x + tx, y + ty);
    obj("willow", x + 2, y + 9); obj("willow", x + 8, y + 13);
    for (const [tx, ty] of [[9, 7], [12, 9], [4, 14], [5, 8]]) obj(pick(["flowers_white", "flowers_red", "flowers_mix"]), x + tx, y + ty);
    obj("statue", x + 11, y + 7, 0, 4);
    obj("bench_park", x + 2, y + 8); obj("bench_park", x + 5, y + 8); obj("lamp_globe", x + 6, y + 6); obj("lamp_globe", x + 8, y + 8); obj("lamp_globe", x + 11, y + 12);
    obj("bush_white", x + 10, y + 8); obj("rocks", x + 8, y + 11); obj("stump", x + 12, y + 7); obj("log", x + 1, y + 13);
    obj("bench_park", x + 11, y + 14); obj("flowers_mix", x + 13, y + 8);
    obj("st_playground", x + 11, y + 10); obj("st_seesaw", x + 14, y + 9);
    obj("st_picnic", x + 11, y + 3); obj("st_bbq", x + 13, y + 3); obj("st_well", x + 1, y + 8); obj("st_hoop", x + 13, y + 5);
    zones.push({ name: "Sunset Park", x: x * T, y: y * T, w: B * T, h: B * T });
    labels.push({ x: (x + 7.5) * T, y: (y + 7.5) * T, text: "SUNSET PARK" });
  }
  { // Commercial district: apartments over a paved promenade over the shops
    const { x, y } = block(2, 0);
    fill(x, y, B, B, "sidewalk_dark"); fill(x, y + 6, B, 3, "brick_paving");
    building({ x, y: y + 2, w: 7, h: 4, front: "apartments", facade: 4, wall: "wall_brick_light", roof: "roof_flat", flat: true, door: "door_intercom", windows: ["window_blinds"], upper: ["window_frame"], kind: "house", title: "Apartments" });
    building({ x: x + 8, y: y + 2, w: 7, h: 4, front: "apartments", facade: 4, wall: "wall_cream", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_frame"], upper: ["window_plants"], kind: "house", title: "Apartments" });
    obj("market_stall", x + 2, y + 8); obj("market_tent", x + 12, y + 8); obj("fountain", x + 7, y + 8, 0, 2);
    obj("planter_flowers", x + 5, y + 7); obj("planter_flowers", x + 9, y + 7); obj("bench_stone", x + 4, y + 8); obj("bench_stone", x + 10, y + 8);
    obj("lamp_globe", x + 7, y + 6); obj("lamp_globe", x + 1, y + 6); obj("lamp_globe", x + 14, y + 6);
    building({ x, y: y + 9, w: 5, h: 6, facade: 4, wall: "wall_navy", roof: "roof_flat", flat: true, door: "door_neon", windows: ["window_shop"], upper: ["window_small"], sign: "STREETWEAR", kind: "shop", title: "Clothing Store", front: "clothes" });
    building({ x: x + 5, y: y + 9, w: 5, h: 6, facade: 4, wall: "wall_wood", roof: "roof_flat", flat: true, door: "door_glass_warm", windows: ["window_warm"], upper: ["window_plants"], sign: "CAFE", kind: "cafe", title: "Cafe", front: "cafe" });
    building({ x: x + 10, y: y + 9, w: 5, h: 6, facade: 4, wall: "wall_brick_red", roof: "roof_flat", flat: true, door: "door_wood_lamp", windows: ["window_warm"], upper: ["window_wide_flowers"], sign: "RESTAURANT", kind: "restaurant", front: "food", title: "Restaurant" });
    obj("cafe_table", x + 3, y + 15); obj("cafe_table", x + 7, y + 15, 14); obj("cafe_table", x + 12, y + 15);
    zones.push({ name: "Commercial District", x: x * T, y: y * T, w: B * T, h: B * T });
  }
  residential(3, 0, "Oak Hill Residences");

  // Row 1
  { // Industrial: hat + gun shops, a factory with loading yard, and a clear plot (SE corner) kept for the gang base
    const { x, y } = block(0, 1);
    fill(x, y, B, B, "sidewalk_dark");
    building({ x, y, w: 6, h: 6, facade: 2, wall: "wall_dark", roof: "roof_metal", door: "door_glass_warm", windows: ["window_shop"], sign: "HATS", kind: "shop", title: "Hat Shop", front: "hats" });
    building({ x: x + 9, y, w: 6, h: 6, facade: 2, wall: "wall_brick_dark", roof: "roof_metal", door: "door_dark_lamp", windows: ["window_small"], sign: "GUNS", kind: "gunshop", title: "Gun Shop", front: "weapons" });
    fill(x, y + 7, B, 8, "asphalt"); fill(x + 3, y + 8, 6, 5, "pavers");
    scenery({ x: x + 10, y: y + 8, w: 5, h: 6, facade: 4, wall: "wall_brick_red", roof: "roof_metal", garage: "garage_industrial", windows: ["window_small"], upper: ["window_small"] });
    for (let k = 0; k < 3; k++) set(x + k * 2, y + 7, "parking");
    obj("barrier_yellow", x + 2, y + 6, 0, 10); obj("electric_box", x + 1, y + 9); obj("cone", x + 3, y + 8);
    obj("water_tower", x + 8, y + 12); obj("dumpster_green", x + 8, y + 8, 0, 2);
    obj("barrel_red", x, y + 14); obj("barrel_blue", x + 1, y + 14, -14); obj("crate_stack", x, y + 12); obj("crate", x + 1, y + 12, 8);
    obj("bollard_light", x + 3, y + 8); obj("bollard_light", x + 8, y + 14);
    zones.push({ name: "Industrial Zone", x: x * T, y: y * T, w: B * T, h: B * T });
  }
  { // Central plaza (safe zone, spawn)
    const { x, y } = block(1, 1);
    fill(x, y, B, B, "pavers");
    fill(x + 4, y + 4, 7, 7, "plaza_light");
    for (const [tx, ty] of [[1, 1], [13, 1], [1, 13], [13, 13]]) obj("tree_cherry", x + tx, y + ty);
    for (const [tx, ty] of [[4, 3], [10, 3], [4, 11], [10, 11]]) obj("lamp_globe", x + tx, y + ty);
    obj("fountain", x + 7, y + 6, 0, 4);
    obj("planter_pink", x + 5, y + 10); obj("planter_yellow", x + 9, y + 10);
    for (const [tx, ty] of [[1, 4], [13, 4], [1, 10], [13, 10]]) obj("flowers_mix", x + tx, y + ty);
    obj("bench_stone", x + 3, y + 7); obj("bench_stone", x + 11, y + 7);
    obj("pergola", x + 7, y + 1, 0, 10); obj("bus_shelter", x + 7, y + 13, 0, 4);
    obj("snack_vending", x + 1, y + 7); obj("arcade_vending", x + 13, y + 7);
    obj("pot_topiary", x + 4, y + 5); obj("pot_topiary", x + 10, y + 5); obj("map_board", x + 4, y + 13);
    zones.push({ name: "Central Plaza", x: x * T, y: y * T, w: B * T, h: B * T, safe: true });
    labels.push({ x: (x + 7.5) * T, y: (y + 2.6) * T, text: "CENTRAL PLAZA" });
    for (const [sx, sy] of [[6, 8], [8, 8], [7, 9], [5, 8], [9, 8]]) spawns.push({ x: (x + sx + 0.5) * T, y: (y + sy + 0.5) * T });
  }
  { // Civic: hospital, police, bank
    const { x, y } = block(2, 1);
    fill(x, y, B, B, "plaza_light");
    building({ x, y, w: 8, h: 7, facade: 4, wall: "wall_cream", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_frame"], upper: ["window_frame"], sign: "HOSPITAL", kind: "hospital", title: "Hospital", front: "hospital" });
    building({ x: x + 9, y, w: 6, h: 7, facade: 4, wall: "wall_navy", roof: "roof_flat", flat: true, door: "door_dark_lamp", windows: ["window_blinds"], upper: ["window_small"], sign: "POLICE", kind: "police", title: "Police Station", front: "police" });
    building({ x: x + 4, y: y + 9, w: 7, h: 6, facade: 4, wall: "wall_dark", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_shop"], upper: ["window_frame"], sign: "BANK", kind: "bank", title: "City Bank", front: "bank" });
    obj("pot_palm", x + 1, y + 8); obj("pot_palm", x + 13, y + 8); obj("bench_metal", x + 7, y + 8);
    obj("pot_plant", x + 2, y + 13); obj("pot_plant", x + 12, y + 13);
    obj("planter_vines", x + 4, y + 8); obj("planter_vines", x + 10, y + 8); obj("flowers_white", x, y + 14); obj("flowers_white", x + 14, y + 14);
    obj("tree_city", x + 1, y + 11); obj("tree_city", x + 14, y + 11); obj("bus_stop", x + 1, y + 7, 0, 6);
    zones.push({ name: "Civic Center", x: x * T, y: y * T, w: 9 * T, h: 8 * T, safe: true });
  }
  { // Gym + nightclub + diner, neon strip
    const { x, y } = block(3, 1);
    fill(x, y, B, B, "sidewalk_dark"); fill(x, y + 8, B, 2, "brick_paving");
    building({ x, y, w: 7, h: 7, facade: 4, wall: "wall_brick_dark", roof: "roof_flat", flat: true, door: "door_double_dark", windows: ["window_shop_shutter"], upper: ["window_small"], sign: "GYM", kind: "gym", title: "Iron Gym" });
    building({ x: x + 8, y, w: 7, h: 7, facade: 4, wall: "wall_navy", roof: "roof_flat", flat: true, door: "door_neon", windows: ["window_small"], upper: ["window_small"], sign: "NEON CLUB", kind: "club", title: "Neon Club" });
    for (let k = 0; k < 5; k++) obj("bollard_light", x + 8 + k * 1.5, y + 8);
    obj("bench_metal", x + 3, y + 9); obj("dumpster_blue", x, y + 9); obj("trash_bags", x + 14, y + 9); obj("planter_purple", x + 6, y + 9); obj("planter_pink", x + 8, y + 9);
    building({ x: x + 2, y: y + 10, w: 11, h: 5, facade: 2, wall: "wall_wood", roof: "roof_green", door: "door_wood", windows: ["window_warm"], sign: "DINER", kind: "restaurant", title: "Night Diner" });
    obj("lamp_double", x + 1, y + 11, 0, 4); obj("lamp_double", x + 14, y + 11, 0, 4); obj("pot_topiary", x + 1, y + 14); obj("pot_topiary", x + 14, y + 14);
    zones.push({ name: "Nightlife", x: x * T, y: y * T, w: B * T, h: B * T });
  }

  // Row 2
  { // Skatepark ringed by shops and a snack bar
    const { x, y } = block(0, 2);
    fill(x, y, B, B, "sidewalk_dark"); fill(x, y + 7, B, 1, "arm_stone");
    const sm = meta.objects.skatepark;
    decal("skatepark", (x + 7.5) * T, (y + 1) * T + sm.h);
    scenery({ x, y, w: 3, h: 4, facade: 2, wall: "wall_navy", roof: "roof_slate", windows: ["window_small"] });
    scenery({ x: x + 12, y, w: 3, h: 4, facade: 2, wall: "wall_brick_red", roof: "roof_red", windows: ["window_small"] });
    scenery({ x: x + 1, y: y + 9, w: 5, h: 5, facade: 2, wall: "wall_wood", roof: "roof_green", windows: ["window_warm"], sign: "SKATE SHOP" });
    scenery({ x: x + 9, y: y + 9, w: 5, h: 5, facade: 4, wall: "wall_dark", roof: "roof_flat", flat: true, windows: ["window_shop"], upper: ["window_small"], sign: "SNACKS" });
    obj("bench_metal", x + 7, y + 8); obj("lamp_double", x + 7, y + 10); obj("cone", x + 7, y + 12); obj("cone", x + 8, y + 12);
    obj("vending_drinks", x + 6, y + 14); obj("snack_vending", x + 8, y + 14); obj("bin_office", x + 3, y + 8); obj("trash", x + 12, y + 8);
    obj("fence_chain", x + 3, y + 6, 24); obj("fence_chain", x + 11, y + 6, 24);
    decal("graffiti_tag", (x + 3) * T, (y + 7.5) * T); decal("graffiti_crown", (x + 12) * T, (y + 7.5) * T);
    zones.push({ name: "Skatepark", x: x * T, y: y * T, w: B * T, h: B * T });
    labels.push({ x: (x + 7.5) * T, y: (y + 12) * T, text: "SKATEPARK" });
  }
  residential(1, 2, "Elm Residences");
  { // Gang HQ & warehouses
    const { x, y } = block(2, 2);
    fill(x, y, B, B, "sidewalk_dark");
    building({ x: x + 1, y, w: 8, h: 7, facade: 4, wall: "wall_brick_dark", roof: "roof_flat", flat: true, door: "door_dark_lamp", windows: ["window_small"], upper: ["window_small"], sign: "HQ", kind: "hq", title: "Gang HQ" });
    building({ x: x + 10, y, w: 5, h: 6, facade: 2, wall: "wall_dark", roof: "roof_metal", door: "door_neon", windows: ["window_small"], sign: "PK REWARDS", kind: "trophy", title: "PK Rewards" });
    scenery({ x, y: y + 8, w: 2, h: 3, facade: 2, wall: "wall_dark", roof: "roof_slate", windows: ["window_small"] });
    decal("graffiti_skull", (x + 3) * T, (y + 8.4) * T); decal("graffiti_tag", (x + 9) * T, (y + 9) * T);
    building({ x: x + 2, y: y + 11, w: 11, h: 4, front: "warehouse", facade: 2, wall: "wall_brick_red", roof: "roof_metal", garage: "garage_industrial", windows: ["window_small"], kind: "warehouse", title: "Depot" });
    obj("barrier_red", x + 6, y + 8); obj("electric_box", x + 14, y + 8); obj("arm_tyres", x + 4, y + 9); obj("arm_tyres", x + 5, y + 9, 8);
    obj("dumpster_green", x + 12, y + 8, 10); obj("trash_bags", x + 14, y + 9, 8); obj("barrel_red", x + 1, y + 9); obj("barrel_red", x + 2, y + 9, -10);
    obj("crate_stack", x + 9, y + 8); obj("crate", x + 8, y + 8, 14); obj("fence_chain", x, y + 14, 24); obj("fence_chain", x + 14, y + 14, 24);
    zones.push({ name: "Eastside", x: x * T, y: y * T, w: B * T, h: B * T });
  }
  { // Harbour front: dealership, fish market and a promenade
    const { x, y } = block(3, 2);
    fill(x, y, B, B, "cobble1"); fill(x, y + 7, B, 2, "brick_paving");
    building({ x: x + 1, y, w: 7, h: 6, facade: 2, wall: "wall_wood", roof: "roof_red", door: "door_wood_lamp", windows: ["window_warm"], sign: "CAR DEALER", kind: "carshop", title: "Car Dealership", front: "cars" });
    scenery({ x: x + 10, y, w: 5, h: 6, facade: 2, wall: "wall_navy", roof: "roof_blue", windows: ["window_shop"], sign: "FISH MARKET" });
    obj("palm_big", x + 2, y + 8); obj("palm_big", x + 12, y + 8); obj("lamp_classic", x + 7, y + 8); obj("lamp_classic", x + 9, y + 7);
    obj("market_stall", x + 4, y + 11); obj("market_tent", x + 10, y + 11); obj("pergola", x + 14, y + 7);
    obj("barrel_wood", x + 1, y + 13); obj("crate_stack", x + 13, y + 14); obj("cafe_table", x + 7, y + 13); obj("cafe_table", x + 7, y + 11);
    obj("bench_park", x + 3, y + 14); obj("bollard_light", x, y + 7); obj("bollard_light", x + 14, y + 9);
    zones.push({ name: "Harbor Front", x: x * T, y: y * T, w: B * T, h: B * T });
  }

  // ---------- Southside: a district across the sea, reached by a bridge from the harbor pier ----------
  {
    const sy = [SOUTH_Y + 1, SOUTH_Y + 1 + C + B];                 // tops of the two horizontal corridors (88, 110)
    const sBottom = sy[1] + C;                                     // 117
    fill(0, SOUTH_Y, CITY_W, MAP_H - SOUTH_Y, grass);
    // vertical streets
    for (let k = 0; k <= NX; k++) {
      const x = vx(k);
      for (let y = sy[0]; y < sBottom; y++) {
        set(x, y, "sidewalk1"); set(x + 1, y, "sidewalk2");
        set(x + 2, y, "asphalt"); set(x + 3, y, "road_dash_v"); set(x + 4, y, "asphalt");
        set(x + 5, y, "sidewalk2"); set(x + 6, y, "sidewalk1");
      }
    }
    for (const y of sy) {
      for (let x = roadLeft; x < roadRight; x++) {
        const off = (x - M) % (C + B), inV = off < C;
        for (let j = 0; j < C; j++) {
          if (inV && off >= 2 && off <= 4 && (j === 0 || j === 1 || j === 5 || j === 6)) { set(x, y + j, j === 1 || j === 5 ? "crosswalk_v" : "asphalt"); continue; }
          if (j === 0 || j === 6) { if (!inV) set(x, y + j, "sidewalk1"); continue; }
          if (j === 1 || j === 5) { if (!inV) set(x, y + j, "sidewalk2"); continue; }
          if (inV && off >= 2 && off <= 4) { set(x, y + j, "asphalt"); continue; }
          if (inV && (off === 1 || off === 5)) { set(x, y + j, "crosswalk_v", 1); continue; }
          set(x, y + j, j === 3 ? "road_dash_v" : "asphalt", j === 3 ? 1 : 0);
        }
      }
    }
    // the bridge: a wooden deck from the end of the pier across the last strip of water
    const bx = vx(3) + C + 4;
    fill(bx, SOUTH_Y - 1, 4, 2, "floor_wood");
    obj("lamp_classic", bx - 1, SOUTH_Y - 1); obj("lamp_classic", bx + 4, SOUTH_Y - 1);
    labels.push({ x: (bx + 2) * T, y: (SOUTH_Y + 0.6) * T, text: "SOUTHSIDE" });
    // street furniture
    for (let k = 0; k <= NX; k++) for (let y = sy[0] + 8; y < sBottom - 3; y += 6) {
      if (y > sy[1] - 3 && y < sy[1] + C) continue;
      obj("lamp_curved", vx(k), y, 8); obj("lamp_curved", vx(k) + 6, y + 3, -8);
    }
    for (const y of sy) for (let x = roadLeft + 4; x < roadRight - 2; x += 7) { if ((x - M) % (C + B) < C + 1) continue; obj("lamp_double", x, y, 0, 4); }
    const sblock = (i: number) => ({ x: vx(i) + C, y: sy[0] + C });
    { // Scrapyard
      const { x, y } = sblock(0);
      fill(x, y, B, B, "dirt");
      building({ x: x + 1, y: y + 3, w: 8, h: 3, front: "warehouse", facade: 2, wall: "wall_brick_dark", roof: "roof_metal", windows: ["window_small"] });
      building({ x: x + 10, y, w: 5, h: 5, facade: 2, wall: "wall_dark", front: "garage", roof: "roof_slate", garage: "garage_industrial", windows: ["window_small"] });
      obj("dumpster_green", x + 9, y + 7); obj("trash_bags", x + 13, y + 7, 6); obj("barrel_red", x + 1, y + 8); obj("barrel_blue", x + 2, y + 8, -10);
      obj("crate_stack", x + 5, y + 9); obj("crate", x + 7, y + 9, 12); obj("crate_stack", x + 10, y + 11); obj("water_tower", x + 13, y + 11);
      obj("arm_tyres", x + 3, y + 11); obj("arm_tyres", x + 4, y + 11, 6); obj("arm_tyres", x + 3, y + 12); obj("arm_pallet", x + 7, y + 12); obj("arm_jerrycan", x + 8, y + 13);
      obj("fence_chain", x + 1, y + 14, 24); obj("fence_chain", x + 5, y + 14, 24); obj("fence_chain", x + 9, y + 14, 24); obj("fence_chain", x + 13, y + 14, 24);
      obj("barrier_red", x + 4, y + 7); obj("cone", x + 8, y + 8); obj("electric_box", x + 14, y + 7);
      zones.push({ name: "Scrapyard", x: x * T, y: y * T, w: B * T, h: B * T });
    }
    { // Southside Market
      const { x, y } = sblock(1);
      fill(x, y, B, B, "cobble1"); fill(x + 6, y, 3, B, "brick_paving");
      scenery({ x: x + 1, y, w: 5, h: 5, facade: 2, wall: "wall_brick_red", roof: "roof_red", windows: ["window_warm"], sign: "GROCERY" });
      scenery({ x: x + 9, y, w: 5, h: 5, facade: 2, wall: "wall_cream", roof: "roof_blue", windows: ["window_shop"], sign: "BAKERY" });
      obj("pergola", x + 7, y + 6); obj("market_stall", x + 2, y + 8); obj("market_tent", x + 12, y + 8); obj("market_stall", x + 3, y + 12); obj("market_tent", x + 11, y + 12);
      obj("palm_big", x + 5, y + 6); obj("palm_big", x + 9, y + 6); obj("cafe_table", x + 7, y + 9); obj("cafe_table", x + 7, y + 12); obj("cafe_table", x + 7, y + 14);
      obj("lamp_classic", x + 6, y + 10); obj("lamp_classic", x + 8, y + 10); obj("bench_wood", x + 1, y + 14); obj("bench_wood", x + 14, y + 14);
      zones.push({ name: "Southside Market", x: x * T, y: y * T, w: B * T, h: B * T });
      labels.push({ x: (x + 7.5) * T, y: (y + 5.5) * T, text: "SOUTHSIDE MARKET" });
    }
    { // Docklands (tough fighters live here)
      const { x, y } = sblock(2);
      fill(x, y, B, B, "asphalt");
      for (let k = 0; k < 6; k++) set(x + 1 + k * 2, y + 8, "parking");
      building({ x, y: y + 2, w: 7, h: 4, front: "office", facade: 4, wall: "wall_dark", roof: "roof_flat", flat: true, windows: ["window_blinds"], upper: ["window_frame"] });
      building({ x: x + 8, y: y + 2, w: 7, h: 4, front: "apartments", facade: 2, wall: "wall_brick_dark", roof: "roof_metal", windows: ["window_small"] });
      building({ x: x + 9, y: y + 10, w: 6, h: 5, facade: 2, wall: "wall_navy", front: "garage", roof: "roof_slate", garage: "garage_industrial", windows: ["window_small"] });
      obj("crate_stack", x + 2, y + 10); obj("crate", x + 4, y + 10, 10); obj("barrel_red", x + 6, y + 11); obj("barrel_red", x + 7, y + 11, -12);
      obj("crate_stack", x + 1, y + 12); obj("arm_pallet", x + 4, y + 13); obj("arm_camo_crates", x + 6, y + 14);
      obj("dumpster_green", x + 12, y + 8); obj("trash_bags", x + 13, y + 9, 6); obj("barrier_yellow", x + 5, y + 7, 0, 10); obj("cone", x + 9, y + 7);
      obj("bollard_light", x + 1, y + 14); obj("bollard_light", x + 8, y + 14);
      zones.push({ name: "Docklands", x: x * T, y: y * T, w: B * T, h: B * T });
    }
    { // Armory Row: right next to the bridge, a safe zone so shopping is calm
      const { x, y } = sblock(3);
      fill(x, y, B, B, "sidewalk_dark");
      fill(x, y + 6, B, 1, "arm_curb"); fill(x + 11, y + 1, 4, 5, "arm_gravel"); fill(x, y + 7, B, 2, "arm_stone");
      building({ x: x + 1, y, w: 9, h: 6, facade: 2, wall: "wall_armory_dark_brick", roof: "roof_armory", door: "door_armory", windows: ["window_barred_wide"], sign: "ARMORY", kind: "armory", title: "Armory" });
      for (const [px, py] of [[1, 7], [2, 7], [8, 7], [9, 7]]) obj("arm_sandbag_line", x + px, y + py, 0, 6);
      obj("arm_bollard", x + 4, y + 8); obj("arm_bollard", x + 7, y + 8);
      obj("arm_street_sign", x + 0, y + 10); obj("arm_streetlamp", x + 10, y + 8); obj("arm_floodpole", x + 14, y + 6);
      obj("arm_fence", x + 12, y + 1, 0, 0); obj("arm_fence", x + 13, y + 1, 0, 0); obj("arm_booth", x + 13, y + 3);
      obj("arm_van_left", x + 12, y + 5); obj("arm_crates", x + 12, y + 8); obj("arm_barrels", x + 14, y + 8);
      obj("arm_bench", x + 3, y + 10); obj("arm_target_board", x + 8, y + 12); obj("arm_jersey", x + 10, y + 11); obj("arm_dumpster", x + 13, y + 11);
      obj("arm_trash_can", x + 5, y + 10); obj("arm_bush", x + 1, y + 13); obj("arm_bush", x + 6, y + 13); obj("tree_city", x + 2, y + 13);
      zones.push({ name: "Armory Row", x: x * T, y: y * T, w: B * T, h: B * T, safe: true });
      labels.push({ x: (x + 7.5) * T, y: (y + 9.5) * T, text: "ARMORY ROW" });
    }
    { // South Park: the green edge of the map
      const y = sBottom;
      for (let x = 1; x < CITY_W - 1; x += 4) obj(pick(["tree_round", "tree_city", "tree_green", "pine"]), x, y + 1 + (x % 3), R() * 8 - 4);
      for (let x = 5; x < CITY_W - 3; x += 14) { obj("bench_wood", x, y + 4); obj("flowers_mix", x + 3, y + 5); obj("bush1", x + 6, y + 4); }
      zones.push({ name: "South Park", x: 0, y: y * T, w: CITY_W * T, h: (MAP_H - y) * T });
    }
  }

  // keep entrances clear: drop anything placed right in front of a door
  const clear = objects.filter((o) => !doors.some((d) => d.id.startsWith("door_")
    && o.x > d.rect.x - 34 && o.x < d.rect.x + d.rect.w + 34 && o.y > d.rect.y - 8 && o.y < d.rect.y + 100));
  objects.length = 0; objects.push(...clear);

  const map: MapData = {
    name: "city", version: 1, art: [LAYOUT_ART], width: MAP_W, height: MAP_H, tile: T,
    palette, ground, rot: rot.some((r) => r) ? rot : undefined,
    decals, objects, buildings, doors, spawns, zones, labels, rooms, shops,
  };
  ensureHousing(map);          // player-home plots on the far side of the map
  ensureCombatZone(map);       // the walled wasteland where the street fighters live
  ensureSafehouses(map, meta);
  ensureHalls(map, meta);       // Admin House + Events Hall near the plaza
  refreshHallArt(map, meta);    // their art, and the art of the five gang bases
  refreshBaseFronts(map, meta); // the outside of the gang bases
  ensureBaseSiege(map, meta);
  ensureJail(map, meta);        // closed cell for players an admin jails or bans
  ensurePetShop(map, meta);     // Pet Corner stall in Sunset Park
  ensureRideShop(map, meta);    // skateboards and bikes at the Skatepark
  ensureUpperFloors(map, meta); // stairs up to a first floor in some buildings
  ensurePlazaBeds(map);         // lawn beds in the corners of the Central Plaza
  ensureCozyCity(map, meta);    // furniture for the half-empty rooms, tiled roofs
  return map;
}
