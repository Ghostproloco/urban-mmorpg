// Weather: the sky changes in 5-minute slots picked from the server clock, so every screen and the server agree
// without sending anything. Rain brings the rare fish out and empties the beach; storms add thunder; fog is calm.
export type Weather = "clear" | "rain" | "storm" | "fog";
export const WEATHER_SLOT_MS = 300_000;
/** rare-and-better fish bite this much more often in rain (more again in a storm) */
export const RAIN_RARE_BOOST = 2.2;
export const STORM_RARE_BOOST = 3;

function slotHash(slot: number) { let h = (slot * 2654435761) >>> 0; h ^= h >>> 15; return h >>> 0; }

export function weatherAt(now: number): Weather {
  const h = slotHash(Math.floor(now / WEATHER_SLOT_MS)), roll = h % 100;
  if (roll < 28) return (h >>> 9) % 3 === 0 ? "storm" : "rain";      // the same rainy slots as before; a third are storms
  if (roll < 38) return "fog";
  return "clear";
}
export const isWet = (w: Weather) => w === "rain" || w === "storm";
export const WEATHER_NAME: Record<Weather, string> = { clear: "Despejado", rain: "Lluvia", storm: "Tormenta", fog: "Niebla" };
