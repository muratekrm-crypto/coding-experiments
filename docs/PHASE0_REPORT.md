# Phase 0 report

Date: 2026-11-17 · Status: **complete, waiting for your approval before Phase 1**

## 1. Summary

Phase 0 asked for five things. All five are delivered; none of the content
about real malls has been verified by a person yet, and this report says so
wherever it matters.

| Deliverable | Where | State |
|---|---|---|
| Mall registry (CSV/JSON) with data-availability grades | `data/registry/` | 204 malls from four sources. Machine-compiled; **0 rows human-verified**. 119 could not be graded and say so |
| 3 recommended pilot malls | §3 | İstinyePark, Kanyon, Watergarden — each needs the operator's permission first |
| Architecture and data-model document | `docs/ARCHITECTURE.md`, `db/schema.sql` | Written; the schema runs on PostgreSQL 16 / PostGIS 3.4 and its rules are tested |
| Clickable prototype on the fictional Demo AVM only | `apps/web` | Works in a browser, Turkish and English; 53 end-to-end tests pass. No mobile build |
| Blockers and questions | §8 | 12 items; four need an answer before Phase 1 can start |

No real mall has a floor plan, store position or facility in this repository.
Every real mall is shown in the app as "Kat planı hazırlanıyor / Floor plan in
progress" and "Doğrulanmadı / Not verified".

## 2. The registry

### 2.1 How it was compiled

1. **OpenStreetMap** — every object tagged `shop=mall` inside the İstanbul
   boundary (318), plus the 39 district boundaries.
2. **Wikidata** — items that are shopping centres located in İstanbul (374, of
   which 285 turned out to be historic arcades and hans).
3. **AYD** (the shopping-centre association) — its public directory of malls
   in operation: 126 in İstanbul.
4. **Turkish Wikipedia** — its list of İstanbul malls (113 entries), used only
   as leads.
5. Records were matched conservatively (DECISIONS.md D-007) and assigned to a
   district by testing the OSM position against the district boundaries.
6. Each mall's official website was surveyed with robots.txt respected: does
   it publish a floor plan, in what form, and a store directory?
7. For ten malls the floor-plan page was opened in a headless browser, and
   sixteen files named like floor plans were opened to see what they are.

Everything fetched is logged with URL, time and checksum in
`data/sources/manifest.jsonl` (670 requests to 145 hosts; at most 23 to any
one mall site).

### 2.2 What it contains

| | |
|---|---|
| Malls | **204** |
| Evidence that the mall exists | corroborated by two sources 128 · single source 68 · lead only 8 |
| Status | open, medium confidence 97 · open, low 41 · unknown 59 · closed (lead) 5 · renamed (lead) 2 |
| Side | Avrupa 125 · Anadolu 62 · district unknown 17 |
| With a position (from OSM) | 153 — the other 51 have no OSM object |
| With an OSM footprint | 144 |
| Districts with no mall found | Adalar, Esenler, Çatalca, Şile |

### 2.3 Data-availability grades

| Grade | Meaning | Malls |
|---|---|---|
| A | Operator CAD / BIM / IMDF in hand | 0 |
| B | Official vector or interactive map | 12 |
| C | Official raster floor plan | 7 |
| D | Store directory only | 52 |
| E | Site read; no plan, no directory | 14 |
| ? | Not assessed | **119** |

**Grade B (12).** İstinyePark (Poilabs) · Kanyon, Forum İstanbul, Mall of
İstanbul, Metropol İstanbul, Watergarden (all Mallframe) · Terminal Kadıköy
(inMapper) · Tersane İstanbul (Mappedin) · Carousel, Atlaspark (Image Map Pro)
· Perpa, Wedding World / Kuyumcukent (Mapplic).

**Grade C (7).** Airport AVM · Anatolium Marmara · Ataköy Galleria · Buyaka ·
Güngören Park · Metrocity · Ömür Plaza.

**Why 119 are not assessed.** No official website in any source (48); the
listed site did not answer from the build environment (42); the site refuses
automated clients (8); the plan or the whole site is drawn by script (14);
every listed address is dead (5); the site does not name the mall (2). A site
that could not be read is never graded E — that would be a guess.

