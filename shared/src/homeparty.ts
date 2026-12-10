// House parties: the owner opens their home for PARTY_MS; anybody can go in from the phone while it lasts.
// Lights and music play inside the house; guests who dance earn a little XP; the host gets the "Anfitrión" medal for a
// party with 3+ guests at once.
export const PARTY_MS = 15 * 60_000;
export const PARTY_COOLDOWN_MS = 30 * 60_000;
export const PARTY_XP_EVERY_MS = 15_000;
export const PARTY_XP = 2;
/** px rect of the house floor (the lights stay inside) */
export interface HomeParty { host: string; plot: number; until: number; x: number; y: number; w: number; h: number; guests: number }
