# Mall Navigator İstanbul 🧭

**Google-Maps-style indoor navigation for Istanbul shopping malls.**

You're standing somewhere inside İstanbul Cevahir and you need to find Cinemaximum. GPS doesn't
work indoors — but *you can always see which store you're next to*. That observation is the whole
product: tell the app the store you're near and the store you want, and it walks you there,
turn by turn, floor by floor.

| Home — pick a mall | Planner — from / to | Route — map + steps |
| :---: | :---: | :---: |
| ![Home](docs/screenshots/01-home.png) | ![Planner](docs/screenshots/06-planner-filled.png) | ![Route](docs/screenshots/07-route.png) |

```text
1. [depart]    Exit Starbucks and turn right onto the corridor
2. [walk]      Walk 35 m
3. [turn]      Turn right at Cacharel
4. [connector] Take the escalator up to Kat 3
5. [turn]      Turn right at Popeyes
6. [arrive]    You have arrived — Cinemaximum is on your left
               ≈ 86 m · 2 min · Kat 2 → Kat 3
```

## Features

- **29 real Istanbul malls** — Cevahir, İstinyePark, Zorlu Center, Kanyon, Akasya, Emaar Square,
  Mall of İstanbul… European and Asian side, searchable by name or district.
- **Maps-style trip planner** — green "store you're near" + red "store you want", swap button,
  or just tap any store on the floor plan and choose *I'm near here* / *Take me here*.
- **True shortest paths** — Dijkstra over a per-mall navigation graph; routes pick the shorter
  way around the corridor loop and the cheapest connector (escalator vs. elevator vs. stairs).
- **Turn-by-turn directions** — human steps with distances, landmark call-outs
  ("Turn left at Kahve Dünyası"), floor changes, and arrival side ("on your right").
- **Interactive floor plans** — pinch/zoom/pan SVG plans with color-coded categories, anchor
  tenants, atrium voids, escalator/elevator/stairs glyphs and the route drawn as a dotted line.
- **Multi-floor routing UI** — floor switcher with route dots; tap a step to preview its floor.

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
        CFG["malls.config.ts\n29 real malls"] --> GEN["mallGenerator.ts\ndeterministic demo layouts"]
        BR["brands.ts\n~200 TR retail brands"] --> GEN
        GEN --> REG["registry.ts\nmemoized getMall()"]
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
| `src/data` | Mall directory + floor plans + nav graphs | Layouts are **procedurally generated demo data** (seeded, deterministic). Real surveyed plans (IMDF/CAD) drop into the same `Mall` model without touching anything downstream. |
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

### About the demo data — and honesty

Mall names, districts and floor counts are real; **the floor plans and tenant lists are
generated placeholders** (the app says so on the home screen). Real mall onboarding is a data
problem, not a code problem: survey → IMDF/GeoJSON → import into the `Mall` model. The test
suite (`__tests__/data-integrity.test.ts`) enforces the contract any data source must meet —
every store reachable from every other store, every adjacent floor pair linked by escalator +
elevator + stairs, no overlapping footprints — across all 29 malls, all 3,216 stores.

## Testing

`306 tests` across three suites:

- **pathfinding** — shortest way around a loop, cheapest connector choice, unreachable targets,
  identical endpoints.
- **directions** — left/right handedness pinned with y-down fixtures, polyline simplification,
  same-floor / cross-floor / adjacent-store plans, determinism.
- **data-integrity** — for *each* of the 29 malls: connected graph (any-to-any routability),
  unique ids, no duplicate brand per mall, doors on footprint edges, stores inside floor plates,
  no store/void overlap, vertical links per floor pair, deterministic regeneration, and an
  actual end-to-end route between the two farthest floors.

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
