// "My home" phone app: pick an exterior model and an interior model (the floor is always wood), go home, leave, decorate,
// change the exterior or interior, and visit friends.
import { HOME_CHANGE_PRICE, HOUSE_TYPES, INTERIOR_STYLES, type Building, type ClientMsg, type HomeInfo } from "@urban/shared";

export interface HomeCtx {
  home: HomeInfo | null; money: number; account: boolean; inside: boolean; outside: boolean;
  send: (m: ClientMsg) => void; decorate: () => void; close: () => void;
  friends?: { name: string; online: boolean }[];
  /** the exterior building of a model and the image url of a building piece, for the preview cards */
  exterior: (typeId: string) => Building | null;
  piece: (name: string) => { url: string; w: number; h: number };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
}

const S = 0.34;     // preview scale of exterior pieces

/** A little picture of the real exterior: roof, wall, door and windows drawn with the same pieces as the game. */
function exteriorPicture(ctx: HomeCtx, typeId: string) {
  const box = el("div", "ext-pic");
  const b = ctx.exterior(typeId); if (!b) return box;
  const T = 48, W = b.w * T * S, H = b.h * T * S, roofH = (b.h - b.facade) * T * S;
  const bld = el("div", "ext-b"); bld.style.width = `${W}px`; bld.style.height = `${H}px`;
  const roof = el("div", "ext-roof"); roof.style.height = `${roofH}px`;
  roof.style.backgroundImage = `url("${ctx.piece(b.roof).url}")`; roof.style.backgroundSize = `${T * S}px`;
  const wall = el("div", "ext-wall"); wall.style.height = `${H - roofH}px`; wall.style.top = `${roofH}px`;
  wall.style.backgroundImage = `url("${ctx.piece(b.wall).url}")`; wall.style.backgroundSize = `${T * S}px`;
  bld.append(roof, wall);
  const add = (name: string, x: number, y: number, fromBottom = false) => {
    const p = ctx.piece(name), i = el("img", "ext-piece"); i.src = p.url; i.alt = ""; i.style.left = `${x * S}px`; i.style.width = `${p.w * S}px`;
    if (fromBottom) i.style.bottom = "0"; else i.style.top = `${y * S}px`;
    bld.append(i);
  };
  for (const w of b.windows) add(w.piece, w.x, w.y);
  if (b.door) add(b.door.piece, b.door.x, 0, true);
  box.append(bld);
  return box;
}

function exteriorCard(ctx: HomeCtx, t: (typeof HOUSE_TYPES)[number], selected: boolean, onPick: () => void, note = "", disabled = false) {
  const b = el("button", "house-card" + (selected ? " on" : ""));
  b.disabled = disabled;
  b.append(exteriorPicture(ctx, t.id), el("b", "", t.name), el("small", "muted", t.blurb));
  if (note) b.append(el("span", "house-note", note));
  b.addEventListener("click", onPick);
  return b;
}

/** Interior model: the wall pattern above the wooden floor. */
function interiorChips(current: string, onPick: (id: string) => void) {
  const row = el("div", "style-chips");
  for (const s of INTERIOR_STYLES) {
    const c = el("button", "style-chip" + (s.id === current ? " on" : ""));
    const pic = el("div", "int-pic");
    const wall = el("i", "int-wall"); wall.style.backgroundImage = `url("assets/world/ground/wall_in_${s.wall}_t.png")`;
    const floor = el("i", "int-floor"); floor.style.backgroundImage = `url("assets/world/ground/${s.floor}.png")`;
    pic.append(wall, floor);
    c.title = s.name; c.setAttribute("aria-label", s.name);
    c.append(pic, el("span", "", s.name));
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
  const rerender = () => renderHome(body, ctx);
  const leave = () => {
    if (!ctx.inside && !ctx.outside) return null;
    const b = el("button", "ui-btn red house-leave", "↩ Leave home · back to the city");
    b.addEventListener("click", () => { ctx.send({ t: "home", op: "leave" }); ctx.close(); });
    return b;
  };
  if (!ctx.account) {
    body.append(el("p", "muted", "Register an account to get your own home. Guests can't own one."));
    const l = leave(); if (l) body.append(l);
    return;
  }
  if (!ctx.home) {
    body.append(el("p", "house-intro", "Build your home: a house with a front yard. Pick the look of the outside and the walls inside. The floor is always wood and the house starts empty — you buy every piece of furniture."));
    body.append(el("h4", "house-h", "1 · Choose the house"));
    const grid = el("div", "house-grid");
    for (const t of HOUSE_TYPES) grid.append(exteriorCard(ctx, t, t.id === pickType, () => { pickType = t.id; rerender(); }));
    body.append(grid, el("h4", "house-h", "2 · Choose the interior walls"), interiorChips(pickStyle, (id) => { pickStyle = id; rerender(); }));
    const go = el("button", "ui-btn yellow house-go", "Build my home · free"); go.addEventListener("click", () => { ctx.send({ t: "home", op: "create", type: pickType, style: pickStyle }); ctx.close(); });
    body.append(go, visitList(ctx));
    const l = leave(); if (l) body.append(l);
    return;
  }
  const h = ctx.home, cur = HOUSE_TYPES.find((t) => t.id === h.type)!;
  body.append(el("p", "house-intro", `Your home: ${cur.name} · ${INTERIOR_STYLES.find((s) => s.id === h.style)?.name ?? ""} walls`));
  body.append(exteriorPicture(ctx, h.type));
  const row = el("div", "house-actions");
  const enter = el("button", "ui-btn yellow", ctx.inside ? "You are home" : "Go home"); enter.disabled = ctx.inside;
  enter.addEventListener("click", () => { ctx.send({ t: "home", op: "enter" }); ctx.close(); });
  const deco = el("button", "ui-btn", ctx.inside ? "Decorate" : "Go home & decorate");
  deco.addEventListener("click", () => { if (!ctx.inside) ctx.send({ t: "home", op: "enter" }); ctx.close(); ctx.decorate(); });
  row.append(enter, deco); body.append(row);
  const l = leave(); if (l) body.append(l);
  body.append(el("h4", "house-h", "Interior walls · free"), interiorChips(h.style, (id) => ctx.send({ t: "home", op: "style", style: id })));
  const toggle = el("button", "ui-btn", changeOpen ? "Hide houses" : `Change house · $${HOME_CHANGE_PRICE}`);
  toggle.addEventListener("click", () => { changeOpen = !changeOpen; rerender(); });
  body.append(el("h4", "house-h", "Move to a different house"), toggle);
  if (changeOpen) {
    body.append(el("p", "muted", `Furniture that still fits in the new house is kept. Costs $${HOME_CHANGE_PRICE}.`));
    const grid = el("div", "house-grid");
    for (const t of HOUSE_TYPES) grid.append(exteriorCard(ctx, t, t.id === h.type, () => {
      if (ctx.money < HOME_CHANGE_PRICE) return;
      ctx.send({ t: "home", op: "change", type: t.id }); changeOpen = false; ctx.close();
    }, t.id === h.type ? "Current" : ctx.money < HOME_CHANGE_PRICE ? "Not enough money" : `$${HOME_CHANGE_PRICE}`, t.id === h.type || ctx.money < HOME_CHANGE_PRICE));
    body.append(grid);
  }
  body.append(el("p", "muted", "Furniture has a price; removing a piece gives back half."), visitList(ctx));
}
