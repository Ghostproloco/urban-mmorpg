// Medals for the fun side of the city (fishing, treasures, parties, races...). Each one is worked out from counters
// the server keeps in the inventory, so nobody can give themselves one. An earned medal can be worn as a title
// under your name (inv.title_sel = index + 1).
import { FISH, fishDexKey } from "./fishing";
import { treasuresFound } from "./treasure";
import { PETS } from "./pets";

export interface MedalDef { id: string; name: string; title: string; text: string; icon: string; goal: number; progress: (inv: Record<string, number>) => number }
const fishTotal = (inv: Record<string, number>) => FISH.reduce((s, f) => s + (inv[fishDexKey(f.id)] ?? 0), 0);
const species = (inv: Record<string, number>) => FISH.filter((f) => inv[fishDexKey(f.id)]).length;
const n = (k: string) => (inv: Record<string, number>) => inv[k] ?? 0;

export const MEDALS: MedalDef[] = [
  { id: "angler", name: "Pescador", title: "Pescador", text: "Pesca 25 piezas", icon: "star", goal: 25, progress: fishTotal },
  { id: "fishdex", name: "Maestro pescador", title: "Maestro pescador", text: `Pesca las ${FISH.length} especies`, icon: "trophy", goal: FISH.length, progress: species },
  { id: "champion", name: "Campeón de pesca", title: "Campeón de pesca", text: "Gana un torneo de pesca", icon: "trophy", goal: 1, progress: n("tourney_wins") },
  { id: "hunter", name: "Buscatesoros", title: "Buscatesoros", text: "Encuentra 5 tesoros escondidos", icon: "diamond", goal: 5, progress: treasuresFound },
  { id: "explorer", name: "Explorador", title: "Explorador", text: "Encuentra los 20 tesoros", icon: "diamond", goal: 20, progress: treasuresFound },
  { id: "lifeguard", name: "Socorrista", title: "Socorrista", text: "Rescata a 10 bañistas", icon: "plus", goal: 10, progress: n("rescues_total") },
  { id: "dancer", name: "Bailarín", title: "Bailarín", text: "Gana 10 propinas bailando en conciertos", icon: "star", goal: 10, progress: n("concert_tips") },
  { id: "dj", name: "DJ", title: "DJ", text: "Suelta el ritmo 5 veces en una cabina", icon: "sound", goal: 5, progress: n("dj_drops") },
  { id: "racer", name: "Corredor", title: "Corredor", text: "Gana una carrera sobre ruedas", icon: "skateboard", goal: 1, progress: n("wheel_wins") },
  { id: "speed", name: "Rey del asfalto", title: "Rey del asfalto", text: "Gana 10 carreras sobre ruedas", icon: "skateboard", goal: 10, progress: n("wheel_wins") },
  { id: "skater", name: "Skater", title: "Skater", text: "Haz un combo de 300 puntos en el Skatepark", icon: "skateboard", goal: 300, progress: n("skate_best") },
  { id: "host", name: "Anfitrión", title: "Anfitrión", text: "Ten 3 invitados a la vez en una fiesta en tu casa", icon: "house", goal: 3, progress: n("party_guests_best") },
  { id: "petlover", name: "Amigo de los animales", title: "Amigo de los animales", text: "Ten una mascota", icon: "friends", goal: 1, progress: (inv) => PETS.filter((p) => inv[`pet_${p.id}`]).length },
  // new medals go at the END: the worn title is saved as a position in this list
  { id: "neighbour", name: "Del barrio", title: "Del barrio", text: "Termina la misión de Nico", icon: "city", goal: 1, progress: n("intro_won") },
];
export const MEDAL_BY_ID: Record<string, MedalDef> = Object.fromEntries(MEDALS.map((m) => [m.id, m]));
export const medalEarned = (m: MedalDef, inv: Record<string, number>) => m.progress(inv) >= m.goal;
export const earnedMedals = (inv: Record<string, number>) => MEDALS.filter((m) => medalEarned(m, inv)).map((m) => m.id);
/** the title the player wears (only if they still have the medal) */
export function wornTitle(inv: Record<string, number>): string | undefined {
  const m = MEDALS[(inv.title_sel ?? 0) - 1];
  return m && medalEarned(m, inv) ? m.title : undefined;
}
