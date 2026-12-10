// Weekly records: who caught the most fish, opened the most chests, rescued the most swimmers and won the most races
// this week (Monday 00:00 UTC to Sunday). Shown on the sign in Central Plaza; the top three of each get a prize.
export type WeeklyCat = "fish" | "chests" | "rescues" | "races";
export const WEEKLY_CATS: { id: WeeklyCat; name: string; unit: string }[] = [
  { id: "fish", name: "Más peces", unit: "peces" },
  { id: "chests", name: "Más tesoros", unit: "cofres" },
  { id: "rescues", name: "Más rescates", unit: "rescates" },
  { id: "races", name: "Más carreras ganadas", unit: "victorias" },
];
export const WEEKLY_PRIZES = [3000, 1500, 750];
export const WEEKLY_SHOW = 5;
const DAY = 86_400_000;
/** number of the week (weeks start on Monday 00:00 UTC; 1 Jan 1970 was a Thursday) */
export const weekId = (now: number) => Math.floor((now / DAY + 3) / 7);
/** when that week ends (ms) */
export const weekEnd = (id: number) => ((id + 1) * 7 - 3) * DAY;

export interface WeeklyEntry { name: string; n: number }
export interface WeeklyBoard { week: number; ends: number; boards: Record<WeeklyCat, WeeklyEntry[]>; last: Record<WeeklyCat, WeeklyEntry[]> | null }

/** where the records sign stands: south-east corner of Central Plaza (feet of the sign) */
export function weeklyBoardSpot(map: { tile: number; zones: { name: string; x: number; y: number }[] }) {
  const z = map.zones.find((q) => q.name === "Central Plaza"); if (!z) return null;
  return { x: z.x + 11.5 * map.tile, y: z.y + 13.9 * map.tile };
}
export const WEEKLY_BOARD_RANGE = 70;
