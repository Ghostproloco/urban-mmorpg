import type { Dir } from "@urban/shared";

/**
 * How far the other axis must win before the facing switches axis.
 * 0.3 → stay on the current axis until the stick is ~55° away from it,
 * so a thumb resting near a diagonal no longer flips north/east every frame.
 */
export const AXIS_BIAS = 0.3;

const horizontal = (d: Dir) => d === "west" || d === "east";

/**
 * Cardinal facing with hysteresis (never diagonal). `prev` is the current facing;
 * a zero vector keeps it. Used for walking, turning on the spot and the joystick arrows.
 */
export function cardinalFacing(prev: Dir, x: number, y: number, bias = AXIS_BIAS): Dir {
  const ax = Math.abs(x), ay = Math.abs(y);
  if (ax < 1e-3 && ay < 1e-3) return prev;
  const keepHorizontal = horizontal(prev) ? ax > 1e-3 && ax >= ay * (1 - bias) : ax > ay / (1 - bias);
  return keepHorizontal ? (x < 0 ? "west" : "east") : (y < 0 ? "north" : "south");
}

/**
 * Four-way aiming; the centre keeps the character's current facing (null).
 * With `prev` (the aim already shown) it uses the same hysteresis as walking.
 */
export function attackDirection(x: number, y: number, deadZone = 0.22, prev: Dir | null = null): Dir | null {
  if (Math.hypot(x, y) < deadZone) return null;
  if (prev) return cardinalFacing(prev, x, y);
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? "west" : "east";
  return y < 0 ? "north" : "south";
}
