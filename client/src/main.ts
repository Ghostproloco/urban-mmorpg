import Phaser from "phaser";
import { gameViewport, trackViewport } from "./viewport";
import "./style.css";
import "./urban.css";

// iOS Safari ignores user-scalable=no: block pinch (gesture events) and double-tap zoom by hand.
for (const ev of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
let lastTouchEnd = 0;
document.addEventListener("touchend", (e) => {
  const now = Date.now(), t = e.target as HTMLElement | null;
  if (now - lastTouchEnd < 350 && !t?.closest("input, textarea, button, [role=button]")) e.preventDefault();   // buttons keep rapid taps (attack, etc.)
  lastTouchEnd = now;
}, { passive: false });
document.addEventListener("dblclick", (e) => e.preventDefault());
import { NAME_RE } from "@urban/shared";
import { BootScene } from "./scenes/BootScene";
import { WorldScene } from "./scenes/WorldScene";
import { prepareFirebase, googleLogin, emailLogin, firebaseIdToken, hasFirebaseUser, resetFirebasePassword, friendlyAuthError, logoutFirebase } from "./net/firebaseAuth";
import { serverBase } from "./net/Net";
import { session } from "./session";
import { isTouchDevice, tagDevice } from "./device";
import { initI18n } from "./i18n";
import { applyTouchPrefs, loadSettings } from "./ui/Menu";

initI18n();                    // Spanish / English / Portuguese / French (Menu > Settings)
applyTouchPrefs(loadSettings());
const { http, ws } = serverBase();
session.httpUrl = http;
session.wsUrl = ws;

// ---- landscape only: on phones/tablets, block portrait with a "rotate" screen ----
const isTouch = isTouchDevice();
tagDevice();
trackViewport();
let game: Phaser.Game | null = null;
function checkOrientation() {
  const portrait = isTouch && innerHeight > innerWidth;
  document.body.classList.toggle("portrait", portrait);
  if (game) { if (portrait) game.loop.sleep(); else game.loop.wake(); }
}
checkOrientation();
window.addEventListener("resize", checkOrientation);
window.addEventListener("orientationchange", () => setTimeout(checkOrientation, 200));
/** Android/Chrome: go fullscreen and lock landscape (iOS Safari does not allow it). */
async function lockLandscape() {
  if (!isTouch) return;
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.("landscape");
  } catch { /* not supported: the rotate screen covers it */ }
}

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const login = $("#login");
const msg = $<HTMLDivElement>("#l-msg");
$("#l-ver").textContent = `build ${__BUILD__}`;

function startGame() {
  if (!login.isConnected) return;
  login.remove();
  void lockLandscape();
  // Render at the device pixel ratio so text and sprites stay sharp on phones,
  // then scale the canvas back down with CSS (Phaser's `zoom`).
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    backgroundColor: "#0b0d12",
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.NONE, width: Math.round(gameViewport().width * dpr), height: Math.round(gameViewport().height * dpr), zoom: 1 / dpr },
    scene: [BootScene, WorldScene],
    input: { activePointers: 3 },
  });
  const g = game;
  const fit = () => { g.scale.resize(Math.round(gameViewport().width * dpr), Math.round(gameViewport().height * dpr)); g.scale.setZoom(1 / dpr); };
  window.addEventListener("resize", fit);
  window.visualViewport?.addEventListener("resize", () => { if (!document.body.classList.contains("typing")) fit(); });
  window.addEventListener("orientationchange", () => setTimeout(fit, 200));
}

