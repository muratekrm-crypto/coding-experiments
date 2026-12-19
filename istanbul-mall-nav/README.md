# Mall Navigator İstanbul 🧭

**Google-Maps-style indoor navigation for Istanbul shopping malls.**

You're standing somewhere inside Kanyon and you need to find Vakko. GPS doesn't work indoors —
but *you can always see which store you're next to*. That observation is the whole product:
tell the app the store you're near and the store you want, and it walks you there, turn by
turn, floor by floor.

| Home — pick a mall | Planner — from / to | Route — map + steps |
| :---: | :---: | :---: |
| ![Home](docs/screenshots/01-home.png) | ![Planner](docs/screenshots/06-planner-filled.png) | ![Route](docs/screenshots/07-route.png) |

```text
1. [depart]    Exit Starbucks and turn left onto the corridor
2. [walk]      Walk 20 m
3. [connector] Take the elevator up to Kat 1
4. [walk]      Walk 30 m
5. [arrive]    You have arrived — Vakko is on your right
               ≈ 54 m · 2 min · Zemin Kat → Kat 1
```

## Features

- **29 real Istanbul malls, researched directories** — ~1,285 real tenants compiled from public
  web sources per mall (Cevahir, İstinyePark, Zorlu, Kanyon, Akasya, Emaar Square…), searchable
  by name or district, with a per-mall data-confidence badge.
- **Shape-matched floor plans** — each mall renders in its building's characteristic form:
  Kanyon's curved canyon, Akmerkez's triangular atrium, Vadistanbul's covered street, the
  classic corridor loop for the rest.

| Kanyon — arc | Akmerkez — triangle | Vadistanbul — street | Cevahir — loop |
| :---: | :---: | :---: | :---: |
| ![arc](docs/screenshots/11-kanyon-arc.png) | ![triangle](docs/screenshots/12-akmerkez-triangle.png) | ![street](docs/screenshots/13-vadistanbul-linear.png) | ![loop](docs/screenshots/14-cevahir-racetrack.png) |

- **Maps-style trip planner** — green "store you're near" + red "store you want", swap button,
  or just tap any store on the floor plan and choose *I'm near here* / *Take me here*.
- **True shortest paths** — Dijkstra over a per-mall navigation graph; routes pick the shorter
  way around and the cheapest connector (escalator vs. elevator vs. stairs).
- **Turn-by-turn directions** — human steps with distances, landmark call-outs, floor changes,
  and arrival side ("on your right").
- **Interactive floor plans** — pinch/zoom/pan SVG plans with color-coded categories, anchor
  tenants, atriums, connector glyphs and the route drawn as a dotted line along the corridors.
- **Multi-floor routing UI** — floor switcher with route dots; tap a step to preview its floor.
- **Quiet-luxury design** — ivory ground, ink chrome, antique brass accents, DM Serif Display
  wordmark; functional map colors stay unmistakable.

## Running it

```bash
npm install
npx expo start        # then press a=Android, i=iOS simulator, w=web
npm test              # 306 unit + data-integrity tests
npm run typecheck
```

Built with Expo SDK 57 / React Native 0.86 / TypeScript (strict), expo-router, react-native-svg,
react-native-gesture-handler + reanimated. Runs on iOS, Android and web from one codebase.

## Architecture

```mermaid
flowchart LR
    subgraph data ["src/data — data layer"]
        RES["research/*.json\nresearched directories\n(29 malls, ~1,285 tenants)"] --> BLD["mallBuilder.ts\nfloors, slots, nav graph"]
        CFG["malls.config.ts\narchetype per mall"] --> BLD
        LAY["layouts.ts\nloop · street · arc · triangle"] --> BLD
        BLD --> REG["registry.ts\nmemoized getMall()"]
    end
    subgraph engine ["src/engine — pure TS, no RN imports"]
        REG --> GRAPH["graph.ts\nadjacency lists"]
        GRAPH --> DIJ["pathfinding.ts\nDijkstra + min-heap"]
        DIJ --> DIR["directions.ts\nturn-by-turn planner"]
    end
    subgraph ui ["src/app + components — Expo Router UI"]
        DIR --> RT["route.tsx\nmap + steps"]
        REG --> HOME["index.tsx\nmall directory"]
        REG --> PLAN["planner + picker"]
        FPV["FloorPlanView\nSVG + gestures"] --- RT
        FPV --- PLAN
    end
```

### The layers

| Layer | What it does | Key decision |
| --- | --- | --- |
| `src/data` | Researched directories + shape-matched layouts + nav graphs | Corridors are **centerline paths** with store slots hanging off either side, so one engine renders loops, streets, arcs and triangles; researched tenants flow through a deterministic builder. |
| `src/engine` | Graph build, shortest path, direction planning | **Pure TypeScript, zero React Native imports** — unit-testable in node, portable to a backend service unchanged. |
| `src/app` | Screens (home → planner → picker → route) | expo-router file routes; planner state in one small React context. |
| `FloorPlanView` | Zoomable SVG floor plan | Store taps are resolved by **hit-testing in floor coordinates** (inverse of the pan/zoom transform), not per-element SVG handlers — one reliable code path on iOS, Android and web. |

