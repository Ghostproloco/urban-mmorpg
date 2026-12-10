// Types shared by client, server and tools.

export type Dir = "south" | "north" | "west" | "east";
export const DIRS: Dir[] = ["south", "north", "west", "east"];

export type Anim = "idle" | "walk" | "run" | "attack" | "hold" | "sit" | "dead";

export interface Rect { x: number; y: number; w: number; h: number }

/** Something placed in the world at pixel coordinates (feet / bottom-centre anchor). */
export interface Placed { type: string; x: number; y: number; flip?: boolean }

export interface WindowPiece { piece: string; x: number; y: number } // offsets in px from building top-left

export interface Building {
  id: string;
  /** footprint in tiles */
  x: number; y: number; w: number; h: number;
  /** facade height in tiles (visible front wall at the bottom of the footprint) */
  facade: number;
  wall: string;      // building/wall_* patch
  roof: string;      // building/roof_* patch
  flat: boolean;     // flat roof with parapet
  /** ready-made storefront picture (see fronts.ts) drawn instead of the procedural wall, door and windows */
  front?: string;
  cornice?: string;
  windows: WindowPiece[];
  door?: { piece: string; x: number };       // x offset in px from building left
  roofProps?: WindowPiece[];
  sign?: string;
}

export interface Door {
  id: string;
  /** trigger area in px */
  rect: Rect;
  /** where the player appears (px, feet) */
  to: { x: number; y: number; dir: Dir };
  label: string;
  /** only admins may use it (checked on the server) */
  admin?: boolean;
}

export interface Zone extends Rect { name: string; safe?: boolean }

export interface MapData {
  baseGates?: import("./siege").BaseGate[];
  lowWalls?: Rect[];
  safehouses?: import("./safehouses").Safehouse[];
  /** art passes already applied to this map (see hallart.ts) */
  art?: string[];
  name: string;
  version: number;
  width: number;      // tiles
  height: number;     // tiles
  tile: number;       // px
  palette: string[];  // ground tile names; index into this array
  ground: number[];   // width*height palette indices
  rot?: number[];     // optional per-tile rotation (0..3, quarter turns)
  decals: Placed[];   // flat things drawn on the ground (graffiti, courts)
  objects: Placed[];  // y-sorted things (trees, lamps, benches)
  buildings: Building[];
  doors: Door[];
  spawns: { x: number; y: number }[];
  zones: Zone[];      // named districts and safe zones
  labels: { x: number; y: number; text: string }[];
  /** interior rooms (px); the camera is clamped to the room while inside */
  rooms?: (Rect & { title: string })[];
  /** player-home plots region (tiles); see housing.ts */
  housing?: { x0: number; y0: number; cols: number; rows: number; pw: number; ph: number; gap: number; yx0?: number };
  /** shop counters (px, the spot the player must be near) */
  shops?: { id: string; kind: "cafe" | "food" | "pharmacy" | "clothes" | "bait" | "cars" | "weapons" | "armory" | "hats" | "pk" | "pets" | "rides"; x: number; y: number; title: string; /** where the shopkeeper stands (behind the counter); older maps use the spot in front of it */ npc?: { x: number; y: number } }[];
}

/** Object metadata produced by tools/build_world_assets.py (world.json). */
export interface ObjectMeta { file: string; w: number; h: number; kind: string; body?: [number, number] }
export interface WorldMeta {
  tile: number;
  ground: Record<string, string>;
  objects: Record<string, ObjectMeta>;
  building: Record<string, { file: string; w: number; h: number }>;
}

export interface Appearance { head: string; body: string; hat?: string }

export interface PlayerState {
  id: string;
  name: string;
  x: number; y: number;
  dir: Dir;
  anim: Anim;
  hp: number;
  maxHp: number;
  look: Appearance;
  money: number;
  admin?: boolean;
}

/** marker stored in map.art: maps saved without it still have the first (sparse) city layout and are replaced when the server loads them */
export const LAYOUT_ART = "layout5";