let firebaseEnabled = false;
let authReady = false;
let authBusy = false;
function authStatus(text: string) { if (login.isConnected) msg.textContent = text; }
function saveLogin(data: { token: string; name: string }) {
  if (!login.isConnected) return;
  session.token = data.token; session.name = data.name;
  try { if (!firebaseEnabled) { localStorage.setItem("urban.token", data.token); localStorage.setItem("urban.name", data.name); } else { localStorage.removeItem("urban.token"); localStorage.removeItem("urban.name"); } } catch { /* ignore */ }
  startGame();
}
async function exchangeIdentity() {
  const idToken = await firebaseIdToken();
  const r = await fetch(`${http}/api/auth/firebase`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, name: $<HTMLInputElement>("#l-name").value.trim(), look: session.look,
      linkLegacy: $<HTMLInputElement>("#l-link").checked, legacyPassword: $<HTMLInputElement>("#l-legacy-pass").value }) });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? "No se ha podido entrar.");
  saveLogin(data);
}
async function auth(kind: "login" | "register") {
  if (!authReady || authBusy) return;
  if (firebaseEnabled) {
    authBusy = true; authStatus("Conectando…");
    try {
      if (!hasFirebaseUser() && $<HTMLInputElement>("#l-pass").value.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
      if (!hasFirebaseUser()) await emailLogin($<HTMLInputElement>("#l-email").value.trim(), $<HTMLInputElement>("#l-pass").value, kind === "register");
      await exchangeIdentity();
    } catch (e) { authStatus(friendlyAuthError(e)); } finally { authBusy = false; }
    return;
  }
  const name = $<HTMLInputElement>("#l-name").value.trim();
  const password = $<HTMLInputElement>("#l-pass").value;
  if (!NAME_RE.test(name)) { msg.textContent = "Username: 3-16 letters, numbers or _"; return; }
  if (password.length < 8) { msg.textContent = "Password must be at least 8 characters"; return; }
  msg.textContent = "…";
  try {
    const r = await fetch(`${http}/api/${kind}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, password, look: session.look }),
    });
    const data = await r.json();
    if (!r.ok) { msg.textContent = data.error ?? "Error"; return; }
    session.token = data.token; session.name = data.name;
    try { localStorage.setItem("urban.token", data.token); localStorage.setItem("urban.name", data.name); } catch { /* ignore */ }
    startGame();
  } catch {
    msg.textContent = "Server unreachable. Try guest mode to play offline.";
  }
}

$("#l-login").addEventListener("click", () => auth("login"));
$("#l-register").addEventListener("click", () => auth("register"));
$("#a-guest").addEventListener("click", () => {
  const typed = $<HTMLInputElement>("#l-name").value.trim();
  session.name = NAME_RE.test(typed) ? typed : `Guest${Math.floor(1000 + Math.random() * 9000)}`;
  session.token = "";
  startGame();
});

// tabs: log in / new account
const setMode = (mode: "login" | "register") => {
  login.classList.toggle("mode-login", mode === "login"); login.classList.toggle("mode-register", mode === "register");
  document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === mode));
  $<HTMLInputElement>("#l-pass").autocomplete = mode === "login" ? "current-password" : "new-password";
  msg.textContent = "";
};
document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode as "login" | "register")));
$<HTMLInputElement>("#l-pass").addEventListener("keydown", (e) => { if (e.key === "Enter") auth(login.classList.contains("mode-register") ? "register" : "login"); });

// players online
fetch(`${http}/api/health`).then((r) => r.json()).then((d) => {
  if (!login.isConnected) return;
  const n = Number(d.players) || 0;
  $("#l-online").textContent = `Server online · ${n} ${n === 1 ? "player" : "players"} in the city`;
  $(".l-online").classList.add("up");
}).catch(() => { if (!login.isConnected) return; $("#l-online").textContent = "Server offline · guest mode still works"; $(".l-online").classList.add("down"); });

// Fetch runtime configuration before restoring sessions: deployment can switch safely after migration.
$("#l-google").addEventListener("click", () => {
  if (!firebaseEnabled || authBusy) return;
  authBusy = true; authStatus("Abriendo Google…");
  void googleLogin().then(() => exchangeIdentity()).catch(e => authStatus(friendlyAuthError(e))).finally(() => { authBusy = false; });
});
$("#l-link").addEventListener("change", () => {
  $<HTMLInputElement>("#l-legacy-pass").hidden = !$<HTMLInputElement>("#l-link").checked;
});
$("#l-change").addEventListener("click", () => { void logoutFirebase().then(() => location.reload()); });
$("#l-reset").addEventListener("click", () => {
  void resetFirebasePassword($<HTMLInputElement>("#l-email").value.trim()).then(() => authStatus("Si existe la cuenta, recibirás instrucciones por correo.")).catch(e => authStatus(friendlyAuthError(e)));
});
void (async () => {
  try {
    const response = await fetch(`${http}/api/auth/config`, { cache: "no-store" });
    if (!response.ok) throw new Error("No se ha podido comprobar el acceso. Recarga la página.");
    const config = await response.json();
    if (!login.isConnected) return;
    if (config.firebase) {
      firebaseEnabled = true;
      $("#l-firebase").hidden = false;
      $("#l-login").textContent = "Entrar"; $("#l-register").textContent = "Crear cuenta con correo";
      $("#l-name").setAttribute("placeholder", "Apodo (solo para cuenta nueva o anterior)");
      const user = await prepareFirebase(config.firebase);
      if (!login.isConnected) return;
      authReady = true;
      if (user?.emailVerified) await exchangeIdentity();
    } else {
      authReady = true;
      const t = localStorage.getItem("urban.token"), n = localStorage.getItem("urban.name");
      if (t && n) { session.token = t; session.name = n; startGame(); }
    }
  } catch (e) { authStatus(friendlyAuthError(e)); }
})();
// character creator: animated preview (head + body composed like in game) with pickers
(async function preview() {
  if (!login.isConnected) return;
  const cv = $<HTMLCanvasElement>("#l-preview");
  const ctx = cv.getContext("2d")!;
  const load = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  try {
    const meta = await fetch("assets/characters/characters.json").then((r) => r.json());
    const bodies: string[] = meta.body.list, heads: string[] = meta.head.list;
    const img: Record<string, HTMLImageElement> = {};
    await Promise.all([...bodies.map((b) => load(`assets/characters/body_${b}.png`).then((i) => (img["b_" + b] = i))),
      ...heads.map((h) => load(`assets/characters/head_${h}.png`).then((i) => (img["h_" + h] = i)))]);
    try {
      const saved = JSON.parse(localStorage.getItem("urban.look") ?? "null");
      if (saved && bodies.includes(saved.body) && heads.includes(saved.head)) session.look = saved;
    } catch { /* ignore */ }
    const pick = (kind: "head" | "body", step: number) => {
      const list = kind === "head" ? heads : bodies;
      session.look = { ...session.look, [kind]: list[(list.indexOf(session.look[kind]) + step + list.length) % list.length] };
      $("#l-look-" + kind).textContent = `${list.indexOf(session.look[kind]) + 1}/${list.length}`;
      try { localStorage.setItem("urban.look", JSON.stringify(session.look)); } catch { /* ignore */ }
    };
    document.querySelectorAll<HTMLButtonElement>("[data-pick]").forEach((b) =>
      b.addEventListener("click", () => pick(b.dataset.pick as "head" | "body", Number(b.dataset.step))));
    pick("head", 0); pick("body", 0);
    const dirs = [0, 3, 1, 2];
    let f = 0;
    setInterval(() => {
      f++;
      ctx.imageSmoothingEnabled = false;
      const d = dirs[Math.floor(f / 16) % 4];
      const row = 1 + (f % 4);           // walk1..walk4
      const dirName = meta.body.dirs[d];
      const [nx, ny] = meta.body.neck[session.look.body][`${meta.body.rows[row]}_${dirName}`];
      const S = 2.6, fw = meta.body.frameWidth, fh = meta.body.frameHeight;
      const feetX = cv.width / 2, feetY = cv.height - 12;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(feetX, feetY - 2, 40, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(img["b_" + session.look.body], d * fw, row * fh, fw, fh, feetX - meta.body.feet[0] * S, feetY - meta.body.feet[1] * S, fw * S, fh * S);
      const hw = meta.head.frameWidth, hh = meta.head.frameHeight;
      const blink = f % 30 === 0 ? 1 : 0;
      ctx.drawImage(img["h_" + session.look.head], d * hw, blink * hh, hw, hh, feetX + nx * S - meta.head.chin[0] * S, feetY + (ny + 7) * S - meta.head.chin[1] * S, hw * S, hh * S);
    }, 120);
  } catch { /* preview is optional */ }
})();
