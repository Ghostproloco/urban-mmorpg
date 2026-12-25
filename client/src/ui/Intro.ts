import { INTRO, INTRO_AFTER, INTRO_BYE, NICO, introStep } from "@urban/shared";

const FOLD = "urban.intro.folded";
const el = (tag: string, cls: string, text = "") => { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; };

/** First mission on screen: a small card with the current step and Nico's speech panel. The steps themselves live on the server. */
export class IntroUi {
  private card = el("div", "mission");
  private talk = el("div", "nico");
  private inv: Record<string, number> = {};
  private folded = false;
  private leaving = false;
  account = () => false;
  onLater = () => {}; onQuit = () => {}; onGang = () => {};

  constructor() {
    try { this.folded = localStorage.getItem(FOLD) === "1"; } catch { /* ignore */ }
    this.card.hidden = this.talk.hidden = true;
    document.getElementById("hud")!.append(this.card, this.talk);
  }

  get step() { return introStep(this.inv); }
  get talking() { return !this.talk.hidden; }

  /** the inventory arrived: draw the card for the step it says */
  sync(inv: Record<string, number>) { const was = this.inv.intro; this.inv = inv; if (was !== inv.intro) { this.leaving = false; this.render(); } }

  /** the server moved the mission on: Nico says what comes next */
  changed(earned: number, won: boolean) {
    const s = this.step;
    if (won) this.say(INTRO_BYE, earned);
    else if (s?.say) this.say(s.say, earned);
    this.render();
  }
  chat() { this.say(INTRO_AFTER, 0); }
  close() { this.talk.hidden = true; document.body.classList.remove("nico-on"); }

  private timer = 0;
  private say(text: string, earned: number) {
    clearTimeout(this.timer); if (this.step?.id !== "gang") this.timer = window.setTimeout(() => this.close(), 14_000);      // never left in the way
    this.talk.replaceChildren(); this.talk.hidden = false; document.body.classList.add("nico-on");
    const face = el("div", "nico-face"), im = el("i", ""); im.style.backgroundImage = `url(assets/characters/head_${NICO.head}.png)`; face.append(im);
    const box = el("div", "nico-box"); box.append(el("b", "", NICO.name), el("p", "", text));
    if (earned) box.append(el("small", "", `+$${earned}`));
    else if (this.step && !this.account()) box.append(el("small", "", "Crea una cuenta para guardar tu progreso y cobrar la misión."));
    const row = el("div", "nico-row");
    const ok = el("button", "nico-ok", "Vale"); ok.onclick = () => this.close();
    if (this.step?.id === "gang") {
      const go = el("button", "nico-ok", "Ver bandas"); go.onclick = () => { this.close(); this.onGang(); };
      const later = el("button", "nico-alt", "Más tarde"); later.onclick = () => { this.close(); this.onLater(); };
      row.append(later, go);
    } else row.append(ok);
    box.append(row); this.talk.append(face, box);
  }

  private render() {
    const s = this.step; this.card.replaceChildren(); this.card.hidden = !s; if (!s) return;
    const n = INTRO.indexOf(s) + 1, head = el("button", "mission-head");
    head.append(el("small", "", `Misión ${n}/${INTRO.length}`), el("b", "", s.title));
    head.setAttribute("aria-expanded", String(!this.folded));
    head.onclick = () => { this.folded = !this.folded; try { localStorage.setItem(FOLD, this.folded ? "1" : "0"); } catch { /* ignore */ } this.render(); };
    this.card.append(head);
    if (this.folded) return;
    this.card.append(el("p", "", s.hint));
    const row = el("div", "mission-row");
    if (s.id === "gang") {
      const go = el("button", "", "Ver bandas"), later = el("button", "", "Más tarde");
      go.onclick = () => this.onGang(); later.onclick = () => this.onLater(); row.append(go, later);
    } else if (!this.leaving) { const q = el("button", "quiet", "Saltar misión"); q.onclick = () => { this.leaving = true; this.render(); }; row.append(q); }
    else {
      const no = el("button", "", "Seguir"), yes = el("button", "quiet", "Sí, saltarla");
      no.onclick = () => { this.leaving = false; this.render(); }; yes.onclick = () => this.onQuit(); row.append(no, yes);
    }
    this.card.append(row);
  }
}
