/** Daily objectives. Progress is changed only after validated game actions. */
export const CONTRACTS = [
  { id: "cleanup", title: "Clean streets", description: "Collect 5 trash bags", target: 5, reward: 100 },
  { id: "courier", title: "City courier", description: "Complete 2 pizza deliveries", target: 2, reward: 150 },
  { id: "territory", title: "Gang territory", description: "Capture the Industrial Base or a district with your gang", target: 1, reward: 200 },
  { id: "fighter", title: "Street fighter", description: "Defeat 5 street fighters (NPC)", target: 5, reward: 250 },
  { id: "raid", title: "Raid breaker", description: "Defeat 3 raiders during a gang raid", target: 3, reward: 400 },
  { id: "mugger", title: "Street hustle", description: "Mug 3 citizens at gunpoint (the police will notice)", target: 3, reward: 220 },
  { id: "heist", title: "Big score", description: "Pull off the City Bank heist", target: 1, reward: 600 },
  { id: "driver", title: "Wheelman", description: "Drive around the city (about 12,000 px)", target: 8, reward: 180 },
] as const;
export type ContractId = typeof CONTRACTS[number]["id"];
export function contractDay(now = Date.now()) { return Math.floor(now / 86_400_000); }
export function contractStatus(inv: Record<string, number>, id: ContractId, now = Date.now()) {
  const def = CONTRACTS.find(c => c.id === id)!;
  const current = inv.contract_day === contractDay(now);
  return { progress: current ? Math.min(def.target, inv[`contract_${id}`] ?? 0) : 0,
    claimed: current && inv[`contract_claim_${id}`] === 1 };
}
export function prepareContracts(inv: Record<string, number>, now = Date.now()) {
  const day = contractDay(now);
  if (inv.contract_day === day) return;
  inv.contract_day = day;
  for (const c of CONTRACTS) { inv[`contract_${c.id}`] = 0; inv[`contract_claim_${c.id}`] = 0; }
}
export function advanceContract(inv: Record<string, number>, id: ContractId, now = Date.now()) {
  prepareContracts(inv, now);
  const def = CONTRACTS.find(c => c.id === id)!;
  inv[`contract_${id}`] = Math.min(def.target, (inv[`contract_${id}`] ?? 0) + 1);
}
export function claimContract(inv: Record<string, number>, id: string, now = Date.now()): number {
  const def = CONTRACTS.find(c => c.id === id);
  if (!def) return 0;
  prepareContracts(inv, now);
  const status = contractStatus(inv, def.id, now);
  if (status.claimed || status.progress < def.target) return 0;
  inv[`contract_claim_${id}`] = 1;
  return def.reward;
}
