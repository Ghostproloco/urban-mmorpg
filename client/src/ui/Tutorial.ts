/** First-steps checklist: a small card under the CIUDAD button. Each step is ticked by something the player does in the world;
 *  the reward itself is paid by the server (`{t:"tutorial"}`), so the card only asks for it. State lives in localStorage. */
const KEY = "urban.tutorial.v1";
export const TUTORIAL_STEPS: { id: string; text: string }[] = [
  { id: "move", text: "Muévete por la ciudad" },
  { id: "phone", text: "Abre el móvil (botón CIUDAD)" },
  { id: "gunshop", text: "Entra en la Gun Shop (usa el GPS)" },
  { id: "buy", text: "Compra tu primera arma" },
  { id: "attack", text: "Equípala y ataca" },
  { id: "armory", text: "Visita la Armory y mira las espadas" },
  { id: "card", text: "Toca a otro jugador y abre su ficha" },
];
type Saved = { done: string[]; hidden: boolean; claimed: boolean };

export class Tutorial {
  private root = document.createElement("div");
  private st: Saved = { done: [], hidden: false, claimed: false };
  onClaim: () => void = () => {};
  /** registered account? guests cannot be paid */
  account = () => false;

  constructor() {
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (s && Array.isArray(s.done)) this.st = { done: s.done.filter((x: unknown) => typeof x === "string"), hidden: !!s.hidden, claimed: !!s.claimed }; } catch { /* ignore */ }
    if (!localStorage.getItem(KEY) && window.innerHeight < 520) this.st.hidden = true;   // short landscape phones: start folded
    this.root.className = "tutorial";
    document.getElementById("hud")!.append(this.root);
    this.render();
  }

  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.st)); } catch { /* ignore */ } }
  has(id: string) { return this.st.done.includes(id); }
  /** the player did something: tick the step (cheap to call every frame) */
  done(id: string) {
    if (this.st.claimed || this.st.done.includes(id)) return;
    this.st.done.push(id); this.save(); this.render();
  }
  /** the server paid (or said it was already paid) */
  claimed() { this.st.claimed = true; this.save(); this.render(); }

  private render() {
    this.root.replaceChildren();
    this.root.hidden = this.st.claimed;
    if (this.st.claimed) return;
    const left = TUTORIAL_STEPS.filter((s) => !this.has(s.id)).length;
    const head = document.createElement("button"); head.className = "tutorial-head";
    head.textContent = this.st.hidden ? `Tutorial ${TUTORIAL_STEPS.length - left}/${TUTORIAL_STEPS.length}` : "Primeros pasos ▾";
    head.addEventListener("click", () => { this.st.hidden = !this.st.hidden; this.save(); this.render(); });
    this.root.append(head);
    if (this.st.hidden) return;
    const list = document.createElement("ul");
    for (const s of TUTORIAL_STEPS) {
      const li = document.createElement("li"); li.className = this.has(s.id) ? "ok" : "";
      li.textContent = (this.has(s.id) ? "✔ " : "• ") + s.text; list.append(li);
    }
    this.root.append(list);
    if (!left) {
      const b = document.createElement("button"); b.className = "tutorial-claim";
      b.textContent = this.account() ? "Cobrar $150" : "Regístrate para cobrar $150";
      b.addEventListener("click", () => { if (this.account()) this.onClaim(); else this.hint(); });
      this.root.append(b);
    }
  }
  private hint() { this.root.querySelector(".tutorial-claim")!.textContent = "Crea una cuenta en CIUDAD → Cuenta"; }
}
