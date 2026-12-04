import { WEAPONS, tradableWeapons, TRADE_MAX_MONEY, type ServerMsg } from "@urban/shared";

type TradeMsg = Extract<ServerMsg, { t: "trade" }>;
const money = (n: number) => "$" + n.toLocaleString("es-ES");
const swordName = (id?: string, serial?: number) => id ? (WEAPONS[id]?.name ?? id) + (serial ? ` #${serial}` : "") : "";

/** Sword trading between two players: an offer dialog (what I give, what I ask) and the incoming-offer card.
 *  The server validates everything; this only collects the choice. Player names go in as textContent. */
export class Trade {
  private root = document.createElement("div");
  private open_: { id?: number } | null = null;
  onOpenChange: (open: boolean) => void = () => {};
  send: (m: any) => void = () => {};
  owned = (): string[] => [];

  constructor() {
    this.root.className = "trade-modal"; this.root.hidden = true;
    document.body.append(this.root);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !this.root.hidden) this.close(); });
  }
  isOpen() { return !this.root.hidden; }
  private show(card: HTMLElement) { this.root.replaceChildren(card); this.root.hidden = false; this.onOpenChange(true); }
  close() { if (this.root.hidden) return; this.root.hidden = true; this.root.replaceChildren(); this.open_ = null; this.onOpenChange(false); }
  private card(title: string) { const c = document.createElement("div"); c.className = "trade-card"; const h = document.createElement("h3"); h.textContent = title; c.append(h); return c; }
  private btn(text: string, fn: () => void, cls = "") { const b = document.createElement("button"); b.className = "panel-action " + cls; b.textContent = text; b.addEventListener("click", fn); return b; }
  private p(text: string) { const e = document.createElement("p"); e.textContent = text; return e; }

  /** I want to sell a sword to `to` */
  offer(to: string, name: string) {
    const mine = this.owned().filter((w) => WEAPONS[w]?.tradable);
    const c = this.card(`Intercambiar con ${name}`);
    if (!mine.length) { c.append(this.p("No tienes ninguna espada para intercambiar. Solo se pueden intercambiar espadas (Armory)."), this.btn("Cerrar", () => this.close())); this.show(c); return; }
    const give = document.createElement("select"); for (const w of mine) give.append(new Option(WEAPONS[w].name, w));
    const ask = document.createElement("select"); ask.append(new Option("— solo dinero —", "")); for (const w of tradableWeapons()) if (!mine.includes(w)) ask.append(new Option(WEAPONS[w].name, w));
    const price = document.createElement("input"); price.type = "number"; price.min = "0"; price.max = String(TRADE_MAX_MONEY); price.value = "0"; price.inputMode = "numeric";
    price.addEventListener("keydown", (e) => e.stopPropagation());
    const row = (label: string, el: HTMLElement) => { const l = document.createElement("label"); l.textContent = label; l.append(el); return l; };
    c.append(row("Tu espada", give), row("Pides otra espada", ask), row("Pides dinero ($)", price),
      this.p("Solo espadas. El otro jugador debe estar cerca y aceptar en 30 s."));
    const go = this.btn("Enviar oferta", () => {
      this.send({ t: "trade", op: "offer", to, give: give.value, askWeapon: ask.value || undefined, askMoney: Math.max(0, Math.floor(Number(price.value) || 0)) });
      this.close();
    }, "primary");
    c.append(go, this.btn("Cancelar", () => this.close())); this.show(c);
  }

  onMsg(m: TradeMsg, notify: (text: string) => void) {
    if (m.ev === "incoming") {
      const c = this.card(`${m.fromName} te ofrece una espada`);
      c.append(this.p(`${swordName(m.give, m.serial)}`),
        this.p(`A cambio: ${[m.askWeapon ? swordName(m.askWeapon) : "", m.askMoney ? money(m.askMoney) : ""].filter(Boolean).join(" + ") || "nada (regalo)"}`),
        this.btn("Aceptar", () => { this.send({ t: "trade", op: "accept", id: m.id }); this.close(); }, "primary"),
        this.btn("Rechazar", () => { this.send({ t: "trade", op: "decline", id: m.id }); this.close(); }));
      this.show(c); this.open_ = { id: m.id };
    } else if (m.ev === "sent") notify(`Oferta enviada a ${m.toName}: ${swordName(m.give)}${m.askMoney ? " por " + money(m.askMoney) : ""}.`);
    else if (m.ev === "done") { notify(`Intercambio hecho: ${m.fromName} → ${m.toName}: ${swordName(m.give, m.serial)}.`); if (this.open_?.id === m.id) this.close(); }
    else if (m.ev === "gone") { if (m.reason) notify(m.reason); if (this.open_?.id === m.id) this.close(); }
  }
}
