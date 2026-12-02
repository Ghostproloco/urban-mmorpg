export interface WeaponDef {
  id: string; name: string; kind: "melee" | "gun"; damage: number;
  range: number; cooldown: number; price: number; magazine: number; reload: number;
}

export const WEAPONS: Record<string, WeaponDef> = {
  fists: { id: "fists", name: "Fists", kind: "melee", damage: 12, range: 44, cooldown: 450, price: 0, magazine: 0, reload: 0 },
  knife: { id: "knife", name: "Street knife", kind: "melee", damage: 19, range: 55, cooldown: 520, price: 0, magazine: 0, reload: 0 },
  sword: { id: "sword", name: "Street sword", kind: "melee", damage: 31, range: 85, cooldown: 840, price: 420, magazine: 0, reload: 0 },
  bat: { id: "bat", name: "Baseball bat", kind: "melee", damage: 25, range: 68, cooldown: 780, price: 120, magazine: 0, reload: 0 },
  pistol: { id: "pistol", name: "Compact pistol", kind: "gun", damage: 14, range: 440, cooldown: 360, price: 180, magazine: 12, reload: 1400 },
  revolver: { id: "revolver", name: "Revolver", kind: "gun", damage: 28, range: 490, cooldown: 820, price: 650, magazine: 6, reload: 1900 },
  smg: { id: "smg", name: "Street SMG", kind: "gun", damage: 9, range: 380, cooldown: 145, price: 1100, magazine: 24, reload: 2100 },
};
export const START_WEAPONS = ["fists", "knife"];