### 2.4 What you should know before relying on it

- **Nothing is human-verified.** Names, districts, statuses and grades are
  what the sources say, merged by rules. `last_verified` is empty on every
  row.
- **The OSM data is two months old** (planet dump of 2026-09-21), because
  fresher OSM sources were unreachable from the build environment.
- **Grades were corrected once by looking.** Opening the sixteen candidate
  files showed that three were a decorative illustration and one a road
  sketch (two malls regraded from C to D), and that two malls publish oblique
  3-D views that cannot be georeferenced (flagged). Files that were not
  opened may hide similar surprises.
- **"Looked at" means by the AI agent that built the registry**, not by a
  person. Such notes are labelled and never count as verification
  (DECISIONS.md D-019).
- **Grade B is uneven.** Mallframe, Poilabs, inMapper and Mappedin are
  unit-level maps. Image Map Pro and Mapplic are clickable areas over a
  drawing; the one that was looked at (Carousel) is a schematic.
- **Probably incomplete.** 103 OSM points tagged `shop=mall` with no second
  source were left out, and four districts have no entry. Some of those points
  may well be real small malls; nobody has checked.
- **Probably a few duplicates.** 8 record pairs are undecided
  (`review/undecided_matches.json`); "City's İstanbul" and "Kozyatağı
  Carrefour" may be one mall under two names.
- **No site's terms of use were reviewed.** The survey recorded what sites
  show. Using a plan as a tracing reference needs permission, per mall.

### 2.5 Edge cases for your decision

83 malls carry at least one hint that they may not be a "mall" in the app's
sense. `data/registry/edge_cases.csv` lists each with the reason and empty
`decision` columns. The types, with a suggested default:

| Type | Malls | Examples | Suggested default |
|---|---|---|---|
| Çarşı / bazaar / market | 24 | Büyük Beşiktaş Çarşısı, Bahçeşehir site markets | Decide case by case: include enclosed multi-tenant buildings; leave neighbourhood site markets out |
| Outlet centre | 18 | 212 Outlet, Colony Outlet | Include |
| Retailer-anchored | 13 | CarrefourSA entries, Bauhaus AVM, Koçtaş AVM | Include only where there are other tenants; a single store is not a mall |
| Mixed-use (residence / office / plaza) | 11 | Buyaka, Ömür Plaza | Include the retail floors only |
| Marina, port, terminal, airport | 8 | Terminal Kadıköy, Ataköy Marina Park, Tuzla Port | Include where there is a tenant mix and public access |
| Single-trade centre | 6 | Addres İstanbul, Wedding World | Include, labelled by trade |
| Open-air / street retail | 4 | Bulvar 216, First Avenue | Include; outdoor walkways are routable |
| Han / business centre | 3 | Perpa, Atirus | Probably leave out: wholesale and offices |
| Pasaj / arcade | 2 | Atlas Pasajı | Decide together with the 285 historic arcades |
| Entertainment complex | 1 | Vialand | Include the retail part |

Separately: **285 historic arcades, hans and bazaars** from Wikidata are not
in the registry (`review/wikidata_arcades_and_hans.csv`). Including them
would more than double the list and is a different product (heritage
buildings, mostly without operators or plans).

### 2.6 Status leads

Nineteen malls carry a lead from news items or list notes — pointers for a
person to check, each with its URL in the registry. The ones that change
whether a mall should be listed: Prestige Mall (reported closed, August
2025), Profilo (reported closed, being redeveloped), Colony Outlet (reported
closed around 2008–09), Grandhaus and Town Center (list note "kapatıldı"),
Sapphire (retail reportedly converted to offices), Demirören İstiklal
(reportedly renamed "İstiklal AVM"), Kozyatağı Carrefour (reportedly
rebranded "City's İstanbul"), Carrefour Haramidere (demolition reportedly
planned). **None is confirmed.**

## 3. Recommended pilot malls

Chosen to cover different hard cases with the best public evidence, on both
sides of the Bosphorus. **Each needs permission from the operator before any
plan is traced**; what is listed here is only what the public website shows.

### 3.1 İstinyePark — Sarıyer (Avrupa)

