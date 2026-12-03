// "How to play" card. Shown automatically the first time on touch devices; reachable from Menu > Settings.
import { isIOS, isStandalone, isTouchDevice } from "../device";

const KEY = "urban.help.v1";

function row(icon: string, text: string): string {
  return `<div class="help-row"><img src="assets/ui/${icon}.png" alt="" /><span>${text}</span></div>`;
}

export function helpSeen(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function showHelp() {
  document.querySelector(".help")?.remove();
  const touch = isTouchDevice();
  const el = document.createElement("div");
  el.className = "help";
  const rows = touch ? [
    row("joy_base", "<b>Joystick</b> (left): move. Push it all the way to run."),
    row("btn_punch", "<b>Fist</b>: punch (not in safe zones)."),
    row("btn_hand", "<b>Hand</b>: enter doors, open shops, pick up trash, deliver pizza."),
    row("btn_run", "<b>Shoe</b>: tap to switch running on or off."),
    row("btn_sit", "<b>Bench</b>: use the hand near a bench to sit or stand."),
    row("btn_chat", "<b>Chat</b>: opens the chat at the top. Tap it again to close."),
    row("btn_bag", "<b>Phone</b> (top right): backpack, friends, gang, settings."),
    row("emote_0", "In the chat, the <b>heart</b> opens the emotes."),
  ] : [
    row("btn_run", "<b>WASD</b> / arrows: move · <b>Shift</b>: run"),
    row("btn_punch", "<b>Space</b>: punch (not in safe zones)"),
    row("btn_hand", "<b>E</b>: doors, shops, trash, deliveries"),
    row("btn_sit", "<b>E</b> near a bench: sit or stand"),
    row("btn_chat", "<b>Enter</b>: chat · <b>1-8</b>: emotes"),
    row("btn_bag", "<b>I</b> / <b>Tab</b>: phone · <b>Esc</b>: close"),
  ];
  const tips = [
    "Earn money: collect trash with your picker, sell it at the Recycling Depot ($15 per bag), or deliver pizzas from a restaurant.",
    "Spend it: coffee and pizza heal you; the clothing store changes your look.",
  ];
  if (touch && isIOS() && !isStandalone()) tips.push("<b>Full screen on iPhone:</b> tap Share, then <b>Add to Home Screen</b>, and open the game from that icon.");
  if (touch) tips.push("Keep the phone in landscape. If a window is taller than the screen, scroll inside it.");
  el.innerHTML = `<div class="help-card">
      <h2>How to play</h2>
      <div class="help-rows">${rows.join("")}</div>
      <ul>${tips.map((t) => `<li>${t}</li>`).join("")}</ul>
      <button class="ui-btn yellow">Got it</button>
    </div>`;
  document.body.append(el);
  const close = () => { el.remove(); try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ } };
  el.querySelector("button")!.addEventListener("click", close);
  el.addEventListener("click", (e) => { if (e.target === el) close(); });
}
