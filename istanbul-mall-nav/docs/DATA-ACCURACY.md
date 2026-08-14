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

| Mall | Stores | Floor-verified | Floor list | Sources |
| --- | ---: | ---: | --- | ---: |
| 212 İstanbul Power Outlet | 35 | 0 (0%) | 6 (sourced) | 9 |
| Akasya AVM | 52 | 0 (0%) | 5 (sourced) | 9 |
| Akmerkez | 66 | 38 (58%) | 4 (sourced) | 12 |
| Brandium AVYM | 48 | 0 (0%) | default | 12 |
| Buyaka AVM | 53 | 0 (0%) | default | 12 |
| Capacity AVM | 37 | 0 (0%) | default | 9 |
| Capitol AVM | 31 | 0 (0%) | default | 11 |
| İstanbul Cevahir AVM | 57 | 22 (39%) | 6 (sourced) | 12 |
| City's Nişantaşı | 18 | 0 (0%) | default | 12 |
| Emaar Square Mall | 47 | 0 (0%) | default | 11 |
| Forum İstanbul | 47 | 0 (0%) | 4 (sourced) | 12 |
| Hilltown AVM (Hilltown Küçükyalı) | 38 | 0 (0%) | 4 (sourced) | 12 |
| Historia AVM | 26 | 0 (0%) | default | 8 |
| İstinyePark | 41 | 5 (12%) | 5 (sourced) | 12 |
| Kanyon AVM | 39 | 0 (0%) | default | 12 |
| Mall of İstanbul | 46 | 2 (4%) | 4 (sourced) | 12 |
| Marmara Forum | 39 | 0 (0%) | 4 (sourced) | 12 |
| Marmara Park AVM | 56 | 0 (0%) | default | 10 |
| Metrocity AVM | 46 | 1 (2%) | default | 10 |
| Metropol İstanbul AVM | 26 | 0 (0%) | default | 12 |
| Meydan İstanbul AVM | 45 | 0 (0%) | default | 12 |
| Optimum Outlet İstanbul | 45 | 3 (7%) | 3 (sourced) | 12 |
| Palladium AVM (Palladium Ataşehir) | 33 | 0 (0%) | default | 10 |
| Tepe Nautilus AVM | 55 | 8 (15%) | 4 (sourced) | 12 |
| Vadistanbul AVM | 47 | 4 (9%) | 6 (sourced) | 12 |
| Venezia Mega Outlet | 90 | 0 (0%) | default | 9 |
| Viaport Asia Outlet | 53 | 0 (0%) | default | 10 |
| Watergarden İstanbul | 59 | 0 (0%) | default | 9 |
| Zorlu Center | 48 | 0 (0%) | 4 (sourced) | 12 |
| **Total** | **1323** | **83 (6%)** | | |

_Verification is ongoing — totals rise as agent reports merge._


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