| | |
|---|---|
| Official map | Interactive, by Poilabs (`webnav.poilabs.com`, embedded in `istinyepark.com.tr/guide`). A rendered screenshot showed a unit-level plan with store names, facility symbols and a floor selector |
| Directory | `istinyepark.com.tr/stores`: 269 store links; floors are listed (275 floor mentions on the page) |
| Floor words on the site | "zemin kat", "1 kat", "2 kat", "3 kat", "p1" — a hint, not a verified floor list |
| OpenStreetMap | Building footprint `way/163625174` (about 40,800 m²); 48 shops mapped inside |
| Existence | Official website, AYD, OSM, Wikidata. Opened 2007 (AYD, Wikidata) |

**Why.** The largest directory with floors among the candidates, a clean OSM
footprint to georeference against, and 48 OSM shops as an independent
cross-check. A good first mall: it exercises the whole pipeline at full size
without unusual geometry.

### 3.2 Kanyon — Şişli (Avrupa)

| | |
|---|---|
| Official map | Interactive SVG, by Mallframe. 567 shapes and 154 text labels; the screenshot showed a unit-level plan with lift, escalator and WC symbols and a floor selector reading −1, 0, 1, 2 |
| Directory | `kanyon.com.tr/markalar`: 172 store links; floors are listed (143 floor mentions on the page) |
| Floor words on the site | "1 kat", "2 kat", "p1", "p2" |
| OpenStreetMap | `way/152274167` (about 25,400 m²), a named outline not tagged as a mall; no shops or indoor features counted inside it |
| Existence | Official website, AYD, OSM, Wikidata. Opened 2006 (AYD, Wikidata) |

**Why.** The plan seen in the screenshot has curved outlines — the hard
geometric case the brief warns about (curved walls, atriums). OSM gives
little help, so it tests the pipeline when the operator's plan is the only
source. Two other
malls stand within 350 m (ÖzdilekPark about 95 m, Metrocity about 340 m, by
registry positions), which tests the discovery map where malls cluster.

### 3.3 Watergarden — Ataşehir (Anadolu)

| | |
|---|---|
| Official map | Interactive SVG, by Mallframe. 405 shapes; the floor selector read 2, 1, 0, "Cadde Katı", B1, "P3 Otopark", and the plan includes outdoor areas |
| Directory | `watergarden.com.tr/magazalar`: 93 store links |
| OpenStreetMap | Building relation `relation/15745066` (about 26,600 m²); 13 level-tagged objects and 19 shops inside |
| Existence | Official website, AYD, OSM. Opened 2016 (AYD) |

