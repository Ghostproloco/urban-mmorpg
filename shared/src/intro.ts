// The first mission: a neighbour called Nico walks a new player through a job, a first weapon, a fight, the base and a gang.
// Progress is a number in the inventory (inv.intro) that only the server moves; the game reads it to show the card and the arrow.
import type { MapData } from "./types";
import { START_WEAPONS } from "./weapons";

export const INTRO_DONE = 100;
/** Nico stands in the Central Plaza, a few steps from where everybody appears */
export const NICO = { x: 1770, y: 1866, name: "Nico", head: "wavy_beard", body: "teal_bomber" } as const;
export const NICO_RANGE = 90;
/** paid by the server to registered accounts, once: when the base gate falls (enough, with what is left, to start a gang) and at the end */
export const INTRO_PAY = { base: 400, end: 100 } as const;

export type IntroId = "meet" | "job" | "weapon" | "fight" | "base" | "gang" | "end";
export interface IntroStep { id: IntroId; title: string; hint: string; /** what Nico says when this step starts */ say: string }
/** inv.intro = position in this list + 1 */
export const INTRO: IntroStep[] = [
  { id: "meet", title: "Habla con Nico", hint: "Está en la plaza. Sigue la flecha.", say: "" },
  { id: "job", title: "Reparte una pizza", hint: "Entra en el Restaurant, pide trabajo y entrégala a tiempo.",
    say: "¡Ey! Cara nueva en el barrio. Soy Nico. Aquí todo cuesta dinero, así que empieza por un trabajo: en el Restaurant buscan repartidores." },
  { id: "weapon", title: "Compra tu primera arma", hint: "En la Gun Shop hay desde $80.",
    say: "¡Buen reparto! Pero estas calles no son un juego. Pásate por la Gun Shop y compra algo mejor que un cuchillo." },
  { id: "fight", title: "Vence a un matón", hint: "Entra en la Combat Zone y derrota a uno.",
    say: "Eso ya impone más. Pruébala en la Combat Zone: con tumbar a un matón me vale. Si caes, vuelves a intentarlo." },
  { id: "base", title: "Rompe una puerta de la base", hint: "Industrial Base: ataca una puerta hasta que caiga.",
    say: "¡Menudo golpe! Ahora lo serio: la Industrial Base. Las bandas pelean por su caja fuerte. Entra y echa abajo una puerta." },
  { id: "gang", title: "Únete a una banda", hint: "Crea la tuya o acepta una invitación.",
    say: "¡Puerta abajo! Para quedarte la caja fuerte necesitas una banda. Crea la tuya, únete a una o déjalo para otro día." },
  { id: "end", title: "Vuelve con Nico", hint: "Te espera en la plaza.",
    say: "Ya sabes moverte por aquí. Pásate por la plaza, que te debo una." },
];
export const INTRO_BYE = "Ya eres del barrio. Cuando quieras más, mira Misiones en el móvil. ¡Nos vemos por la calle!";
export const INTRO_AFTER = "¿Todo bien? En el móvil, en Misiones, hay encargos nuevos cada día.";

/** the step a player is on, or null when the mission is over */
export const introStep = (inv: Record<string, number>): IntroStep | null => INTRO[(inv.intro ?? 0) - 1] ?? null;
export const introIndex = (id: IntroId) => INTRO.findIndex((s) => s.id === id) + 1;

/** where a player starts: people who already know the city never see it */
export function introStart(p: { inv: Record<string, number>; weapons: string[]; kills: number; npcKills: number; playSeconds: number }): number {
  if (p.inv.intro) return p.inv.intro;
  const veteran = p.inv.tutorial_done || p.kills > 0 || p.npcKills > 0 || p.playSeconds > 3600 || p.weapons.some((w) => !START_WEAPONS.includes(w));
  return veteran ? INTRO_DONE : 1;
}

type Pt = { x: number; y: number };
const inside = (r: { x: number; y: number; w: number; h: number }, p: Pt) => p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h;
const mid = (d: { rect: { x: number; y: number; w: number; h: number } }): Pt => ({ x: d.rect.x + d.rect.w / 2, y: d.rect.y + d.rect.h / 2 });

/**
 * Where the arrow points from `me`: the goal itself when it is in the same place (street, room, Combat Zone), otherwise the
 * door that leads there or, from any other room, the way out. `job` is the running delivery. Null = nothing to point at.
 */
export function introTarget(map: MapData, id: IntroId, me: Pt, job: Pt | null = null): Pt | null {
  const arena = map.zones.find((z) => z.name === "Combat Zone"), rooms = map.rooms ?? [];
  const placeOf = (p: Pt) => rooms.find((r) => inside(r, p)) ?? (arena && inside(arena, p) ? arena : null);
  const goals: Pt[] = [];
  const shops = (kind: string) => (map.shops ?? []).filter((s) => s.kind === kind).map((s) => ({ x: s.x, y: s.y }));
  if (id === "meet" || id === "end") goals.push(NICO);
  else if (id === "job") goals.push(...(job ? [job] : shops("food")));
  else if (id === "weapon") goals.push(...shops("weapons"));
  else if (id === "fight" && arena) goals.push({ x: arena.x + arena.w * .55, y: arena.y + arena.h * .5 });
  else if (id === "base") for (const g of (map.baseGates ?? []).filter((q) => /entry/.test(q.id))) goals.push({ x: g.rect.x + g.rect.w / 2, y: g.rect.y + g.rect.h + 30 });
  const here = placeOf(me), dist = (p: Pt) => Math.hypot(p.x - me.x, p.y - me.y), nearest = (l: Pt[]) => l.reduce<Pt | null>((a, b) => (!a || dist(b) < dist(a) ? b : a), null);
  if (!goals.length) return null;
  const same = goals.filter((g) => placeOf(g) === here);
  if (same.length) return nearest(same);
  if (here) return nearest(map.doors.filter((d) => inside(here, mid(d)) && !placeOf(d.to)).map(mid)) ?? nearest(map.doors.filter((d) => inside(here, mid(d))).map(mid));
  return nearest(map.doors.filter((d) => !placeOf(mid(d)) && goals.some((g) => placeOf(g) && placeOf(g) === placeOf(d.to))).map(mid));
}
