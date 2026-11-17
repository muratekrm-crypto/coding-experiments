# Istanbul Skies (İstanbul Semaları)

An original, true-to-life flight simulator set in a 1:1 digital twin of Istanbul.

**Status:** Phase 0 (pre-production) → Phase 1 step 1. The only runnable code is the
**Path B browser prototype** (`prototype/explore-web`), a georeferenced streaming spike.
It is a prototype, **not** the final graphics target (Unreal Engine 5, see ADR-0001).

| Where | What |
|---|---|
| `docs/GDD.md` | Game design summary and pillars |
| `docs/TDD.md` | Technical architecture |
| `docs/adr/` | Architecture decision records |
| `docs/PHASE1_PLAN.md` | Phase 1 work breakdown, data/licensing plan, QA plan |
| `docs/DATA_SOURCES.md` | Data provenance register (mandatory for every dataset) |
| `docs/ESTIMATES.md` | Log of every estimated real-world value |
| `docs/ROADMAP.md` | Phases, gates, milestone status |
| `docs/milestones/` | Milestone reports with measurements |
| `pipeline/` | Repeatable GIS/data pipeline (Python) |
| `data/` | Small generated, provenance-stamped datasets |
| `prototype/explore-web/` | Path B prototype (TypeScript + CesiumJS) |

## Run the prototype

```bash
cd prototype/explore-web
npm install
npm run dev      # http://localhost:5173
npm test         # sim-core unit tests
```

Without keys it streams OpenStreetMap raster tiles on the WGS84 ellipsoid. Copy
`.env.example` to `.env.local` to enable Google Photorealistic 3D Tiles or Cesium ion
(World Terrain + OSM Buildings). URL parameters: `?poi=<id>`, `?t=YYYY-MM-DDTHH:MM`
(Türkiye Time), `?bench=bosphorus`.

Not for real-world navigation.
