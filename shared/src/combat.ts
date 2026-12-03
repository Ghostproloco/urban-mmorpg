// The Combat Zone: a walled-off wasteland on the far east of the map where the street fighters (thugs, enforcers and
// bosses) live. The city itself has none. A gate in the Industrial Zone leads in; a safe pad just inside the gate is a
// place to rest. Deterministic and idempotent, so it can be added both to the generated map and to maps saved by admins.
import type { MapData, Placed } from "./types";
import { growMap } from "./housing";

export const COMBAT_NAME = "Combat Zone";
const W = 72, H = 56, GATE_PAD = 10;

/** the city gate: a sidewalk tile on the south edge of the Industrial Zone's road */
const CITY_GATE = { tx: 18, ty: 31 };

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** adds the Combat Zone region (grows the map to the east) if it is missing; true if the map changed */
export function ensureCombatZone(map: MapData): boolean {
  if (map.zones.some((z) => z.name === COMBAT_NAME)) return false;
  const T = map.tile, R = rng(4242);
  const x0 = map.width + 2, y0 = 20;
  growMap(map, x0 + W + 1, Math.max(map.height, y0 + H + 1));
  const pal = (name: string) => { let i = map.palette.indexOf(name); if (i < 0) { i = map.palette.length; map.palette.push(name); } return i; };
  const set = (x: number, y: number, name: string) => { map.ground[y * map.width + x] = pal(name); };
  const midY = y0 + Math.floor(H / 2), midX = x0 + Math.floor(W / 2);
  for (let y = y0; y < y0 + H; y++) for (let x = x0; x < x0 + W; x++) {
    const edge = x < x0 + 2 || y < y0 + 2 || x >= x0 + W - 2 || y >= y0 + H - 2;
    if (edge) { set(x, y, "wall_in_concrete_b"); continue; }
    const road = Math.abs(y - midY) <= 2 || Math.abs(x - midX) <= 2;
    set(x, y, road ? "asphalt" : R() < 0.22 ? "arm_gravel" : "dirt");
  }
  for (let x = x0 + 2; x < x0 + W - 2; x++) set(x, midY, "road_dash_v");
  // the gate pad: paved, safe, with the way back to the city
  const padX = x0 + 2, padY = midY - GATE_PAD / 2;
  for (let y = padY; y < padY + GATE_PAD; y++) for (let x = padX; x < padX + GATE_PAD; x++) set(x, y, "sidewalk_dark");

  const objects: Placed[] = [];
  const obj = (type: string, tx: number, ty: number, dx = 0, dy = 0) => objects.push({ type, x: Math.round((tx + 0.5) * T + dx), y: Math.round((ty + 1) * T - 6 + dy) });
  // lamps along the pad and cover scattered over the wasteland
  for (let y = padY; y < padY + GATE_PAD; y += 4) { obj("lamp_double", padX + GATE_PAD, y, 0, 4); }
  const things = ["crate_stack", "crate", "barrel_red", "barrel_blue", "barrier_red", "cone", "dumpster_green", "trash_bags", "crate", "crate_stack", "electric_box", "fence_chain"];
  for (let i = 0; i < 150; i++) {
    const x = x0 + 4 + Math.floor(R() * (W - 8)), y = y0 + 4 + Math.floor(R() * (H - 8));
    if (Math.abs(y - midY) <= 3 || Math.abs(x - midX) <= 3) continue;                       // keep the roads clear
    if (x < padX + GATE_PAD + 3 && y > padY - 3 && y < padY + GATE_PAD + 3) continue;        // and the gate
    obj(things[Math.floor(R() * things.length)], x, y, Math.floor(R() * 20) - 10, 0);
  }
  for (let i = 0; i < 6; i++) obj("water_tower", x0 + 12 + i * 11, y0 + 4 + (i % 2) * (H - 10));
  map.objects.push(...objects);

  const gx = (CITY_GATE.tx + 0.5) * T, gy = (CITY_GATE.ty + 0.5) * T;
  const arrive = { x: (padX + 3) * T, y: (midY + 0.5) * T };
  map.doors.push(
    { id: "combat_in", rect: { x: gx - 64, y: gy - 28, w: 128, h: 56 }, to: { x: arrive.x + 24, y: arrive.y, dir: "east" }, label: "Enter the Combat Zone" },
    { id: "combat_out", rect: { x: (padX + 1) * T, y: padY * T, w: 2 * T, h: GATE_PAD * T }, to: { x: gx, y: gy - 24, dir: "south" }, label: "Back to the city" },
  );
  map.labels.push({ x: gx, y: gy - 36, text: "COMBAT ZONE ▸" }, { x: (padX + GATE_PAD / 2) * T, y: (padY - 0.4) * T, text: "COMBAT ZONE · REST AREA" });
  map.zones.push(
    { name: "Combat Zone Gate", x: padX * T, y: padY * T, w: GATE_PAD * T, h: GATE_PAD * T, safe: true },
    { name: COMBAT_NAME, x: (x0 + 2) * T, y: (y0 + 2) * T, w: (W - 4) * T, h: (H - 4) * T },
  );
  return true;
}