### Data model (simplified)

```ts
Mall { floors: Floor[], stores: Store[], nodes: NavNode[], edges: NavEdge[] }
Floor { level, name /* "Zemin Kat" */, corridors: Rect[], voids: Rect[] }
Store { name, category, floor, rect, entrance: Point, facing: Point, anchor? }
NavNode { floor, x, y, kind: junction|store|connector|entrance, connector? }
NavEdge { a, b, w /* meters-equivalent */, kind: walk|escalator|elevator|stairs }
```

Coordinates are meters, y-down (screen convention). Every store has a door node on the corridor;
corridor junctions are chained along the "racetrack" loop; escalators/elevators/stairs are
vertical edges with tuned costs (escalator 14/floor, elevator 16, stairs 22) so Dijkstra prefers
what real shoppers prefer, while the ETA model charges each ride separately.

### Turn-by-turn generation

The raw node path is split into per-floor polylines separated by connector rides (multi-floor
elevator chains collapse into one step). Each polyline is simplified (collinear merging), then
corners become `Turn left/right` via the y-down cross product; the nearest store door within
12 m becomes the landmark ("at Starbucks"). Depart/arrive steps fold in the door hop and use the
store's facing normal to say "turn right onto the corridor" and "it's on your left". The
handedness math is pinned by unit tests.

### Where the data comes from — and honesty

**Store directories are researched, not invented.** A research pipeline compiled each mall's
tenant list from public web sources (mall websites as indexed by search, Turkish AVM
directories, press listings) under a strict no-invention rule — only stores actually named in
sources are included, deduplicated and normalized by `scripts/ingest-research.js` into
`src/data/research/*.json` with per-mall sources and a confidence grade shown in the UI.
Floors are pinned where sources state them; otherwise stores are placed by category logic
(markets below, fashion mid, food courts up top).

**Floor plans are schematic, matched to each building's real form** via four layout archetypes
(loop, street, arc, triangle) — good enough to orient by, honest about not being survey data.
Real survey-grade onboarding stays a data problem, not a code problem: IMDF/GeoJSON imports
drop into the same `Mall` model. The test suite enforces the contract any data source must
meet — every store reachable from every other store, every adjacent floor pair linked by
escalator + elevator + stairs, researched floor pins respected, no dropped tenants — across
all 29 malls.

## Testing

`364 tests` across three suites:

- **pathfinding** — shortest way around a loop, cheapest connector choice, unreachable targets,
  identical endpoints.
- **directions** — left/right handedness pinned with y-down fixtures, polyline simplification,
  same-floor / cross-floor / adjacent-store plans, determinism.
- **data-integrity** — for *each* of the 29 malls: connected graph (any-to-any routability),
  every researched tenant present and floor pins respected, unique ids and names, doors on
  corridor edges, footprints inside floor plates, no double-booked slots, vertical links per
  floor pair, deterministic builds, and an actual end-to-end route between the two farthest
  floors — across all four layout archetypes.

## Screens

| | | |
| :---: | :---: | :---: |
| ![Search](docs/screenshots/02-home-search.png) | ![Tap store](docs/screenshots/03b-store-sheet.png) | ![Picker](docs/screenshots/04-picker.png) |
| Search malls/districts | Tap a store → set start/dest | Store picker by floor |
| ![Picker search](docs/screenshots/05-picker-search.png) | ![Planner](docs/screenshots/03-planner-empty.png) | ![Next floor](docs/screenshots/08-route-next-floor.png) |
| Fuzzy store search | Planner + live floor plan | Route continues on Kat 3 |

## Roadmap to production

1. **Real floor plans** — IMDF import pipeline + a small CMS for mall operators; the `Mall`
   model and integrity tests are the contract.
2. **Indoor positioning** — BLE beacons / UWB where malls have them, upgrading "store near you"
   from manual pick to detected blue dot; the manual flow stays as the universal fallback.
3. **Accessible routing** — "avoid stairs/escalators" toggle (elevator-only edge filter — the
   graph already carries edge kinds).
4. **i18n** — full Türkçe UI (strings are already isolated; data is bilingual-friendly).
5. **Search upgrades** — category browsing, "nearest Starbucks from me", multi-stop trips
   (toilets/ATM/prayer room as waypoint POIs).
6. **Offline** — mall bundles cached on device; graphs are a few hundred KB per city.
7. **Ops** — anonymous route analytics for mall operators (dead corridors, popular flows).

---

*Demo project: real mall names, generated layouts. Not affiliated with any mall operator or brand.*
