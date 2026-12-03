import type { Dir } from "@urban/shared";

/** Four-way aiming; the centre keeps the character's current facing. */
export function attackDirection(x: number, y: number, deadZone = 0.22): Dir | null {
  if (Math.hypot(x, y) < deadZone) return null;
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? "west" : "east";
  return y < 0 ? "north" : "south";
}
