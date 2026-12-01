# Changelog

All notable changes to this project. Dates are UTC.

## 0.2.0 — Phase 0, second pass — 2026-11-30 and 2026-12-01

Every instruction of the brief was worked through again: what had failed was
retried, the registry was compiled a second time from scratch, and the
deliverables were checked against the brief line by line. The prototype was
checked twice by an agent other than its author. See `docs/PHASE0_REPORT.md`
(§1.2 for what changed, §4.1 and §4.2 for the two checks, §7.2 for what was
wrong).

### Added

- **Published emergency exits**, as the brief asks: shown only where the mall
  publishes them, never routed. A record of its own in the sidecar and the
  database, refused if it coincides with an opening or does not say where it
  is published; a place without network nodes in the pack; a pictogram, a
  list entry and a legend line in the app, and no directions. Two on the
  sample venue (D-031).
- **268 end-to-end tests** for what the two independent checks found — 170
  for the first, 98 for the second — (347 in all), and 64 more unit tests in
  the core package (210 in all).
- **A family restroom on the sample venue** ("Aile WC", ground floor): the
  brief names the type and the sample had none. Units 177.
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

### Fixed after an independent check of the prototype

An agent that had seen neither the tests nor the report clicked through the
prototype against the brief and found 22 defects. What was done about each is
in `docs/PHASE0_REPORT.md` §4.1; the same agent then checked the result.

- **Privacy: nothing is fetched ahead of a click.** With "Yakınımda" on, and
  while typing a search, the list fetched the pages of the malls scrolling
  into view — the nearest ones first — so a server could have inferred where
  the visitor is, while the screen said the location is never sent. Link
  prefetching is off; tests fail on any request made by "Yakınımda", typing,
  hovering or focusing (D-032).
- **The stroller route no longer takes stairs.** "Avoid escalators (for
  strollers)" left out escalators only; it now leaves out stairs and steps as
  well, and says under the options what each one uses (D-029).
- **Search.** Category and facility names the app shows are searchable in
  both languages (17 English and 8 Turkish ones found nothing); typing errors
  are forgiven in facility and category words too; short words no longer
  match loosely ("kapı" found toilets, "park" a delicatessen); Enter opens the
  first row shown; stores on a floor without a plan are found and marked as
  not on the map (D-033).
- **Instructions.** No "turn back" for the last metres into a lift, no steps
  shorter than 3 m, stairs and escalators called by their names, "Take the
  Glass lift", and "Zaten buradasınız" for a route from a place to itself.
- **Names posted by the mall are not translated.** The sample venue carried
  English floor names ("Ground floor") and gate names ("Gate 1"); English now
  shows "Zemin Kat" and "Kapı 1", as the brief's own example does (D-030).
- **Small and short screens.** The results and route panel no longer shrinks
  to a strip when a phone is held sideways, at 200 % zoom or at 320 px; all
  floors stay in reach with a panel open; previous / next stay beside the
  step they lead to; no sideways scrolling down to 320 px or with text
  enlarged to 200 %; filters on the mall list wrap instead of running off.
- **Keyboard.** Visible focus on the map; results directly after the search
  field in the Tab order; focus kept when a route starts or closes; Escape
  closes pick mode, route, place and results in turn; dialogs are native
  modal dialogs; the route options are a real radio group.
- **Starting point.** A tap in a shop starts at that shop's door; a tap
  outside the building, in a closed room or on a floor without a plan is
  refused with a message; picking can be cancelled; a start set by link or by
  "Buradan başla" is shown, with a marker, before any destination is chosen; a
  link that names something that does not exist says so.
- **Never colour alone.** Every store carries its category pictogram on the
  map, also in high contrast; the escalator of unknown direction has a "?"
  mark; grade letters on the mall list and map reach 4.5 : 1.
- **Missing shown as missing.** Phone, website and hours in place details;
  hours, parking and transit on mall pages; the malls without coordinates on
  the overview map; distance for them under "Yakınımda".