**Why.** Anatolian side; outdoor and indoor areas on one plan; and floor names
that do not fit a simple numbering ("Cadde Katı" beside 0 and B1) — exactly
what the level model (ordinal plus the mall's own label) has to get right.
The smallest of the three, so a good second or third.

### 3.4 Why these three together, and alternates

- **One vendor conversation may unlock several malls.** Mallframe serves
  five of the twelve grade-B malls (Kanyon, Watergarden, Forum İstanbul, Mall
  of İstanbul, Metropol İstanbul).
- **Alternate — Forum İstanbul** (Bayrampaşa): Mallframe map with 811 shapes;
  OSM footprint of about 64,100 m² with 43 shops and 3 toilets mapped.
- **Alternate — a raster-only mall,** to prove the trace-from-image workflow:
  **Metrocity** (Şişli) publishes plans with unit numbers, facility symbols
  and floor tabs; **Airport AVM** (Bakırköy) publishes stylised plans.
- **Alternate — Akasya** (Üsküdar) has the richest indoor data in OSM of any
  İstanbul mall (73 level-tagged objects, 64 shops, 8 escalator or travelator
  objects, 2 lifts), which would make an OSM-first pilot possible. Its
  official site did not answer from the build environment, so it is ungraded.

**Suggested order:** whichever operator answers first. On technical grounds
alone: İstinyePark, then Kanyon, then Watergarden.

## 4. The prototype

`apps/web` — open `/avm/demo-avm/`. It runs entirely on **Demo AVM**, a
fictional venue generated by code, placed in the Sea of Marmara, with invented
shop names and a "sample data" banner on every screen.

What you can click through: mall list and map with search and filters; the
indoor map with a floor switcher using the mall's own floor names; search in
Turkish or English with typo tolerance and quick chips (WC, ATM, lift,
escalator, exit, parking, prayer room, baby care); place details; directions
across floors with three profiles (fastest, step-free, avoid escalators) and
landmark-based steps; starting from an entrance, a tapped point or a link;
remembering where the car is parked; a list view as an alternative to the
map; high-contrast mode; reporting a problem.

Honesty features you can see working on the sample data:

- **A floor without a plan** ("Teras") is listed with "Kat planı
  hazırlanıyor" and its three unplaced directory entries, with no geometry.
- **An escalator of unknown direction** (K2) is drawn, labelled "Yön
  doğrulanmadı", and no route uses it.
- **An entrance behind steps** (Kapı 4) has a ramp beside it: the fastest
  route takes the steps, the step-free route takes the ramp.
- **Every real mall page** shows its sources and "Doğrulanmadı", and no map.

Demo AVM has 5 mapped floors, 176 units, 73 tenants, 5 entrances and 19
connectors (4 lifts, 3 stairs, 8 escalators, 2 travelators, a ramp and a flight
of steps). Its curved façade, angled wing and elliptical atrium are
there to exercise the hard geometric cases.

## 5. Verified and not verified

| Claim | State |
|---|---|
| The registry's 204 malls exist and are named correctly | **Not verified.** Sourced, with every source cited per row |
| Districts | Computed from OSM positions and OSM boundaries for 153 malls; from addresses for the rest; 17 unknown. Not checked by a person |
| Open / closed status | "Open, medium" means the mall's own site answered on 2026-11-17. Closures are leads only |
| Grades B and C | Machine-assessed. The AI agent also looked at a rendered screenshot for 4 of the B malls and at the plan files of all 7 C malls, and counted the shapes of the rendered map for 6 more B malls. Not human-verified |
| Pilot malls publish what §3 says | Observed on 2026-11-17 on the public sites. Counts are machine counts |
| Demo AVM dataset is internally consistent | **Verified by test:** 0 blocking errors in 11 checks; every public place reachable from every entrance, also step-free |
| The validator catches defects | **Verified by test:** 21 deliberate defects, each caught |
| The database enforces the publication rules | **Verified by test** on PostgreSQL 16.15 / PostGIS 3.4.2: 20 forbidden operations refused |
| Routing honours direction, profiles and unknowns | **Verified by test** (Python network tests and TypeScript routing tests) |
| Turkish search (İ/ı, accents, typos, synonyms) | **Verified by test**; Python and TypeScript agree on shared vectors |
| IMDF validity | Checked against rules transcribed from the OGC specification. **Not** run through an independent IMDF validator |
| Performance targets (< 2 s interactive, 60 fps) | **Not met in emulation, not measured on a device.** About 3 s until the map is ready with 4× CPU slowdown and a 9 Mbit/s link (five runs: 2.9–3.3 s); about 35 frames per second with software rendering, which says little about a phone's GPU |
| Accessibility (WCAG 2.2 AA) | Designed for and partly tested (accessible names, list-view alternative, contrast mode). **No audit** |
| Works offline | Not implemented. The app is static and each mall is one file, but there is no service worker yet |
| Turkish and English | Every interface string exists in both. The evidence sentences that come from the registry ("official website answered on …") are English only |

## 6. Tests

All run on 2026-11-17 in the build environment.

| Suite | Result |
|---|---|
| Pipeline unit tests (`pytest`) | **104 passed** — Turkish normalisation 54, robots.txt 8, grading 13, validator 22, routing network 7 |
| Demo AVM validation | **publishable**: 0 errors, 1 warning (the escalator of unknown direction — intended) |
| Database (`db/tests/run.sh`) | **passed**: 20 refusals and 11 state checks |
| Core package (`vitest`) | **146 passed**; type-check clean |
| Web app type-check and production build | clean; 209 static pages |
| End-to-end (`playwright`), desktop and mobile viewport | **53 passed**, including 3 visual snapshots of rendered floors and a check that no page makes a failed or third-party request |
| Continuous integration on GitHub | **passed**: run 1 of the CI workflow, all four jobs (the run made before the dependency upgrade; the result of the latest run is in the delivery message) |
| `npm audit` | **0 advisories** after upgrading Next.js, React, MapLibre GL JS and Vitest to their current major versions |

Not tested: the mobile app (not built); real devices; screen readers.

## 7. What failed or could not be done

| What | Consequence |
|---|---|
| İBB Açık Veri Portalı (`data.ibb.gov.tr`) reset every connection | Not used. It may hold official data worth having |
| Overpass API and Geofabrik unreachable; the French OSM extract server forbids robots | OSM read through QLever instead: data dated 2026-09-21 |
| 42 mall websites did not answer from the build environment | Ungraded. Many probably answer from a network in Türkiye |
| 8 sites refuse automated clients | Ungraded. A person must look |
| The web-search budget ran out during the website search | Six malls were never searched and several got a single query |
| No mobile toolchain | No React Native app |
| No real device | Performance targets unverified |
| Terms of use not reviewed per site | No plan may be used until they are, and permission is asked |

Mistakes found and fixed along the way are in `CHANGELOG.md` ("Fixed"). The
ones that matter for trust: the first grading pass took store logos in a
folder named "katplanlari" and a road sketch for floor plans; two sample
tenants had names resembling real businesses and were renamed.

## 8. Blockers and questions for you

**Needed before Phase 1 can start**

1. **Which pilot mall, and who asks for permission?** Phase 1 needs one mall
   whose operator agrees — ideally providing CAD or IMDF, otherwise allowing
   its published plan to be traced. I can draft the request (Turkish and
   English) for you to send to the operators, to Mallframe/Poilabs, and to
   AYD. Do you already have a contact at any of them?
2. **Who verifies on site?** Escalator directions, gate names and restroom
   doors cannot be established remotely. Phase 1 needs a person in the mall
   with `docs/FIELD_SURVEY_CHECKLIST.md`.
3. **Edge-case policy** (§2.5): approve the suggested defaults or change them,
   and decide whether the 285 historic arcades belong in the product.
4. **Operator identity.** A name and contact for the crawler's User-Agent
   and for the KVKK notice (who the data controller is). I have deliberately
   put neither into any request or file.

**Decisions with a sensible default — say so if you disagree**

5. **Basemap.** Default: self-hosted OSM vector tiles (Protomaps), no
   third-party requests.
6. **Mobile.** Default: React Native (Expo) in Phase 2, where the brief
   schedules the user apps, reusing `@avm/core`. It needs a build machine
   with the iOS/Android toolchains, or your own.
7. **Hosting.** Default for Phase 1: one PostgreSQL/PostGIS instance, an
   object store for packs and for the private source vault, static hosting
   for the app. Any provider preference, or a requirement to host in Türkiye?
8. **Repository.** This lives in `coding-experiments`. Should the project move
   to its own repository? If it becomes public, the registry must carry the
   ODbL notice (it does) and AYD should be asked first.
9. **Closed malls.** Default: keep them in the registry marked closed, hide
   them in the app.
10. **First right-to-left language.** The layout is ready. Default: Arabic.

**Things you could unblock**

11. **A run from a network in Türkiye** would probably grade most of the 42
    unreachable sites and reach the İBB portal. Alternatively, send me any
    list or dataset you have.
12. **Any data you already hold** — a CAD file, a leasing plan, a contact —
    changes the pilot choice. Grade A beats everything in §3.

## 9. Proposed Phase 1

For one pilot mall, end to end, once permission is in hand:

1. Importers: DXF, IFC and IMDF from the operator; or the georeferencing and
   tracing tools if the source is a published plan.
2. The editor (admin web app): source overlay, snapping, level alignment by
   shared structural points, connectors, directory reconciliation.
3. Review workflow on the database rules that already exist: validation
   dashboard, per-floor sign-off, publish, diff, rollback.
4. Field survey with the checklist; corrections fed back; publish version 1.
5. Weekly directory diff into a review queue.

Nothing in Phase 1 will be started until you approve this report.
