# Data accuracy — what's verified, what's estimated, and why

This app promises honest indoor navigation, so this file states exactly how accurate each
layer of the data is. "Verified" always means *a public source explicitly states it* — nothing
in the dataset is invented.

## The three layers

| Layer | Status | How |
| --- | --- | --- |
| **Which stores are in which mall** | ✅ Researched | Tenant lists compiled from public web sources per mall (directories, the mall's own site as indexed by search, job listings, press). Strict no-invention rule; per-mall sources in `src/data/research/*.json`. |
| **Which floor each store is on** | ✅ Verified where sources state it | A dedicated verification sweep re-checked every store (see table below). Stores whose floor no source states are placed by category logic and say so in the app ("Floor & position estimated"). |
| **Exact unit position along the corridor** | ⚠️ Approximate by design | No public source publishes unit-level indoor geometry for Istanbul malls — that data lives with the malls and their map vendors (Mappedin, Google/Apple indoor programs). Store slots are placed schematically on a floor plate matched to the building's real form (loop / street / arc / triangle). The app labels this "unit position approximate". |

## Per-mall verification table

<!-- REGENERATE: node scripts/report-accuracy.js -->

_Table inserted by the verification pipeline._

## What it would take to make positions survey-grade

1. **Mall data partnership / IMDF import** — the `Mall` model (stores, floors, nav nodes,
   edges) is exactly the shape of an IMDF/GeoJSON import; a mall's official map data drops in
   without engine changes.
2. **OpenStreetMap indoor data** — some malls worldwide carry `indoor=` tagging. This
   session's network policy blocks OSM/Overpass; from an environment with open egress, an
   importer could pull real building outlines and any indoor POIs with `level=` tags.
3. **On-site survey** — one walk-through per mall with the store list in hand would pin every
   unit; the JSON files are hand-editable for exactly this.

## Pipeline

```
raw agent research  →  scripts/merge-floor-verification.js  →  scripts/ingest-research.js
(scratch JSONs)         (apply verified floors + new stores)     (normalize → src/data/research/)
                                                              →  scripts/report-accuracy.js (this table)
```
