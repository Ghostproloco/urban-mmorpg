// Ready-made storefront art (client/public/assets/world/fronts/<id>.png, cut by tools/import_shopfronts.py).
// A building that carries `front: "<id>"` draws this picture instead of the procedural wall/door/windows. The door rectangle
// of the map is computed from the same layout, so the picture's door is the real door.

export interface FrontDef {
  w: number; h: number;              // size of the cut picture (px)
  doorCx: number; doorW: number;     // door centre (0..1 across the picture) and width (px of the picture)
  signX: number; signY: number;      // centre of the blank signboard (0..1 of the picture), for the shop name
  signColor: string;
  /** a free-standing building (house): no parapet or wall behind the picture */
  free?: boolean;
}

export const FRONTS: Record<string, FrontDef> = {
  clothes:  { w: 298, h: 278, doorCx: 0.78, doorW: 58, signX: 0.52, signY: 0.23, signColor: "#ffe9a8" },
  cafe:     { w: 292, h: 280, doorCx: 0.80, doorW: 58, signX: 0.50, signY: 0.25, signColor: "#ffe9a8" },
  food:     { w: 291, h: 277, doorCx: 0.83, doorW: 58, signX: 0.50, signY: 0.25, signColor: "#ffd2cc" },
  hats:     { w: 286, h: 277, doorCx: 0.81, doorW: 58, signX: 0.47, signY: 0.24, signColor: "#ffe9a8" },
  weapons:  { w: 312, h: 277, doorCx: 0.72, doorW: 70, signX: 0.50, signY: 0.25, signColor: "#e8e8e8" },
  pharmacy: { w: 287, h: 286, doorCx: 0.75, doorW: 58, signX: 0.50, signY: 0.28, signColor: "#ffffff" },
  cars:     { w: 308, h: 282, doorCx: 0.50, doorW: 100, signX: 0.50, signY: 0.21, signColor: "#bfe6ff" },
  bank:     { w: 300, h: 289, doorCx: 0.50, doorW: 90, signX: 0.50, signY: 0.24, signColor: "#ffe9a8" },
  police:   { w: 286, h: 288, doorCx: 0.50, doorW: 80, signX: 0.50, signY: 0.26, signColor: "#bfd8ff" },
  house1:   { w: 190, h: 165, doorCx: 0.49, doorW: 36, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  house2:   { w: 195, h: 171, doorCx: 0.44, doorW: 36, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  house3:   { w: 195, h: 156, doorCx: 0.26, doorW: 36, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  house4:   { w: 196, h: 185, doorCx: 0.41, doorW: 36, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  office:     { w: 248, h: 135, doorCx: 0.5, doorW: 40, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  apartments: { w: 258, h: 139, doorCx: 0.5, doorW: 40, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  warehouse:  { w: 268, h: 96, doorCx: 0.5, doorW: 60, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  garage:     { w: 265, h: 91, doorCx: 0.5, doorW: 60, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  church:     { w: 256, h: 82, doorCx: 0.36, doorW: 30, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  school:     { w: 278, h: 66, doorCx: 0.5, doorW: 40, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  hotel:      { w: 279, h: 88, doorCx: 0.5, doorW: 50, signX: 0.5, signY: 0.5, signColor: "#fff", free: true },
  hospital: { w: 310, h: 288, doorCx: 0.49, doorW: 100, signX: 0.50, signY: 0.325, signColor: "#a31f1f" },
};

/** where the picture goes inside a building of W x H px: scaled to fit, centred, glued to the bottom */
export function frontLayout(id: string, W: number, H: number) {
  const d = FRONTS[id];
  const k = Math.min(W / d.w, (H - 16) / d.h);
  const w = d.w * k, h = d.h * k, x = (W - w) / 2, y = H - h;
  return { x, y, w, h, k, doorCx: x + d.doorCx * w, doorW: d.doorW * k, signX: x + d.signX * w, signY: y + d.signY * h };
}
