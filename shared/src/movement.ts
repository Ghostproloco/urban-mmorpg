// Server-side movement validation (also unit tested).
import type { CollisionWorld } from "./collision";
import { RUN_SPEED } from "./protocol";

export interface MoveCheck { ok: boolean; reason?: string }

/**
 * Validate a client-reported move from (px,py) to (x,y) that took `dtMs`.
 * Allows some slack for network jitter, rejects teleports and walking into walls.
 */
export function validateMove(world: CollisionWorld, px: number, py: number, x: number, y: number, dtMs: number): MoveCheck {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, reason: "nan" };
  const dist = Math.hypot(x - px, y - py);
  const allowed = RUN_SPEED * Math.max(dtMs, 50) / 1000 * 1.5 + 8;
  if (dist > allowed) return { ok: false, reason: "speed" };
  if (world.playerBlocked(x, y)) return { ok: false, reason: "solid" };
  // ensure the straight path does not cross a solid tile (anti wall-skip)
  const steps = Math.ceil(dist / 8);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (world.playerBlocked(px + (x - px) * t, py + (y - py) * t)) {
      // allow sliding: accept if either axis-aligned path is clear
      const viaX = !world.playerBlocked(x, py) && !world.playerBlocked(x, y);
      const viaY = !world.playerBlocked(px, y) && !world.playerBlocked(x, y);
      if (!viaX && !viaY) return { ok: false, reason: "path" };
      break;
    }
  }
  return { ok: true };
}
