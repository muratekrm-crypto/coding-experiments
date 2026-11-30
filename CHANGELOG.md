# Changelog

All notable changes to this project. Dates are UTC.

## 0.2.0 — Phase 0, second pass — 2026-11-30

Every instruction of the brief was worked through again: what had failed was
retried, the registry was compiled a second time from scratch, and the
deliverables were checked against the brief line by line. See
`docs/PHASE0_REPORT.md` (§1.2 for what changed, §7.2 for what was wrong).

### Added

- **Terms of use.** A pipeline step that finds and reads each site's terms,
  legal, copyright and privacy pages and quotes the sentences about automated
  access and reuse; run for all 28 malls graded B or C. Result: no site grants
  permission to reuse a plan; one publishes terms of use at all.
- **Browser check for script-drawn sites.** Sites that are empty without
  scripts are opened in a headless browser, their plan and store-list links
  followed, plain-HTTP sites fetched directly. 35 malls, 43 pages; 39
  screenshots looked at, described and deleted.
- **Validator check 12, "fidelity".** The ground footprint must lie within 2 m
  of the venue's reference footprint, and every unit whose area the source
  lists must be within 5 % of it — the tolerances the brief gives for "1:1".
  A real venue without a reference footprint cannot be published. The
  database stores both and PostGIS repeats both comparisons.
- **Glyph coverage.** A mall pack is refused if a map label contains a
  character the app hosts no glyph for.
- **Accessibility tests.** axe-core (WCAG 2.0–2.2, levels A and AA) on every
  screen, panel and dialog, in both viewports: 22 tests.
- **A second DNS opinion** for web addresses that do not resolve, so that a
  dead domain is told apart from a site that does not answer from here.
- A second web-search round for the 35 malls that had been searched once or
  not at all.
- Registry: `terms_of_use` per mall; `website_attempts` in specific words;
  dated search rounds; earlier browser looks kept under `earlier`.
- `docs/PHASE0_REPORT.md` §10: the brief, instruction by instruction.

### Changed

- **Registry: 205 malls** (was 204). Grades: B 17 (was 12), C 10 (was 7), D
  55, E 14, not assessed 109 (was 119) — each with a specific reason and next
  step.
- The sample venue has its own route; the map engine loads with that page
  only, and the pack, the map worker and the label fonts are announced in the
  page head so that they download alongside the scripts. The map is given one
  floor at a time, and the 2.5D layer is added when first switched on.
- Phases are described as the brief defines them: Phase 1 is three pilot
  malls with pipeline, admin tools and the user app; offline packs are
  Phase 3.

### Fixed

- **Sample venue: no translated floor or gate names.** Demo AVM carried English floor names ("Ground floor") and gate
  names ("Gate 1") that a real mall would not have. They are gone: English now shows "Zemin Kat" and "Kapı 1",
  as the brief's own example does ("up to 2. Kat"). A second-language name is stored only when the mall posts one.

Mistakes of the first pass that the second pass uncovered.

- **Reviewed decisions drifted onto the wrong malls.** Wikipedia entries were
  referenced by position; the list gained a line and three decisions moved to
  the neighbouring entries. References are now built from district and name,
  and the build reports any decision whose record has disappeared.
- **A mall was graded B for a plugin, not a plan**: a map plugin's script on
  every page of a site that has no plan page. A general-purpose plugin now
  counts only on a plan page.
- **Two parked domains counted as working official sites**, and so as
  evidence that the mall is open. A site whose content was not read no longer
  counts as "answered".
- **"Did not answer" was written for domains that no longer exist.** Four
  kinds of failure are now kept apart: dead address, declines automated
  clients (including anti-bot challenges, which are never worked around),
  certificate does not validate, does not answer.
- **A store-list page one folder down was taken for a single store's page**;
  three malls were graded E for it.
- **A weaker second visit erased a stronger first one.** The earlier
  observation is now kept with its date and the revisit recorded beside it.
- **A real plan below a decorative banner was missed** (Nevçarşı, graded D;
  now B).
- **Floor buttons and the language switch failed WCAG 2.5.3**: their spoken
  name did not contain what they show.
- **The Phase 0 report misread the brief's phases** (see Changed).

### Known limitations

- **No row of the registry has been verified by a person**, and no real mall
  has a floor plan.
- OpenStreetMap data is still the planet dump of 2026-09-21: the main Overpass
  server and Geofabrik drop the connection from the build environment, the
  mirrors are older or silent, and the one extract that answers forbids
  automated downloads.
- İBB Açık Veri Portalı is unreachable by two routes.
- 109 malls are ungraded: 49 have no website that a search could find, 23
  have only dead addresses, 13 do not answer from here, 17 decline automated
  clients or have a broken certificate, 7 need another look.
- No permission has been requested from any operator.
- No mobile app, no admin/editor app, no backend API, no offline caching.
- Map-ready time in phone emulation is still above the 2 s target; nothing is
  measured on a real device. Accessibility has had an automated check, not an
  audit.
- IMDF output has not been run through an independent validator.

## 0.1.0 — Phase 0 — 2026-11-17

Phase 0 of the build brief: registry, pilot recommendation, architecture and
data model, a prototype on the fictional Demo AVM, blockers and questions.
See `docs/PHASE0_REPORT.md`.

### Added

**Collection**

- Polite HTTP client: honest User-Agent, robots.txt per RFC 9309 checked on
  every request and every redirect hop, per-host rate limit, every response
  checksummed in `data/sources/manifest.jsonl`.
- Source acquisition for OpenStreetMap and Wikidata (through QLever), the AYD
  directory and the Turkish Wikipedia list.

