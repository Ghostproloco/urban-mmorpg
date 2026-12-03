// Generates the starting city map JSON from the deterministic generator.
// Output: shared/maps/city.json (server) and client/public/maps/city.json (client).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { generateCity } from "../shared/src/city";
import { CollisionWorld } from "../shared/src/collision";
import type { WorldMeta } from "../shared/src/types";

const meta = JSON.parse(readFileSync("client/public/assets/world/world.json", "utf8")) as WorldMeta;
const map = generateCity(meta);
const world = new CollisionWorld(map, meta);
for (const s of map.spawns) if (world.playerBlocked(s.x, s.y)) throw new Error(`spawn blocked at ${s.x},${s.y}`);
for (const d of map.doors) if (!d.id.startsWith("home_") && world.playerBlocked(d.to.x, d.to.y)) throw new Error(`door ${d.id} target blocked`);
const json = JSON.stringify(map);
mkdirSync("client/public/maps", { recursive: true });
writeFileSync("shared/maps/city.json", json);
writeFileSync("client/public/maps/city.json", json);
console.log(`map ${map.width}x${map.height} tiles, ${map.buildings.length} buildings, ${map.objects.length} objects, ${map.doors.length} doors, ${(json.length / 1024).toFixed(0)} KB`);
