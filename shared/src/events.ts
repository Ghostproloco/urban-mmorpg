// Surprise city events: every 8-14 minutes something happens somewhere and the whole city is told.
//  - gold:     a golden chest appears; the first one to step on it takes the money.
//  - icecream: an ice cream van parks for 3 minutes; everybody can grab one free ice cream (heals).
//  - concert:  music in Central Plaza for 3 minutes; people dancing near the stage get tips.
export type CityEventKind = "gold" | "icecream" | "concert";
export interface CityEvent { id: number; kind: CityEventKind; x: number; y: number; until: number; zone: string }
export const EVENT_GAP_MS: [number, number] = [8 * 60_000, 14 * 60_000];
export const EVENT_LEN_MS: Record<CityEventKind, number> = { gold: 5 * 60_000, icecream: 3 * 60_000, concert: 3 * 60_000 };
export const EVENT_NAME: Record<CityEventKind, string> = { gold: "Cofre dorado", icecream: "Camión de helados", concert: "Concierto en la plaza" };
export const GOLD_RANGE = 44;
export const GOLD_REWARD: [number, number] = [1000, 2500];
export const ICECREAM_RANGE = 110;
export const CONCERT_RADIUS = 380;
export const CONCERT_TIP = 15;
export const CONCERT_TIP_MS = 10_000;
export const ICECREAM_ITEM = "icecream";