**Registry**

- Turkish-aware name normalisation, with test vectors shared by Python and
  TypeScript.
- Conservative record matching, district assignment from OSM boundaries,
  reviewed overrides, and review lists for everything left undecided.
- Survey of each mall's official website and data-availability grades A–E
  plus "?" (not assessed).
- A headless-browser check of ten floor-plan pages, and a file check that
  opens files named like floor plans to see what they are.
- Exports: `istanbul_malls.json` / `.csv`, `edge_cases.csv`, `coverage.json`,
  review lists, and the data dictionary in `data/registry/README.md`.

**Indoor data**

- IMDF 1.0.0 rules transcribed from the OGC specification; an archive reader.
- Validator with eleven checks (schema, polygons, overlaps, containment,
  anchors, connectors, entrances, network, orphans, provenance, shopping-centre
  guidance) and a command-line entry point that fails on blocking errors.
- Walking-network builder (visibility graph, doors, lifts, stairs, one-way
  escalators and travelators, ramps, steps) and the mall-pack builder.
- Demo AVM: a fictional venue generated by code — five mapped floors, one
  floor without a plan, one escalator of unknown direction, a sloped-site
  entrance with steps and a ramp.

**Apps**

- `@avm/core`: Turkish text handling, on-device search with synonyms and typo
  tolerance, A* routing with three profiles (fastest, step-free, avoid
  escalators), landmark-based instructions.
- Web app (Next.js, MapLibre GL JS, static export): discovery list and map,
  mall pages, indoor map with floor switcher, search and quick chips, place
  details, directions, start-point picking, parked-car note, list view,
  Turkish and English, high-contrast mode, problem reports.

**Database**

- PostGIS schema: IMDF features with sidecars, provenance, versions,
  georeferencing, directory reconciliation, surveys, reports, audit log.
- Publication rules as triggers and constraints, a loader for IMDF archives,
  and `db/tests/constraints.sql`, which attempts twenty forbidden operations.

**Project**

- CI workflow: pipeline tests and dataset validation, database rules, core
  tests, web build and end-to-end tests, dependency audit.
- `docs/ARCHITECTURE.md`, `DECISIONS.md`, `docs/PHASE0_REPORT.md`,
  `docs/FIELD_SURVEY_CHECKLIST.md`.

### Fixed

Mistakes caught during Phase 0. Listed because each one was a way for wrong
data to get in.

- **Grading took the wrong files for floor plans.** Store logos served from a
  folder named "katplanlari" and a road sketch named "kroki.jpg" counted as
  raster floor plans. Logo folders and thumbnail sizes are now ruled out, an
  ambiguous name counts only after the file has been opened, and the files
  behind every grade C were opened. Two malls moved from C to D.
- **Grading took other things for maps**: a logo SVG with 249 shapes counted
  as a vector plan, banner and icon images as raster plans, an embedded styled
  street map as an indoor map. Plans are now recognised by file name and by a
  list of indoor-map hosts, with a test for each case.
- **A store-list page that could not be counted was graded E** ("no
  directory"). It is now D with low confidence and a note to look at it.
- **Matching merged different places**: two arcades 36 m apart; malls sharing
  only a district name or a generic word; records pulled together through one
  that had no coordinates. The rules were tightened and a 2 km limit on a
  cluster's spread was added.
- **A robots.txt that failed to load was reported as "disallowed by
  robots.txt"**. It is now reported as unreachable, with the reason.
- **Notes by the build agent were stored under a field called
  `seen_by_a_person`.** Renamed to `screenshot_note`, with
  `screenshot_note_by` saying who looked.
- **Two Demo AVM tenants had names resembling real businesses.** Renamed; the
  sample notice now says shop names are invented.
- **Provenance used free text** for method and confidence. It is now a fixed
  vocabulary, checked by the validator and the database, with no value for
  "estimated".
- **The third routing profile was "stroller"**; the brief asks for "avoid
  escalators". Replaced.
- **A download from an OSM extract server was started before its robots.txt
  had been read**; the file disallows everything. The download was stopped
  and the partial file deleted; the robots check now runs inside the client,
  before every request.
- Demo AVM geometry: zero-width slivers from polygon arithmetic (now snapped
  to 1 mm), doors laid across corners, a wing disconnected by rounding after
  rotation.
- Web app: the map had zero height on first load; icon-only buttons had no
  accessible name on small screens.
- **The first build used old major versions** of Next.js (14), React (18),
  MapLibre GL JS (4) and Vitest (2); `npm audit` reported nine advisories, four
  of them critical. Upgraded to Next.js 16, React 19, MapLibre GL JS 6 and
  Vitest 5: `npm audit` reports none. MapLibre's worker is now a hashed,
  same-origin file, so the app needs no `blob:` worker permission.
- **The overview map asked for a font range the app does not host** (for a
  "★" label), a failed request on every visit. The star is now drawn as an
  image, and a test fails on any failed or third-party request on any page.
- **The mall count on the home page included the sample venue** ("205 AVM").
  It now counts real malls only.

### Known limitations

- **No row of the registry has been verified by a person**, and no real mall
  has a floor plan.
- OpenStreetMap data is the planet dump of 2026-09-21.
- 119 malls are ungraded: 48 have no known website, 42 sites did not answer
  from the build environment, the rest need a browser or a person.
- No terms of use were reviewed; no permission has been requested.
- No mobile app, no admin/editor app, no backend API, no offline caching.
- Performance targets are not verified on a real device; accessibility has
  had no audit.
- IMDF output has not been run through an independent validator.
