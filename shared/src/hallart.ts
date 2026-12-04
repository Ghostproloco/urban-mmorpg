// Art pass for the five gang bases (interior), the Events Hall and the Admin House. Idempotent: it repaints the floors and
// walls of those rooms and re-places their furniture from the tables below, then marks the map (`map.art`) so a map
// saved by admins is upgraded exactly once. Sprites come from tools/import_hall_art.py.
import type { MapData, WorldMeta } from "./types";
import { ADMIN_HOUSE, EVENTS_HALL } from "./halls";

export const HALL_ART = "hall-art-v1";
type Item = [type: string, dx: number, dy: number];   // dx, dy in tiles from the room's top-left corner (feet of the object)

/** floor tile, wall prefix (the game appends _t / _b) and furniture of each base room (19 x 18 tiles; the safe stays at 9.5, 5) */
const BASES: { floor: string; wall: string; items: Item[] }[] = [
  { floor: "fl_bs_steel", wall: "wall_in_bssteel", items: [] },            // Industrial
  { floor: "fl_bs_carpet", wall: "wall_in_bsbrick", items: [] },           // Eastside HQ
  { floor: "fl_bs_concrete", wall: "wall_in_bsconcrete", items: [] },      // Skatepark
  { floor: "fl_bs_checker", wall: "wall_in_bsneon", items: [] },           // Nightlife
  { floor: "fl_bs_rubber", wall: "wall_in_bscontainer", items: [] },       // Harbor Front
];
const BASE_COMMON: Item[] = [
  ["bs_rack_0", 3.2, 3.6], ["bs_rack_2", 15.8, 3.6], ["bs_lockers", 6, 3.9], ["bs_locker", 13.4, 3.9],
  ["bs_sandbags_0", 4.5, 9.5], ["bs_sandbags_0", 14.5, 9.5], ["bs_sandbags_3", 2.2, 11.5], ["bs_sandbags_3", 16.8, 11.5],
  ["bs_crates", 2.8, 14.8], ["bs_chest", 5.2, 15], ["bs_barrel_red", 15.2, 14.6], ["bs_barrel_blue", 16.4, 14.6],
  ["bs_map_table", 3.3, 6.9], ["bs_sofa", 15, 7.2], ["bs_floodlight", 1.8, 8.4], ["bs_floodlight", 17.2, 8.4],
  ["bs_ammo_green", 7, 12.6], ["bs_ammo_open", 12, 12.6], ["bs_banner", 9.5, 2.9], ["bs_mat", 9.5, 16.3],
];

const EVENTS: Item[] = [
  ["ev_stage", 12, 6.6], ["ev_speaker", 5.3, 6.2], ["ev_speaker", 18.7, 6.2], ["ev_board", 3, 3.7], ["ev_poster_0", 21, 3.1], ["ev_poster_3", 22.4, 3.1],
  ["ev_dj", 20.6, 9.6], ["ev_podium", 12, 8.6], ["ev_prizes", 3.6, 9.2],
  ["ev_table4", 5.4, 12.2], ["ev_table4", 18.6, 12.8], ["ev_table2", 8.2, 14.6], ["ev_table2", 15.8, 14.8],
  ["ev_buffet", 20, 15.8], ["ev_ticket", 2.8, 15.8], ["ev_balloons_0", 9, 7.6], ["ev_balloons_1", 15, 7.6], ["ev_balloons_2", 1.8, 7.2], ["ev_balloons_3", 22.2, 7.2],
  ["ev_lights", 7.4, 10.6], ["ev_lights", 16.6, 10.6], ["ev_discoball", 12, 10.6], ["ev_led", 10.4, 10.6], ["ev_led", 13.6, 10.6],
  ["ev_palm", 1.8, 12.4], ["ev_palm_small", 22.4, 6.8], ["ev_arcade", 22.2, 12.4], ["ev_photowall", 4.4, 5.4],
  ["ev_sofa", 5, 17.1], ["ev_sofa_corner", 19.4, 17.1], ["ev_rope_a", 10.2, 15.6], ["ev_rope_b", 13.8, 15.6],
];
const ADMIN: Item[] = [
  ["ad_screen", 12, 3.9], ["ad_rack_0", 2.6, 4.6], ["ad_rack_1", 3.8, 4.6], ["ad_rack_2", 5, 4.6], ["ad_vault_door", 21.4, 3.9], ["ad_camera", 18.4, 2.9],
  ["ad_desk", 12, 8.4], ["ad_shelf", 3.4, 8.3], ["ad_trophies", 20.6, 8.3],
  ["ad_table", 17.6, 12.4], ["ad_sofa", 6.4, 12.6], ["ad_armchair", 10.6, 12.6], ["ad_coffee", 6.4, 14.4],
  ["ad_cabinet", 1.8, 12.6], ["ad_drawers", 3.4, 16.6], ["ad_coffeemachine", 21.8, 16.2], ["ad_water", 20.2, 16.4],
  ["ad_plant", 8.8, 16.6], ["ad_plant2", 14.8, 16.6], ["ad_lamp", 9, 11.2], ["ad_lamp3", 22.4, 11.4], ["ad_planter", 12.6, 17.2],
];

