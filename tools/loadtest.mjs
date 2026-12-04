// Simple load test: N guest bots walk around the plaza, chat and punch for a while; prints server latency and traffic.
// Usage: node tools/loadtest.mjs [bots=40] [seconds=20] [ws://localhost:2567] ; the server needs DEV_COMMANDS off (guests only).
import { WebSocket } from "ws";
const N = Number(process.argv[2] ?? 40), SECS = Number(process.argv[3] ?? 20), BASE = process.argv[4] ?? "ws://localhost:2567";
const http = BASE.replace(/^ws/, "http");
const dirs = ["north", "south", "east", "west"], step = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
let received = 0, bytes = 0, joined = 0, errors = 0; const lat = [];
const bots = [];
for (let i = 0; i < N; i++) {
  const ws = new WebSocket(BASE + "/ws"); const b = { ws, x: 0, y: 0, seq: 0, dir: "south" }; bots.push(b);
  ws.on("open", () => ws.send(JSON.stringify({ t: "hello", guest: { name: `Bot${1000 + i}`, look: { head: "default", body: "default" } } })));
  ws.on("message", (raw) => {
    received++; bytes += raw.length; let m; try { m = JSON.parse(raw.toString()); } catch { return; }
    if (m.t === "welcome") { b.x = m.you.x; b.y = m.you.y; joined++; }
    if (m.t === "teleport") { b.x = m.x; b.y = m.y; }
    if (m.t === "error") errors++;
  });
  ws.on("error", () => errors++);
}
const timer = setInterval(() => {
  for (const b of bots) {
    if (b.ws.readyState !== 1 || !joined) continue;
    if (Math.random() < 0.08) b.dir = dirs[Math.floor(Math.random() * 4)];
    const [dx, dy] = step[b.dir]; b.x += dx * 5; b.y += dy * 5;
    b.ws.send(JSON.stringify({ t: "move", seq: ++b.seq, x: b.x, y: b.y, dir: b.dir, anim: "walk" }));
    if (Math.random() < 0.01) b.ws.send(JSON.stringify({ t: "chat", text: "hola " + Math.floor(Math.random() * 100) }));
    if (Math.random() < 0.02) b.ws.send(JSON.stringify({ t: "attack", dir: b.dir }));
  }
}, 100);
const probe = setInterval(async () => { const t0 = performance.now(); try { await fetch(http + "/api/health"); lat.push(performance.now() - t0); } catch { errors++; } }, 500);
await new Promise((r) => setTimeout(r, SECS * 1000));
clearInterval(timer); clearInterval(probe);
for (const b of bots) b.ws.close();
lat.sort((a, c) => a - c);
const p = (q) => lat.length ? lat[Math.min(lat.length - 1, Math.floor(lat.length * q))].toFixed(1) : "n/a";
console.log(`bots ${N} joined ${joined} · ${SECS}s · msgs received ${received} (${(bytes / 1024 / SECS).toFixed(0)} KB/s total, ${(received / SECS / Math.max(1, joined)).toFixed(0)} msg/s per bot) · errors ${errors}`);
console.log(`HTTP health latency ms: p50 ${p(0.5)} p95 ${p(0.95)} max ${lat.length ? lat[lat.length - 1].toFixed(1) : "n/a"}`);
process.exit(0);
