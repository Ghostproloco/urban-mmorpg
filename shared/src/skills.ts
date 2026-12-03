// Level and skills. Everything lives in the player's inventory numbers (inv.xp, inv.sk_<id>), so it is saved with the
// account and reaches the client with every wallet message. The server alone grants XP and spends skill points.

export interface SkillDef { id: string; name: string; desc: (lvl: number) => string; per: string }

export const LEVEL_MAX = 30;
export const SKILL_MAX = 10;
/** total XP needed to reach a level (level 1 = 0) */
export const xpForLevel = (lvl: number) => Math.round(60 * (lvl - 1) ** 2);
export const levelOf = (xp: number) => {
  let l = 1;
  while (l < LEVEL_MAX && xp >= xpForLevel(l + 1)) l++;
  return l;
};

type Inv = Record<string, number>;
export const SKILLS: SkillDef[] = [
  { id: "aim", name: "Puntería", per: "+3% daño de armas de fuego, -5% tiempo plantado",
    desc: (l) => `Las armas de fuego hacen ${l * 3}% más daño y te quedas plantado ${l * 5}% menos tras cada disparo.` },
  { id: "tough", name: "Dureza", per: "-2,5% daño recibido",
    desc: (l) => `Recibes ${Math.round(l * 2.5)}% menos daño de jugadores, bandas y policía.` },
  { id: "run", name: "Velocidad", per: "+2% velocidad a pie",
    desc: (l) => `Caminas y corres ${l * 2}% más rápido.` },
];

export const xpOf = (inv: Inv) => Math.max(0, Math.floor(inv.xp ?? 0));
export const levelOfInv = (inv: Inv) => levelOf(xpOf(inv));
export const skillLevel = (inv: Inv, id: string) => Math.min(SKILL_MAX, Math.max(0, Math.floor(inv[`sk_${id}`] ?? 0)));
export const skillPointsSpent = (inv: Inv) => SKILLS.reduce((n, s) => n + skillLevel(inv, s.id), 0);
/** one point per level gained (level 1 has none) */
export const skillPoints = (inv: Inv) => Math.max(0, levelOfInv(inv) - 1 - skillPointsSpent(inv));

// effects (the server applies them to damage and plant time; client and server both apply the speed)
export const aimDamage = (inv: Inv) => 1 + 0.03 * skillLevel(inv, "aim");
export const aimRoot = (inv: Inv) => 1 - 0.05 * skillLevel(inv, "aim");
export const toughTaken = (inv: Inv) => 1 - 0.025 * skillLevel(inv, "tough");
export const runSpeed = (inv: Inv) => 1 + 0.02 * skillLevel(inv, "run");
