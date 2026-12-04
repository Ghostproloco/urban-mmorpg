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
  process_characters.py  slices and aligns heads; calls build_body_parts.py for the body
  build_body_parts.py    assembles the hand-less body from raw/parts_body_*.png (17 rows, neck anchors)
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

### Heads and bodies
**Heads:** draw a sheet with **4 columns (south, north, west, east)** and **8 rows** (neutral, blink, talk, angry,
hurt, injured, unconscious, dead), save it as `raw/heads_<name>.png` and run `npm run assets`. A player's `look.head` selects it.

**Body (hand-less, built from parts).** The body is assembled by `tools/build_body_parts.py` from four 4x4 sheets
in `raw/` (columns = south, north, west, east): `parts_body_move_a.png` (idle, walk1-3), `parts_body_move_b.png`
(walk4, run1-3), `parts_body_combat_a.png` (sit, knocked out, hit, wind-up) and `parts_body_combat_b.png` (swing,
thrust, aim, reload). Sleeves end in a plain cuff: hands and weapons are separate pieces that animation scripts
place on top. The script scales all sheets to one neck size, puts them in 80x72 frames (17 animation rows, see
`ROWS`) and stores the neck attach point of every frame in `characters.json`, so heads always line up.
The default body is assembled from four source sheets. A second body, `teal_bomber`, is made from the
original 4x17 `raw/outfit_teal_bomber.webp` sheet. `tools/import_outfit.py` aligns its 68 poses to the default
body's frame footprints and retains the same neck anchors. To add another outfit, place an original
`raw/outfit_<name>.png` (or WebP) sheet with all 68 separate figures and run `python3 tools/process_characters.py raw client/public/assets/characters`.
The server accepts only bodies listed in `characters.json`.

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
Press **F2** (or open City > Account > Administration > World) as an admin. Paint ground tiles, place and erase objects, undo/redo, export/import JSON.
Every operation is validated by the server and broadcast to all players. Edited maps are saved to `server/data/maps/city.json`
(`MAP_FILE`) and served at `/api/map`. Delete that file to go back to the generated map.

## Player profiles

Tap your own character, another visible character, or **City > My profile** to see a player's kills, deaths,
time played, gang tag and join date. Registered accounts keep their statistics in PostgreSQL or
the development JSON store; guest statistics last until disconnect. The server supplies all
statistics and only answers requests for players in your vicinity.



## Admin commands (chat)
`/tp x y`, `/goto <zone>`, `/where`, `/heal`, `/money n` — checked on the server (`admin` role or `DEV_COMMANDS=1`).

## Status

See `NOTAS.md` for what is implemented, how it was tested, and what is pending.


## Urban Field interface and special arsenal

Safari's visible viewport controls the game canvas and HUD, including when browser bars resize.
Health and city tools stay at the top; two weapon shortcuts, reload, movement and directional attack
stay at the bottom. The map opens on demand. Administration is available in **City > Account**.
The citizen dossier uses tabs and keeps the character visible while its information column scrolls.

The Southside Armory now sells **BRASA F-40**, **VÍBORA A-12**, **ARCO T-24**,
**MGL-6** and **CERO K-20**. These use the owner's artwork, four directional weapon views,
special projectile/impact art, ammunition indicators and original synthesized sounds.
Damage, firing rate, ammunition and reloads remain server-authoritative. Reloading uses the existing
magazine system; separate reserve-ammunition purchases are not implemented.

`python3 tools/import_special_weapons.py` rebuilds their transparent sprites from the two
`raw/special_*.jpg` sheets. It also runs at the end of `npm run assets`.

## Firebase Authentication and private persistence

Optional Firebase backend: Google sign-in, verified email sign-in, legacy account linking and server-only Firestore storage. Activation requires a new configured Firebase project and a verified offline migration; existing installations keep their current storage until then. See [docs/FIREBASE.md](docs/FIREBASE.md) for setup, migration, safeguards and emulator tests. Never put Admin credentials in the client or Git.
