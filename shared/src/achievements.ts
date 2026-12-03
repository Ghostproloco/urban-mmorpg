// Badges shown on the profile. They are computed from numbers the server already keeps (kills, NPC kills, deaths, play
// time), so nobody can award themselves one.
export interface Badge { id: string; icon: string; name: string; text: string; have: boolean }
export interface BadgeStats { kills: number; deaths: number; npcKills?: number; playSeconds: number }

export function badgesOf(s: BadgeStats): Badge[] {
  const npc = s.npcKills ?? 0, hours = s.playSeconds / 3600;
  const b = (id: string, icon: string, name: string, text: string, have: boolean): Badge => ({ id, icon, name, text, have });
  return [
    b("first", "🥊", "First blood", "1 player defeated", s.kills >= 1),
    b("k25", "🔪", "Street legend", "25 players defeated", s.kills >= 25),
    b("k100", "💀", "Menace", "100 players defeated", s.kills >= 100),
    b("n10", "🧢", "Thug hunter", "10 NPC fighters defeated", npc >= 10),
    b("n100", "🛡️", "Gang breaker", "100 NPC fighters defeated", npc >= 100),
    b("n500", "👑", "Boss of bosses", "500 NPC fighters defeated", npc >= 500),
    b("kd", "🎯", "Sharpshooter", "K/D of 2 or more (10+ kills)", s.kills >= 10 && s.kills / Math.max(1, s.deaths) >= 2),
    b("t1", "⏱️", "Local", "1 hour played", hours >= 1),
    b("t10", "🏙️", "Citizen", "10 hours played", hours >= 10),
    b("t50", "🌆", "City veteran", "50 hours played", hours >= 50),
    b("tough", "🩹", "Never gives up", "50 deaths and still here", s.deaths >= 50),
  ];
}
