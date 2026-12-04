// End-to-end auth + migration + WebSocket persistence against local Firebase emulators only.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { firebaseAdmin } from "../server/src/firebase";
import { hashPassword } from "../server/src/auth";
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST || !process.env.FIREBASE_PROJECT_ID?.startsWith("demo-")) throw new Error("Demo emulators required");
const dir = mkdtempSync(join(tmpdir(), "urban-firebase-")), port = 2579, base = `http://127.0.0.1:${port}`;
const env = { ...process.env, STORE_BACKEND: "firestore", FIREBASE_DATA_READY: "1", FIREBASE_API_KEY: "demo-key", FIREBASE_AUTH_DOMAIN: "localhost", FIREBASE_APP_ID: "demo-app", PORT: String(port), ALLOWED_ORIGINS: base };
let server: ChildProcess | undefined;
const children: ChildProcess[] = [];
async function command(args: string[], expected = 0) {
  const child = spawn(process.execPath, ["--import", "tsx", ...args], { env, stdio: ["ignore", "pipe", "pipe"] }); children.push(child);
  let output = ""; child.stdout!.on("data", d => { output += d; }); child.stderr!.on("data", d => { output += d; });
  const code = await new Promise(resolve => child.on("exit", resolve));
  assert.equal(code, expected, output); return output;
}
async function start() {
  server = spawn(process.execPath, ["--import", "tsx", "server/src/index.ts"], { env, stdio: ["ignore", "pipe", "pipe"] }); children.push(server);
  let output = ""; server.stderr!.on("data", d => { output += d; });
  for (let n = 0; n < 150; n++) {
    if (server.exitCode !== null) throw new Error(`Server failed: ${output}`);
    try { if ((await fetch(base+"/api/health")).ok) return; } catch { /* wait for ready */ }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error("Server startup timed out");
}
async function stop() {
  if (!server || server.exitCode !== null) return;
  const exited = new Promise(resolve => server!.on("exit", resolve)); server.kill("SIGTERM"); await exited;
}
async function post(path: string, body: unknown) {
  const r = await fetch(base+path, { method: "POST", headers: { "Content-Type": "application/json", Origin: base }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
}
async function welcome(token: string) {
  const ws = new WebSocket(base.replace("http", "ws")+"/ws", { origin: base });
  const got: unknown[] = [];
  const joined = new Promise<Record<string, unknown>>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("No welcome")), 8000);
    ws.on("message", raw => { const m = JSON.parse(String(raw)); got.push(m); if (m.t === "welcome") { clearTimeout(timer); resolve(m); } });
    ws.on("error", reject);
  });
  ws.on("open", () => { ws.send(JSON.stringify({ t: "hello", token, money: 999999999, role: "admin" })); ws.send(JSON.stringify({ t: "hello", token })); });
  return { ws, got, message: await joined };
}
try {
  const legacy = { users: [{ id: "legacy-citizen", name: "OldCitizen", pass: await hashPassword("old-password-test"), role: "player", x: null, y: null, hp: 100, money: 4321,
    look: { head: "default", body: "default" }, created: 1000, weapons: ["fists", "knife", "flamethrower"], inv: { coffee: 2 }, kills: 18, playSeconds: 240 }],
    friends: [], blocks: [], gangs: [{ id: "old-gang", name: "Old Gang", tag: "OLD", created: 1000, members: { "legacy-citizen": "leader" } }], base: { gangId: "old-gang", tag: "OLD" }, kv: { limited: { tempest: 3 } } };
  const file = join(dir,"legacy.json"); writeFileSync(file, JSON.stringify(legacy), { mode: 0o600 });
  const args = ["tools/migrate-firestore.ts", "--source", "file", "--file", file, "--project", process.env.FIREBASE_PROJECT_ID!];
  await command(args); await command([...args,"--apply"]); await command([...args,"--apply"]); // dry-run and repeatable recovery
  const { auth, db } = firebaseAdmin();
  await auth.createUser({ uid: "firebase-citizen", email: "citizen@example.test", password: "firebase-test-password", emailVerified: true });
  const signed = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "citizen@example.test", password: "firebase-test-password", returnSecureToken: true }) }).then(r => r.json());
  assert.ok(signed.idToken);
  await start();
  assert.equal((await post("/api/register", { name: "Forged", password: "forged-password" })).status,409);
  assert.equal((await post("/api/auth/firebase", { idToken: "forged", name: "Forged" })).status,401);
  assert.equal((await post("/api/auth/firebase", { idToken: signed.idToken, name: "OldCitizen", linkLegacy: true, legacyPassword: "wrong" })).status,401);
  const linked = await post("/api/auth/firebase", { idToken: signed.idToken, name: "OldCitizen", linkLegacy: true, legacyPassword: "old-password-test", uid: "attacker", money: 999999999, role: "admin" });
  assert.equal(linked.status,200); assert.equal(linked.data.name,"OldCitizen");
  let u = (await db.doc("users/legacy-citizen").get()).data()!;
  assert.equal(u.money,4321); assert.equal(u.role,"player"); assert.equal(u.firebaseUid,"firebase-citizen"); assert.equal(u.pass,""); assert.equal(u.kills,18);
  const one = await welcome(linked.data.token); assert.equal((one.message.you as { money: number }).money,4321);
  const two = await welcome(linked.data.token);
  two.ws.send("null"); two.ws.send("42"); two.ws.send("[]");
  // Closing the replaced connection must not remove the new player with the same stable player id.
  await new Promise(r => setTimeout(r,150));
  assert.equal((await fetch(base+"/api/health").then(r=>r.json())).players,1);
  assert.equal(two.got.filter((m: unknown) => (m as { t: string }).t === "welcome").length,1);
  two.ws.close(); await stop();
  u = (await db.doc("users/legacy-citizen").get()).data()!; assert.equal(u.money,4321); assert.equal(u.inv.coffee,2);
  await start(); const restored = await welcome(linked.data.token); assert.equal((restored.message.you as { money: number }).money,4321); restored.ws.close();
  // A second authoritative process must fail before accepting connections.
  await command(["server/src/index.ts"],1);
  await stop();
  assert.equal((await db.doc("gangs/old-gang").get()).data()!.tag,"OLD");
  console.log("Firebase smoke passed: migration/resume, verified Auth token, forged token rejection, legacy binding, role/wallet spoof rejection, duplicate hello/device replacement, restart persistence, single writer.");
  await db.terminate();
} finally { await stop(); for (const child of children) if (child.exitCode === null) child.kill("SIGKILL"); rmSync(dir,{ recursive:true,force:true }); }
