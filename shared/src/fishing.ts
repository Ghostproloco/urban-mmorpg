// Fishing: stand on the shore or the pier facing the water, cast, wait for the bite and reel in at the right moment.
// Fish go to the bag (sell them at the Fish Market); the album (inv key fishdex_<id>) remembers every species caught.
import type { MapData } from "./types";

export interface FishDef {
  id: string; name: string; price: number; weight: number;
  /** only bites at night / by day (undefined = any time) */
  when?: "day" | "night";
  /** ms you have to reel in once it bites */
  window: number;
  rarity: "basura" | "común" | "poco común" | "rara" | "épica" | "legendaria";
}

export const FISH: FishDef[] = [
  { id: "boot",       name: "Bota vieja",       price: 2,    weight: 9,   window: 1200, rarity: "basura" },
  { id: "can",        name: "Lata oxidada",     price: 1,    weight: 7,   window: 1200, rarity: "basura" },
  { id: "sardine",    name: "Sardina",          price: 12,   weight: 30,  window: 1100, rarity: "común" },
  { id: "mackerel",   name: "Caballa",          price: 18,   weight: 22,  window: 1050, rarity: "común" },
  { id: "seabream",   name: "Dorada",           price: 30,   weight: 14,  window: 1000, rarity: "poco común" },
  { id: "seabass",    name: "Lubina",           price: 45,   weight: 10,  window: 950,  rarity: "poco común" },
  { id: "squid",      name: "Calamar",          price: 55,   weight: 9,   window: 900,  rarity: "poco común", when: "night" },
  { id: "octopus",    name: "Pulpo",            price: 70,   weight: 6,   window: 850,  rarity: "rara" },
  { id: "pufferfish", name: "Pez globo",        price: 90,   weight: 4,   window: 800,  rarity: "rara", when: "day" },
  { id: "stingray",   name: "Mantarraya",       price: 140,  weight: 3,   window: 750,  rarity: "épica", when: "night" },
  { id: "swordfish",  name: "Pez espada",       price: 200,  weight: 2,   window: 700,  rarity: "épica" },
  { id: "leviathan",  name: "Leviatán dorado",  price: 2500, weight: 0.4, window: 600,  rarity: "legendaria" },
];
export const FISH_BY_ID: Record<string, FishDef> = Object.fromEntries(FISH.map((f) => [f.id, f]));
/** inventory key of a fish in the bag / of its album entry */
export const fishItem = (id: string) => `fish_${id}`;
export const fishDexKey = (id: string) => `fishdex_${id}`;

export const FISH_WAIT_MS: [number, number] = [3000, 9000];
/** extra ms accepted after the bite window (network delay) */
export const FISH_LAG_MS = 300;
/** how far you may drift from where you cast before the line is pulled in */
export const FISH_MOVE_TOL = 24;
/** cast: water must be this far ahead of you (px) */
export const FISH_REACH = [36, 64];
export const FISH_MARKET_RANGE = 90;
export const FISH_XP = 3;

/** where the bobber lands for a player at (x, y) looking `dir`, or null when there's no water right in front */
export function castPoint(isWater: (x: number, y: number) => boolean, x: number, y: number, dir: string): { x: number; y: number } | null {
  const v = ({ north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] } as Record<string, number[]>)[dir];
  if (!v || isWater(x, y)) return null;
  for (const d of FISH_REACH) if (!isWater(x + v[0] * d, y + v[1] * d)) return null;
  return { x: Math.round(x + v[0] * 72), y: Math.round(y + v[1] * 72) };
}

/** pick what bites, for the time of day (n = night factor 0..1) */
export function rollFish(n: number, r = Math.random(), rareBoost = 1): FishDef {
  const ok = FISH.filter((f) => !f.when || (f.when === "night" ? n > 0.5 : n < 0.5));
  const w = (f: FishDef) => f.weight * (f.rarity === "rara" || f.rarity === "épica" || f.rarity === "legendaria" ? rareBoost : 1);
  const total = ok.reduce((s, f) => s + w(f), 0);
  let x = r * total;
  for (const f of ok) { x -= w(f); if (x <= 0) return f; }
  return ok[ok.length - 1];
}

/** the Fish Market (harbour front): where you sell what you caught */
export function fishMarket(map: MapData): { x: number; y: number } | null {
  const b = map.buildings.find((q) => q.sign === "FISH MARKET");
  return b ? { x: (b.x + b.w / 2) * map.tile, y: (b.y + b.h) * map.tile + 20 } : null;
}

// Fishing tournament: 10 minutes, everybody's single best catch (by price) counts; top 3 win prizes.
export const TOURNEY_LEN_MS = 10 * 60_000;
export const TOURNEY_GAP_MS: [number, number] = [30 * 60_000, 45 * 60_000];
export const TOURNEY_PRIZES = [1500, 800, 400];
export interface TourneyEntry { name: string; fish: string; price: number }
