// Fighting NPCs ("mobs"): gangs that hang around certain districts. The server moves them, hurts players and pays rewards.
import type { Dir } from "./types";

export interface MobKind { id: string; name: string; hp: number; dmg: number; speed: number; reward: [number, number]; aggro: number; size: number; weapon: string }
export const MOB_KINDS: Record<string, MobKind> = {
  thug:     { id: "thug",     name: "Street thug", hp: 25,  dmg: 2,  speed: 95,  reward: [8, 20],    aggro: 260, size: 0.72, weapon: "fists" },
  enforcer: { id: "enforcer", name: "Enforcer",    hp: 65, dmg: 5, speed: 105, reward: [25, 50],   aggro: 300, size: 0.8,  weapon: "bat" },
  cop:      { id: "cop",      name: "Police officer", hp: 55, dmg: 4, speed: 135, reward: [30, 60], aggro: 600, size: 0.8, weapon: "bat" },
  civilian: { id: "civilian", name: "Citizen",    hp: 20,  dmg: 0,  speed: 60,  reward: [0, 0],      aggro: 0,   size: 0.74, weapon: "fists" },
  boss:     { id: "boss",     name: "Big Tony",    hp: 225, dmg: 8, speed: 90,  reward: [180, 300], aggro: 340, size: 1.0,  weapon: "sword" },
};
/** a peaceful neighbour (server/src/walkers.ts): not in MOB_KINDS so it can never be spawned as a fighter */
export const WALKER_KIND: MobKind = { id: "walker", name: "", hp: 1, dmg: 0, speed: 54, reward: [0, 0], aggro: 0, size: 0.74, weapon: "fists" };
/** which districts have a gang, and who is in it */
/** the street fighters live ONLY in the Combat Zone (a walled wasteland at the far east, gate in the Industrial Zone) */
export const MOB_CAMPS: { zone: string; kinds: string[] }[] = [
  { zone: "Combat Zone", kinds: [...Array(12).fill("thug"), ...Array(6).fill("enforcer"), "boss", "boss"] },
];
/** wanted level: stars (0-5), how long a crime stays on your record, how many officers per star */
export const WANTED_MAX = 5, WANTED_DECAY_MS = 75_000, COPS_PER_STAR = 2;
export const MOB_RESPAWN_MS = 25_000;
export const MOB_LEASH = 700;         // px from its camp before a mob gives up the chase

export interface MobSnap { burnUntil?: number; id: number; k: string; x: number; y: number; dir: Dir; hp: number; maxHp: number; head: string; body: string; atk: number; mv: boolean; sit?: boolean; help?: boolean; dance?: number }

/** street life: peaceful pedestrians you can mug (GTA-style). Zones where they walk, how many per zone */
export const CIVILIAN_ZONES = ["Commercial District", "Nightlife", "Eastside", "Skatepark", "Harbor Front", "Sunset Park", "Southside Market", "Docklands", "Industrial Zone"];
export const CIVILIANS_PER_ZONE = 4;
export const CIVILIAN_RESPAWN_MS = 45_000;
export const MUG_RANGE = 56, MUG_LOOT: [number, number] = [15, 70];
export const MUG_STARS = 1, CIVILIAN_KILL_STARS = 2;
/** bank heist: stay in the vault room until the timer ends; police burst in meanwhile */
export const HEIST_MS = 45_000, HEIST_COOLDOWN_MS = 6 * 60_000, HEIST_LOOT: [number, number] = [2500, 4000], HEIST_STARS = 3, HEIST_RANGE = 80;
export const BANK_ROOM = "City Bank";

/** shop robbery: threaten the clerk at a register (instant, small take, police come) */
export const SHOP_ROB_RANGE = 70;
export const SHOP_ROB_LOOT: [number, number] = [150, 420];
export const SHOP_ROB_STARS = 2;
export const SHOP_ROB_COOLDOWN_MS = 4 * 60000;
export const REGISTER_TYPES = ["register", "arm_register"];

/** at 4+ stars the officers are heavily armoured (more HP, riot-guard look) */
export const SWAT_STARS = 4;
export const SWAT_HP_MULT = 2;

/** surrender: give yourself up to the police (1-3 stars) - a fine, a clean record and a short wait at the station */
export const SURRENDER_MAX_STARS = 3;
export const SURRENDER_ROOT_MS = 6000;
/** parked cars of the city that anybody can steal */
export const NPC_CARS = 18;
export const NPC_CAR_RESPAWN_MS = 90_000;
export const NPC_CAR_MODELS = ["taxi", "van", "pickup", "jeep", "hatch", "sedan", "convertible", "sport"];
export const STEAL_STARS = 1;
export const CHOP_RATE = 0.12;          // a stolen car sold at the Scrapyard pays this share of its price
export const CHOP_ZONE = "Scrapyard";

/** police and wanted stars: switched off for now (crimes still pay; nobody comes after you). Tests turn it on per game. */
export const POLICE_ENABLED = false;
