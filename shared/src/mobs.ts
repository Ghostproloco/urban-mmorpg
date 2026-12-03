// Fighting NPCs ("mobs"): gangs that hang around certain districts. The server moves them, hurts players and pays rewards.
import type { Dir } from "./types";

export interface MobKind { id: string; name: string; hp: number; dmg: number; speed: number; reward: [number, number]; aggro: number; size: number; weapon: string }
export const MOB_KINDS: Record<string, MobKind> = {
  thug:     { id: "thug",     name: "Street thug", hp: 50,  dmg: 5,  speed: 95,  reward: [8, 20],    aggro: 260, size: 0.72, weapon: "fists" },
  enforcer: { id: "enforcer", name: "Enforcer",    hp: 130, dmg: 10, speed: 105, reward: [25, 50],   aggro: 300, size: 0.8,  weapon: "bat" },
  cop:      { id: "cop",      name: "Police officer", hp: 110, dmg: 8, speed: 135, reward: [30, 60], aggro: 600, size: 0.8, weapon: "bat" },
  boss:     { id: "boss",     name: "Big Tony",    hp: 450, dmg: 16, speed: 90,  reward: [180, 300], aggro: 340, size: 1.0,  weapon: "sword" },
};
/** which districts have a gang, and who is in it */
export const MOB_CAMPS: { zone: string; kinds: string[] }[] = [
  { zone: "Industrial Zone", kinds: ["thug", "thug", "thug", "thug", "enforcer"] },
  { zone: "Eastside", kinds: ["thug", "thug", "thug", "thug"] },
  { zone: "Skatepark", kinds: ["thug", "thug", "thug"] },
  { zone: "Nightlife", kinds: ["thug", "thug", "enforcer", "enforcer"] },
  { zone: "Harbor Front", kinds: ["thug", "thug", "enforcer", "boss"] },
  { zone: "Docklands", kinds: ["thug", "thug", "thug", "enforcer", "enforcer", "boss"] },
  { zone: "Scrapyard", kinds: ["thug", "thug", "enforcer"] },
];
/** wanted level: stars (0-5), how long a crime stays on your record, how many officers per star */
export const WANTED_MAX = 5, WANTED_DECAY_MS = 75_000, COPS_PER_STAR = 2;
export const MOB_RESPAWN_MS = 25_000;
export const MOB_LEASH = 700;         // px from its camp before a mob gives up the chase

export interface MobSnap { id: number; k: string; x: number; y: number; dir: Dir; hp: number; maxHp: number; head: string; body: string; atk: number; mv: boolean }