export function refreshHallArt(map: MapData, meta: WorldMeta): boolean {
  if (map.art?.includes(HALL_ART)) return false;
  if (!meta.objects.bs_safe_0 || !meta.objects.ev_stage || !meta.objects.ad_desk) return false;       // art not installed
  const T = map.tile, pal = (name: string) => { let i = map.palette.indexOf(name); if (i < 0) { i = map.palette.length; map.palette.push(name); } return i; };
  const repaint = (room: { x: number; y: number; w: number; h: number }, floor: string, wall: string, items: Item[], keep?: (t: string) => boolean) => {
    const tx = Math.round(room.x / T), ty = Math.round(room.y / T), cols = Math.round(room.w / T), rows = Math.round(room.h / T);
    for (let dy = 0; dy < rows; dy++) for (let dx = 0; dx < cols; dx++) {
      if (dx === 0 || dx === cols - 1 || dy === rows - 1) continue;                      // the outer edge stays as it is
      map.ground[(ty + dy) * map.width + tx + dx] = pal(dy < 2 ? `${wall}_${dy ? "b" : "t"}` : floor);
    }
    map.objects = map.objects.filter((o) => !(o.x >= room.x && o.x <= room.x + room.w && o.y >= room.y && o.y <= room.y + room.h) || (keep ? keep(o.type) : false));
    for (const [type, dx, dy] of items) if (meta.objects[type]) map.objects.push({ type, x: Math.round(room.x + dx * T), y: Math.round(room.y + dy * T) });
  };

  for (const [i, sh] of (map.safehouses ?? []).entries()) {
    const spec = BASES[i % BASES.length], R = sh.room;
    repaint(R, spec.floor, spec.wall, [["bs_safe_0", 9.5, 5], ...BASE_COMMON, ...spec.items]);
    // the old safe object is gone with the room's furniture; its hit area is unchanged (map.safehouses[i].safe)
  }
  const hall = (name: string) => map.zones.find((z) => z.name === name);
  const ev = hall(EVENTS_HALL), ad = hall(ADMIN_HOUSE);
  if (ev) {
    repaint(ev, "fl_ev_parquet", "wall_in_evbrick", EVENTS);
    // a dance floor in front of the stage and a red carpet to the door
    const tx = Math.round(ev.x / T), ty = Math.round(ev.y / T);
    for (let dy = 9; dy <= 12; dy++) for (let dx = 8; dx <= 15; dx++) map.ground[(ty + dy) * map.width + tx + dx] = pal("fl_ev_dance");
    for (let dy = 13; dy <= 16; dy++) for (const dx of [11, 12]) map.ground[(ty + dy) * map.width + tx + dx] = pal("fl_ev_carpet");
  }
  if (ad) repaint(ad, "fl_ad_marble", "wall_in_adslate", ADMIN);
  // the fronts of both houses: the facade picture replaces the plain generated building (same door)
  const front = (id: string, art: string, wallMass: string) => {
    const bi = map.buildings.findIndex((b) => b.id === id); if (bi < 0 || !meta.objects[art]) return;
    const b = map.buildings[bi];
    map.buildings.splice(bi, 1);
    map.objects = map.objects.filter((o) => o.type !== art || Math.abs(o.x - (b.x + b.w / 2) * T) > 4);
    map.objects.push({ type: art, x: Math.round((b.x + b.w / 2) * T), y: Math.round((b.y + b.h) * T) });
    for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) map.ground[(b.y + dy) * map.width + b.x + dx] = pal(wallMass);   // solid mass behind the facade
  };
  front("hall_events", "hall_events_front", "wall_in_evbrick_t"); front("hall_admin", "hall_admin_front", "wall_in_adslate_t");
  map.art = [...(map.art ?? []), HALL_ART];
  return true;
}

export const BASE_FRONT_ART = "base-fronts-v1";
/** the outside of the gang bases: a facade picture per district (Eastside keeps its Gang HQ building), crest, lamps and props */
export function refreshBaseFronts(map: MapData, meta: WorldMeta): boolean {
  if (map.art?.includes(BASE_FRONT_ART)) return false;
  if (!meta.objects.basex_front_0 || !map.safehouses?.length) return false;
  const T = map.tile, pal = (name: string) => { let i = map.palette.indexOf(name); if (i < 0) { i = map.palette.length; map.palette.push(name); } return i; };
  const mass = ["wall_in_bssteel_t", "wall_in_bsbrick_t", "wall_in_bsconcrete_t", "wall_in_bsneon_t", "wall_in_bscontainer_t"];
  for (let i = 0; i < map.safehouses.length; i++) {
    const bi = map.buildings.findIndex((b) => b.id === `safehouse_${i}`); if (bi < 0) continue;     // Eastside uses the HQ building
    const b = map.buildings[bi], cx = (b.x + b.w / 2) * T, base = (b.y + b.h) * T;
    map.buildings.splice(bi, 1);
    for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) map.ground[(b.y + dy) * map.width + b.x + dx] = pal(mass[i]);
    const put = (type: string, x: number, y: number) => map.objects.push({ type, x: Math.round(x), y: Math.round(y) });
    put(`basex_front_${i}`, cx, base);
    put(`basex_crest_${i}`, cx, base - 36);
    put(`basex_lamp_${i}`, cx - 80, base - 12); put(`basex_lamp_${i}`, cx + 80, base - 12);
    put(`basex_crates_${i}`, cx - 100, base + 2); put(`basex_barrels_${i}`, cx + 100, base + 2);   // against the wall: the doorstep stays open
  }
  map.art = [...(map.art ?? []), BASE_FRONT_ART];
  return true;
}
