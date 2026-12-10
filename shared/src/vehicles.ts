// Drivable cars: models sold by the Car Dealership, kept in a garage (inventory) and driven in the city.
import type { Dir } from "./types";

/** engine voice (client synthesizes it): base pitch in Hz, wave and how rough/rumbly it sounds */
export interface EngineVoice { f: number; wave: "sawtooth" | "square" | "triangle"; rough: number; gears: number }
export interface CarModel {
  id: string; name: string; price: number; speed: number; hp: number; blurb: string;
  /** sprite set in assets/cars (taxi, police, ambulance, van, pickup, jeep, convertible, hotrod, armored, bike) */
  art: string;
  /** rim style (0..5) of the wheels that spin */
  rim: number;
  engine: EngineVoice;
  /** old model kept for people who already own it; not sold any more */
  legacy?: boolean;
}

/** speed is px/s (walking is 120, running 200) */
export const CAR_MODELS: CarModel[] = [
  { id: "bike", name: "Street Bike", price: 1800, speed: 500, hp: 80, art: "bike", rim: 0, engine: { f: 150, wave: "sawtooth", rough: 0.5, gears: 5 }, blurb: "Very fast, very fragile." },
  { id: "van", name: "Delivery Van", price: 2500, speed: 270, hp: 200, art: "van", rim: 0, engine: { f: 62, wave: "triangle", rough: 0.3, gears: 3 }, blurb: "Slow, roomy and cheap." },
  { id: "taxi", name: "City Taxi", price: 3500, speed: 300, hp: 170, art: "taxi", rim: 1, engine: { f: 78, wave: "sawtooth", rough: 0.25, gears: 4 }, blurb: "Yellow and everywhere." },
  { id: "pickup", name: "Work Pickup", price: 7500, speed: 330, hp: 280, art: "pickup", rim: 0, engine: { f: 58, wave: "sawtooth", rough: 0.6, gears: 4 }, blurb: "Slow to wreck, hard to stop." },
  { id: "jeep", name: "Trail Jeep", price: 9500, speed: 340, hp: 300, art: "jeep", rim: 3, engine: { f: 64, wave: "square", rough: 0.55, gears: 4 }, blurb: "Tough off-roader with a spare on the back." },
  { id: "ambulance", name: "Ambulance", price: 14000, speed: 360, hp: 250, art: "ambulance", rim: 0, engine: { f: 66, wave: "triangle", rough: 0.35, gears: 4 }, blurb: "Big, heavy and hard to stop." },
  { id: "police", name: "Patrol Cruiser", price: 16000, speed: 420, hp: 220, art: "police", rim: 0, engine: { f: 82, wave: "sawtooth", rough: 0.35, gears: 5 }, blurb: "Black and white, fast and sturdy." },
  { id: "convertible", name: "Red Convertible", price: 24000, speed: 440, hp: 150, art: "convertible", rim: 1, engine: { f: 96, wave: "sawtooth", rough: 0.3, gears: 5 }, blurb: "Roof down, music up." },
  { id: "hotrod", name: "Flame Hot Rod", price: 45000, speed: 520, hp: 190, art: "hotrod", rim: 4, engine: { f: 46, wave: "sawtooth", rough: 0.9, gears: 4 }, blurb: "Open engine, loud as thunder." },
  { id: "armored", name: "Armored Truck", price: 80000, speed: 400, hp: 600, art: "armored", rim: 3, engine: { f: 44, wave: "square", rough: 0.7, gears: 3 }, blurb: "Nothing in the city can stop it." },
  // ---- first dealership range, kept for owners (not for sale) ----
  { id: "hatch", name: "City Hatch", price: 1500, speed: 280, hp: 120, art: "van", rim: 0, engine: { f: 70, wave: "triangle", rough: 0.3, gears: 3 }, blurb: "Small, cheap and good enough.", legacy: true },
  { id: "sedan", name: "Family Sedan", price: 4000, speed: 320, hp: 180, art: "taxi", rim: 0, engine: { f: 76, wave: "sawtooth", rough: 0.25, gears: 4 }, blurb: "Comfortable and solid.", legacy: true },
  { id: "sport", name: "Street Sport", price: 15000, speed: 420, hp: 160, art: "convertible", rim: 1, engine: { f: 98, wave: "sawtooth", rough: 0.3, gears: 5 }, blurb: "Quick and loud.", legacy: true },
  { id: "muscle", name: "Night Muscle", price: 25000, speed: 460, hp: 220, art: "police", rim: 3, engine: { f: 52, wave: "sawtooth", rough: 0.8, gears: 4 }, blurb: "Black, heavy, mean.", legacy: true },
  { id: "super", name: "Neon Super", price: 60000, speed: 540, hp: 200, art: "hotrod", rim: 5, engine: { f: 88, wave: "sawtooth", rough: 0.4, gears: 6 }, blurb: "The fastest car in the city.", legacy: true },
];
export const carModel = (id: string) => CAR_MODELS.find((c) => c.id === id);
/** models on sale at the dealership */
export const CARS_FOR_SALE = CAR_MODELS.filter((c) => !c.legacy);

export const CAR_RANGE = 90;          // how close you must be to get in
export const CAR_HIT_SPEED = 150;     // px/s needed to hurt somebody
export const CAR_HIT_RADIUS = 40;

export interface CarSnap { id: string; owner: string; name: string; model: string; x: number; y: number; dir: Dir; hp: number; maxHp: number; driver?: string; pax?: string }

// ---- street race (server/src/race.ts) ----
export const RACE_ENTRY = 100, RACE_OPEN_MS = 60_000, RACE_LIMIT_MS = 4 * 60_000, RACE_RADIUS = 110;
export const WHEEL_RACE_ENTRY = 50, WHEEL_RACE_BONUS = 200;
export interface RaceMsg { t: "race"; /** car race or bike/skate race */ kind?: "car" | "wheels"; best?: { name: string; ms: number }; state: "idle" | "open" | "racing"; start: { x: number; y: number } | null; checkpoints: { x: number; y: number }[]; next: number; until: number; racers: number }