- **Languages.** Map controls, page titles and the not-found page follow the
  language; every page has its own title; registry sentences are marked as
  English for screen readers and the Turkish page says so.
- **Reporting a problem.** An empty report is refused; the photo can come
  from the camera or the gallery and a reduced copy is kept; a report can be
  about the mall or a floor; "Bildirimlerim" lists what is stored on the
  device. The thanks no longer claims a review queue that does not exist yet.
- **Map.** Switching language or contrast keeps the camera, the tilt, the
  floor and the route, and works without a signal; kiosks and parking zones
  answer a tap anywhere on them; a floor without a plan never shows another
  floor's drawing.
- **Privacy notice and attribution.** The notice says what the prototype does
  and lists what only the operator can supply; the OpenStreetMap credit is a
  link to the licence wherever its data is shown.

### Fixed after the same check was run again (2026-12-01)

The agent that found the 22 defects checked the fixed build: 15 fixed, 7
fixed in part, and seven new defects — two of them caused by the fixes.
`docs/PHASE0_REPORT.md` §4.2 has its verdict on each. All seven are fixed;
the fixes have 49 tests, 41 of which fail on the build it checked.

- **Keyboard focus on the buttons over the indoor map.** Their own shadow
  replaced the shadow the focus ring was drawn with, so the eight buttons
  showed no focus at all. The ring is an outline now, on every control
  (D-037).
- **The overview map on a phone.** Its legend covered two fifths of the map
  and nine marks in ten. It is closed on a phone and opens on request; the
  page heading gives its line to the map.
- **The report form on a narrow screen** was cut off at the edge of its
  dialog, send button included. Forms now shrink with their dialog.
- **The mall list page was 26,000 px tall** on a wide screen: 205 hidden
  screen-reader texts were positioned against the page. They are anchored
  in their controls, and a link that appears on focus takes the keyboard
  from the list straight to the map.
- **"Yol tarifi al" was below the visible panel on a phone.** The route
  buttons stand directly under the name of the place.
- **Text at 200 %.** The tools over the map form a second column instead of
  running into the zoom buttons; on a phone the page scrolls as a whole when
  its bars would keep more than a third of the screen; icons grow with the
  text; the list of starting points no longer widens the page. Tested with
  the browser's own text-size setting as well as by emulation (D-035).
- **A phone held sideways** shows the map and the panel side by side (from
  640 px width), so the map stays on screen while a route's steps are
  followed. On a tall phone the map keeps about a third of the screen when a
  panel is open (253 px on an 844 px screen; it was 192 px).
- **Search results on a small phone** hung over the floor bar and half the
  map; the screen scrolls instead.
- **A floor named in a search** ("wc 2. kat", "acil çıkış 1. kat") is
  understood (D-036). **The mall list forgives a slip of the finger**
  ("kanyn") and says that the matches are close ones.
- **Right to left**, the overview map's buttons no longer sit on its credit.
- A parking record written by hand into the browser's storage can no longer
  put an emergency exit into the list of starting points.
- English says "Örnek Sokak (vehicles)" for where the sample car-park
  entrance opens to; two regions of the mall list page no longer share the
  name "Harita".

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
- Map-ready time in phone emulation is about 3 s, still above the 2 s
  target; nothing is measured on a real device. Accessibility has had an
  automated check and two independent click-throughs, not an audit: no screen
  reader was used.
- The fixes made after the second independent check have their own tests but
  have not been checked a third time by the independent agent.
- A route's destination must be a place; only its start can be any tapped
  point. A stored choice of English paints Turkish for a moment before it
  switches. A 568 × 320 screen is too narrow for the side-by-side layout.
- No offline packs (the brief's Phase 3) and no QR scanner inside the web
  app: a QR code at a partner mall holds a link that the phone's camera opens.
- Evidence sentences on real-mall pages are English only.
- The privacy notice is a draft until the operator is named.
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
