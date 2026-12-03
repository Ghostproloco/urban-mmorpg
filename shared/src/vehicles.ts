// Drivable cars: models sold by the Car Dealership, kept in a garage (inventory) and driven in the city.
import type { Dir } from "./types";

export interface CarModel { id: string; name: string; price: number; speed: number; hp: number; tint: number; blurb: string }

/** speed is px/s (walking is 120, running 200) */
export const CAR_MODELS: CarModel[] = [
  { id: "hatch", name: "City Hatch", price: 1500, speed: 280, hp: 120, tint: 0xffffff, blurb: "Small, cheap and good enough." },
  { id: "sedan", name: "Family Sedan", price: 4000, speed: 320, hp: 180, tint: 0xff8a80, blurb: "Comfortable and solid." },
  { id: "pickup", name: "Work Pickup", price: 7500, speed: 330, hp: 280, tint: 0xa5d66b, blurb: "Slow to wreck, hard to stop." },
  { id: "sport", name: "Street Sport", price: 15000, speed: 420, hp: 160, tint: 0xffe066, blurb: "Quick and loud." },
  { id: "muscle", name: "Night Muscle", price: 25000, speed: 460, hp: 220, tint: 0x5a5a66, blurb: "Black, heavy, mean." },
  { id: "super", name: "Neon Super", price: 60000, speed: 540, hp: 200, tint: 0xc58bff, blurb: "The fastest car in the city." },
];
export const carModel = (id: string) => CAR_MODELS.find((c) => c.id === id);

export const CAR_RANGE = 90;          // how close you must be to get in
export const CAR_HIT_SPEED = 150;     // px/s needed to hurt somebody
export const CAR_HIT_RADIUS = 40;

export interface CarSnap { id: string; owner: string; name: string; model: string; x: number; y: number; dir: Dir; hp: number; maxHp: number; driver?: string; pax?: string }
