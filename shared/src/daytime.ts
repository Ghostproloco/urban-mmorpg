// Time of day, shared by server and client so everybody lives the same hour.
/** one in-game day = 24 real minutes */
export const DAY_LENGTH_MS = 24 * 60 * 1000;
/** 0..1 (0 = midnight, 0.5 = noon) at server time `now` */
export const dayTime = (now: number) => (now % DAY_LENGTH_MS) / DAY_LENGTH_MS;
/** how dark it is: 1 at midnight, 0 during the day, smooth dusk and dawn */
export const nightFactor = (t: number) => Math.min(1, Math.max(0, (Math.cos(t * Math.PI * 2) + 0.25) / 1.05));

/** peaceful neighbours walking around (never fight, can't be hurt): how many of each kind at most */
export const WALKERS = { street: 36, beach: 14, night: 10, club: 10 } as const;
export type WalkerRole = keyof typeof WALKERS;
/** px/s: strolling, not hurrying */
export const WALKER_SPEED: Record<WalkerRole, number> = { street: 54, beach: 42, night: 48, club: 38 };
/** 0..1: share of each kind out at time t */
export function walkerShare(role: WalkerRole, t: number, wet = false) {
  const n = nightFactor(t);
  if (role === "street") return 1 - 0.75 * n;                                        // busy by day, a few night owls
  if (role === "night") return n;
  if (role === "club") return 0.3 + 0.7 * n;                                         // the club is busiest at night                                                    // party people in Nightlife
  return Math.min(1, Math.max(0, Math.sin(((t - 0.3) / 0.45) * Math.PI)) * 1.3) * (wet ? 0.15 : 1);    // beach: late morning to evening; nearly empty in the rain
}
