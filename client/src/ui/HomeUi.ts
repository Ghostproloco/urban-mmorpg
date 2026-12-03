// "My home" phone app: build a house (type + interior style), go home, change house or interior, start decorating.
import { HOME_CHANGE_PRICE, HOUSE_TYPES, INTERIOR_STYLES, type ClientMsg, type HomeInfo } from "@urban/shared";

export interface HomeCtx {
  home: HomeInfo | null; money: number; account: boolean; inside: boolean;
  send: (m: ClientMsg) => void; decorate: () => void; close: () => void;
  friends?: { name: string; online: boolean }[];
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
}

/** Blueprint card: floor texture + a rectangle with the house proportions. */
function houseCard(t: (typeof HOUSE_TYPES)[number], styleId: string, selected: boolean, onPick: () => void, note = "", disabled = false) {
  const s = INTERIOR_STYLES.find((x) => x.id === styleId)!;
  const b = el("button", "house-card" + (selected ? " on" : ""));
  b.disabled = disabled;
  const plan = el("div", "house-plan");
  const room = el("div", "house-room");
  room.style.width = `${t.w * 3}px`; room.style.height = `${t.h * 3}px`;
  room.style.backgroundImage = `url("assets/world/ground/${s.floor}.png")`;
  plan.append(room);
  const door = el("i", "house-door"); room.append(door);
  b.append(plan, el("b", "", t.name), el("small", "", `${t.w - 2} × ${t.h - 3} tiles`), el("small", "muted", t.blurb));
  if (note) b.append(el("span", "house-note", note));
  b.addEventListener("click", onPick);
  return b;
}

function styleChips(current: string, onPick: (id: string) => void) {
  const row = el("div", "style-chips");
  for (const s of INTERIOR_STYLES) {
    const c = el("button", "style-chip" + (s.id === current ? " on" : ""));
    c.style.backgroundImage = `url("assets/world/ground/${s.floor}.png")`;
    c.title = s.name; c.setAttribute("aria-label", s.name);
    c.append(el("span", "", s.name));
    c.addEventListener("click", () => onPick(s.id));
    row.append(c);
  }
  return row;
}

let pickType = "studio", pickStyle = "warm", changeOpen = false;

function visitList(ctx: HomeCtx) {
  const box = el("div", "house-visit");
  box.append(el("h4", "house-h", "Visit a friend's home"));
  const fr = ctx.friends ?? [];
  if (!fr.length) { box.append(el("p", "muted", "Add friends (Friends app) to visit their homes.")); return box; }
  for (const f of fr) {
    const b = el("button", "house-friend");
    b.append(el("i", f.online ? "on" : ""), el("span", "", f.name), el("b", "", "Visit ›"));
    b.addEventListener("click", () => { ctx.send({ t: "home", op: "visit", name: f.name }); ctx.close(); });
    box.append(b);
  }
  return box;
}

export function renderHome(body: HTMLElement, ctx: HomeCtx) {
  body.replaceChildren();
  if (!ctx.account) {
    body.append(el("p", "muted", "Register an account to get your own home. Guests can't own one."));
    return;
  }
  const rerender = () => renderHome(body, ctx);
  if (!ctx.home) {
    body.append(el("p", "house-intro", "Build your home. It's a private place away from the city, and it starts completely empty — you choose the house, the interior style and every piece of furniture."));
    body.append(el("h4", "house-h", "1 · Choose a house"));
    const grid = el("div", "house-grid");
    for (const t of HOUSE_TYPES) grid.append(houseCard(t, pickStyle, t.id === pickType, () => { pickType = t.id; rerender(); }));
    body.append(grid, el("h4", "house-h", "2 · Choose the interior"), styleChips(pickStyle, (id) => { pickStyle = id; rerender(); }));
    const go = el("button", "ui-btn yellow house-go", "Build my home · free"); go.addEventListener("click", () => { ctx.send({ t: "home", op: "create", type: pickType, style: pickStyle }); ctx.close(); });
    body.append(go, visitList(ctx));
    return;
  }
  const h = ctx.home, cur = HOUSE_TYPES.find((t) => t.id === h.type)!;
  body.append(el("p", "house-intro", `Your home: ${cur.name} · ${INTERIOR_STYLES.find((s) => s.id === h.style)?.name ?? ""}`));
  const row = el("div", "house-actions");
  const enter = el("button", "ui-btn yellow", ctx.inside ? "You are home" : "Go home"); enter.disabled = ctx.inside;
  enter.addEventListener("click", () => { ctx.send({ t: "home", op: "enter" }); ctx.close(); });
  const deco = el("button", "ui-btn", ctx.inside ? "Decorate" : "Go home & decorate");
  deco.addEventListener("click", () => { if (!ctx.inside) ctx.send({ t: "home", op: "enter" }); ctx.close(); ctx.decorate(); });
  row.append(enter, deco); body.append(row);
  body.append(el("h4", "house-h", "Interior style · free"), styleChips(h.style, (id) => ctx.send({ t: "home", op: "style", style: id })));
  const toggle = el("button", "ui-btn", changeOpen ? "Hide houses" : `Change house · $${HOME_CHANGE_PRICE}`);
  toggle.addEventListener("click", () => { changeOpen = !changeOpen; rerender(); });
  body.append(el("h4", "house-h", "Move to a different house"), toggle);
  if (changeOpen) {
    body.append(el("p", "muted", `Furniture that still fits in the new house is kept. Costs $${HOME_CHANGE_PRICE}.`));
    const grid = el("div", "house-grid");
    for (const t of HOUSE_TYPES) grid.append(houseCard(t, h.style, t.id === h.type, () => {
      if (ctx.money < HOME_CHANGE_PRICE) return;
      ctx.send({ t: "home", op: "change", type: t.id }); changeOpen = false; ctx.close();
    }, t.id === h.type ? "Current" : ctx.money < HOME_CHANGE_PRICE ? "Not enough money" : `$${HOME_CHANGE_PRICE}`, t.id === h.type || ctx.money < HOME_CHANGE_PRICE));
    body.append(grid);
  }
  body.append(el("p", "muted", "Furniture has a price; removing a piece gives back half."), visitList(ctx));
}
