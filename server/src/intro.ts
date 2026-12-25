// First mission (shared/src/intro.ts): the server alone decides when a step is done and pays for it.
import { INTRO, INTRO_DONE, INTRO_PAY, NICO, NICO_RANGE, START_WEAPONS, introIndex, introStart, introStep, type IntroId } from "@urban/shared";
import type { Game, Player } from "./game";

export class IntroMission {
  constructor(private g: Game) {}
  join(p: Player) { p.inv.intro = introStart({ inv: p.inv, weapons: p.weapons, kills: p.kills, npcKills: p.npcKills, playSeconds: p.playSeconds }); }

  /** something the game has already validated: a delivery, a purchase, a beaten fighter, a gate that fell */
  event(p: Player, id: IntroId) { if (introStep(p.inv)?.id === id) this.next(p); }

  handle(p: Player, op: unknown) {
    const step = introStep(p.inv); if (!step) return;
    if (op === "quit") { p.inv.intro = INTRO_DONE; this.tell(p); return; }
    if (op === "later") { if (step.id === "gang") this.next(p); return; }
    if (op !== "talk" || p.deadUntil || Math.hypot(p.x - NICO.x, p.y - NICO.y) > NICO_RANGE) return;
    if (step.id === "meet") this.next(p);
    else if (step.id === "end") {
      p.inv.intro = INTRO_DONE; p.inv.intro_won = 1; p.inv.tutorial_done = 1;
      this.g.addXp(p, 60); this.tell(p, this.pay(p, INTRO_PAY.end), true);
    }
  }

  /** once a second: joining a gang happens in several places, so it is simply noticed here */
  tick() { for (const p of this.g.players.values()) if (p.gangId && introStep(p.inv)?.id === "gang") this.next(p); }

  private next(p: Player) {
    const done = introStep(p.inv)!; let i = introIndex(done.id) + 1;
    if (INTRO[i - 1]?.id === "weapon" && p.weapons.some((w) => !START_WEAPONS.includes(w))) i++;      // already bought one
    if (INTRO[i - 1]?.id === "gang" && p.gangId) i++;
    p.inv.intro = i; this.g.addXp(p, 20);
    this.tell(p, done.id === "base" ? this.pay(p, INTRO_PAY.base) : 0);
  }
  /** guests keep no progress, so only accounts are paid */
  private pay(p: Player, amount: number) { if (!p.userId) return 0; p.money += amount; return amount; }
  private tell(p: Player, earned = 0, won = false) {
    this.g.wallet(p, earned || undefined); this.g.save(p);
    p.conn.send({ t: "intro", step: p.inv.intro, earned, won });
  }
}
