# Urban City Online

An original 2D top-down urban multiplayer RPG built with **Phaser 3 + TypeScript** (client),
**Node.js + WebSockets** (server) and **PostgreSQL** (persistence). All graphics come from the
sprite sheets in `raw/`, processed by the scripts in `tools/`.

## Quick start

```bash
npm install
npm run build          # builds the client into client/dist
npm start              # server on http://localhost:2567 (serves the client too)
```

Development with hot reload: `npm run dev:server` and `npm run dev:client` (Vite proxies `/api` and `/ws`).

Environment variables (server):

| Variable | Meaning |
| --- | --- |
| `PORT` | HTTP/WebSocket port (default 2567) |
| `DATABASE_URL` | PostgreSQL connection string. Without it a JSON file store is used (dev only) |
| `ALLOWED_ORIGINS` | Comma-separated list of allowed web origins (empty = any) |
| `DEV_COMMANDS=1` | Enables admin chat commands for everyone (testing only, never in production) |

The first account registered with the file store becomes `admin`. With PostgreSQL set `role='admin'` in the `users` table.

## Project layout

```
raw/                     original sprite sheets (source of truth for graphics)
tools/                   asset pipeline + map generation
  extract_tilesets.py    finds every sprite/tile on the tileset sheets (alpha + connected components)
  process_characters.py  slices, cleans and aligns heads and bodies, computes neck anchors
  build_world_assets.py  curated catalog -> game-ready ground tiles, objects, building kit + world.json
  contact_sheet.py       numbered overlay of every extracted piece (to curate new pieces)
  gen-map.ts             generates shared/maps/city.json from shared/src/city.ts
shared/src/              code used by client AND server
  types.ts protocol.ts   map format + network protocol
  collision.ts           tile + object collision (client prediction, server validation)
  movement.ts            anti-cheat movement validation
  city.ts                deterministic city generator (modular buildings, interiors)
client/                  Phaser game (Vite)
  src/char/Character.ts  layered character: shadow, body, head, label; state machine + expressions
  src/world/WorldRenderer.ts  ground tilemap, decals, y-sorted objects, modular buildings, lights
  src/scenes/            BootScene (loading) and WorldScene (gameplay)
  src/input/Controls.ts  keyboard (rebindable) + touch joystick/buttons
  src/ui/Hud.ts          health, money, chat, minimap, prompts
server/src/              HTTP API, WebSocket server, authoritative game rules, persistence
tests/                   vitest suites (`npm test`)
```

## Asset pipeline

```bash
pip install numpy pillow scipy
npm run assets         # re-extracts everything from raw/
npm run map            # regenerates the city map
```

### Add a new head or body
1. Draw a sheet with the same layout: **4 columns (south, north, west, east)**;
   heads have **8 rows** (neutral, blink, talk, angry, hurt, injured, unconscious, dead),
   bodies have **12 rows** (idle, walk1-4, run1-3, attack, hold, sit, dead).
2. Run `tools/process_characters.py` on it (change the output names `head_<name>.png` / `body_<name>.png`).
3. Load it in `BootScene` as `head_<name>` / `body_<name>`; a player's `look` selects it.
   Heads are attached at the per-frame neck point stored in `characters.json`, so new bodies
   with different proportions still line up.

### Add tiles, objects or building pieces
1. Put the sheet in `raw/` and add its name to `SHEETS` in `extract_tilesets.py`.
2. Run `npm run assets`, then `python3 tools/contact_sheet.py raw out/extracted <dir>` to see the numbered pieces.
3. Add entries to `GROUND`, `OBJECTS` or `BUILDING` in `build_world_assets.py`
   (objects take a scale, a collision footprint and a kind: `tree`, `prop`, `light`, `decal`…).
4. Use the new names in the map. No engine change is needed: the client loads everything listed in `world.json`.

### Maps
Maps are plain JSON (`MapData` in `shared/src/types.ts`): ground palette + tile indices, decals,
objects, modular buildings (wall/roof patches, windows, door, roof props, sign), doors (teleport
triggers), spawns, zones (safe zones) and interior rooms. Edit `shared/src/city.ts` and run
`npm run map`; a test fails if the committed map is out of date.

## Map editor (admins)
Press **F2** (or the gear button) as an admin. Paint ground tiles, place and erase objects, undo/redo, export/import JSON.
Every operation is validated by the server and broadcast to all players. Edited maps are saved to `server/data/maps/city.json`
(`MAP_FILE`) and served at `/api/map`. Delete that file to go back to the generated map.

## Player profiles and street arsenal

Tap your own character, another visible character, or **PROFILE** to see a player's kills, deaths,
time played, gang tag and join date. Registered accounts keep their statistics in PostgreSQL or
the development JSON store; guest statistics last until disconnect. The server supplies all
statistics and only answers requests for players in your vicinity.

Open the pistol button to browse seven original weapon icons (fists, knife, sword, bat, pistol,
revolver, SMG), buy and equip them. Fists and knife are free; other weapons use earned in-game cash.
Attacks use the equipped weapon's damage, cooldown and range, with server-validated direction,
walls and safe zones. Guns have magazines and a timed reload (R on desktop or RELOAD in the
arsenal). Gunshots draw a brief tracer and melee swings draw an arc. Four-direction weapon-and-hand
atlases with hold, attack and reload/guard frames are generated with
`python3 tools/build_weapon_poses.py` from the original icons under `client/public/assets/weapons/`.
These features are an initial combat loop; server-side projectiles,
customizable aim on touch, weapon shops in the city, audio and deeper PvP modes remain future work.

## Admin commands (chat)
`/tp x y`, `/goto <zone>`, `/where`, `/heal`, `/money n` — checked on the server (`admin` role or `DEV_COMMANDS=1`).

## Status

See `NOTAS.md` for what is implemented, how it was tested, and what is pending.
