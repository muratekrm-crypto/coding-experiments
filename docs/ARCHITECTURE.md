# Architecture and data model

Status: Phase 0 (second pass, 2026-11-30). Sections marked **built** exist in
this repository and are tested; sections marked **planned** are the design for
Phases 1–3, which are the brief's: Phase 1 is the pilot on three malls, end to
end (pipeline, admin tools and the user app); Phase 2 is scale; Phase 3 is
hardening (offline packs, accessibility audit, performance tuning, store-ready
builds, partner portal).

## 1. What the architecture is for

Accuracy is the product. The system is built so that a wrong map is hard to
publish and an honest gap is easy to show:

| Rule | How the system enforces it |
|---|---|
| Nothing about a real mall is invented | Geometry enters only through an importer (partner CAD/IFC/IMDF), a georeferenced trace of an official plan, OpenStreetMap, or a field survey. There is no code path that draws a real mall by hand without a source file attached. |
| Every feature has provenance | `provenance.json` / `feature_provenance` holds source, retrieval date, method, verifier, confidence and last-verified date per feature id. The method comes from a fixed list that has no entry for "estimated" or "from memory". The validator and the database both block publication if any record is missing. |
| Unverified is shown as unverified | Every place in a mall pack carries `prov.status` (`verified`, `unverified`, `sample`). The app renders it; it has no default of "verified". |
| Unknown is not guessed | An escalator of unknown direction has no relationship, so no route can use it. A floor without a plan exists as a label with `plan_status: in_progress` and no geometry. A mall without a plan is listed with "Kat planı hazırlanıyor". |
| Blocking errors stop publication | The pack builder refuses to build from an archive with validation errors. The database refuses to publish a version that has blocking errors, a feature without provenance, or a floor nobody has signed off, and freezes a version once it is published. |
| The shape matches the building | The validator blocks an outline more than 2 m from the venue's reference footprint, a real venue that has no reference footprint, and a unit whose area is more than 5 % off the area its source lists. |
| Names are shown exactly | Brand and floor names are stored once, as their source writes them, and never translated. A mall pack is refused if any map label contains a character the app has no glyph for, because the map would draw the name with the character missing. |
| Demo data cannot be mistaken for real | The only venue with geometry in Phase 0 is fictional, placed in the Sea of Marmara, and flagged `sample_data` in its dataset; the flag drives a banner on every screen. Synthetic features are rejected in any venue without the flag, and a flagged venue can contain nothing else. |

## 2. System overview

```mermaid
flowchart LR
  subgraph Sources
    P[Operator CAD / IFC / IMDF]
    O[Official plans and directories]
    M[OpenStreetMap]
    F[Field surveys]
    U[User reports]
  end
  subgraph Pipeline["Pipeline (Python)"]
    V[(Source vault<br/>checksummed, immutable)]
    G[Georeference<br/>RMS ≤ 1 m]
    D[Digitise to IMDF]
    R[Reconcile directory]
    X{{Validate}}
    K[Build mall pack<br/>and tiles]
  end
  subgraph Store
    DB[(PostgreSQL / PostGIS<br/>IMDF + sidecars<br/>versioned)]
    OBJ[(Object storage)]
  end
  subgraph Apps
    A[Admin / editor web]
    W[User web app]
    N[User mobile app]
  end
  P --> V
  O --> V
  M --> V
  F --> V
  V --> G --> D --> R --> X
  X -- blocking errors --> D
  X -- pass + human sign-off --> DB
  DB --> K --> OBJ
  OBJ --> W
  OBJ --> N
  A <--> DB
  U --> A
```

The user apps never talk to the database for map content. They download a
**mall pack** (and, at scale, vector tiles) from object storage, so the map,
search and routing all work offline.

## 3. Repository layout

```
pipeline/            Python: acquisition, registry, IMDF validation, network, packs
  avm_pipeline/
    fetch.py, robots.py, vault.py     polite HTTP + immutable source vault   (built)
    textnorm.py                        Turkish-aware normalisation            (built)
    sources/                           OSM, Wikidata, AYD, Wikipedia          (built)
    registry/                          merge, website survey, terms of use,   (built)
                                       browser check, grades, export
    imdf/                              IMDF schema, archive reader, validator (built)
    network/                           walking-network builder                (built)
    pack/                              mall-pack builder                      (built)
    db/                                IMDF archive → SQL loader              (built)
    demo/                              the fictional Demo AVM                 (built)
packages/core/       TypeScript shared by web and mobile                      (built)
  src/text/          Turkish casing, folding, suffixes
  src/search/        on-device search with synonyms and typo tolerance
  src/routing/       A*, profiles, landmark instructions
apps/web/            Next.js + MapLibre GL JS user app (static export)        (built: prototype)
apps/mobile/         React Native (Expo) + maplibre-react-native              (planned, Phase 1)
apps/admin/          Next.js editor, review and field-survey capture          (planned, Phase 1;
                                                                               partner portal Phase 3)
db/schema.sql        PostGIS schema with publication rules as triggers        (built)
db/tests/            loads the sample dataset, then attempts each forbidden   (built)
                     operation and expects a refusal
data/
  registry/          the mall registry and its review lists
  demo-avm/          the sample IMDF archive with sidecars
  sources/           manifest of every fetched source (checksums, dates)
  vault/             raw source files — git-ignored, never redistributed
docs/                this document, the Phase 0 report, the field checklist
```

## 4. Data pipeline

| Step | What happens | Phase 0 state |
|---|---|---|
| 1 Registry | Compile every mall from several sources; match records; assign district; grade data availability | **Built.** `data/registry/istanbul_malls.{json,csv}` |
| 2 Acquire | Store each raw file once, by SHA-256, with URL and retrieval time | **Built** for web and API sources. Partner uploads: planned |
| 3 Georeference | Align each plan to the footprint with ≥ 4 control points; report RMS; reject > 1 m; reuse structural points on every floor | **Planned.** Schema ready (`georeference`, `control_point`) |
| 4 Digitise | Units, walkways, voids, openings, fixtures, amenities, connectors as IMDF | **Planned** for real malls. Importers for DXF (ezdxf), IFC (IfcOpenShell) and IMDF are Phase 1 |
| 5 Reconcile | Match directory entries to units by floor and unit number; flag the rest | **Planned.** Matching primitives built (`textnorm.py`); schema ready |
| 6 Validate | Twelve automated checks; errors block publication | **Built.** `python -m avm_pipeline.imdf.validate <venue>` |
| 7 Review and publish | Human sign-off per floor; immutable versions with diff and rollback | **Rules built and tested in the database** (`dataset_version`, `level_sign_off`, triggers). The review screens are planned |
| 8 Keep fresh | Weekly directory diff into a review queue; "last verified" per mall | **Planned.** The website survey is the starting point; run twice so far, thirteen days apart (one pilot mall's store list changed by two entries in that time) |

### 4.1 Polite collection (built)

All outbound requests go through `PoliteClient`:

- an honest User-Agent that names the project and never imitates a browser;
- robots.txt evaluated per RFC 9309 (wildcards, longest match, and "unreachable
  means disallowed") for every web page **and every redirect hop**;
- at least 2 s between requests to one host, more if the site asks;
- every response checksummed and logged in `data/sources/manifest.jsonl`.

Floor-plan files are not retained in Phase 0: when one is inspected, only its
checksum and shape counts are kept (`retained: false`).

**Terms of use** (`registry/terms.py`). For every site whose plan might be
used, the home page and its terms, legal, copyright and privacy pages are read
and the sentences about automated access and about reuse are quoted for a
person to check. It is a reading aid, labelled as such, not a legal opinion.

**When a site cannot be read**, the survey says which of four things happened,
because each calls for something different: a dead address (no DNS record —
confirmed with a public resolver — or a parked page); a site that declines
automated clients (robots.txt, HTTP 403 or an anti-bot challenge, which is
never worked around); a certificate that does not validate; a host that exists
but does not answer. A later visit that reads less than an earlier one does not
replace it.

**Pages drawn by script** (`registry/browser_check.py`,
`tools/browser_check.mjs`) are opened in a headless browser after the same
robots.txt check, with the same User-Agent. What the browser shows changes a
grade only once the screenshot has been looked at and described; screenshots
are deleted afterwards.

### 4.2 Registry matching (built)

Records from OSM, Wikidata, AYD and Wikipedia are merged conservatively
(`registry/match.py`). Evidence, strongest first: an explicit OSM↔Wikidata
link; the same official website host; the same normalised name supported by
distance or district; a similar name at the same position. Names made only of
place or generic words ("Güngören Park", "City Center") need the district or
position to agree. A cluster may not span more than 2 km, so a record without
coordinates cannot join two different malls. What the matcher will not decide
goes to `review/undecided_matches.json`, and human decisions are recorded with
their reason in `data/registry/overrides.json`. A decision names source
records by a reference that does not depend on their position in a list, and
the build reports any decision whose record has disappeared.

### 4.3 Validation (built)

| # | Check | Blocking |
|---|---|---|
| 1 | IMDF structure: geometry types, property keys, category enumerations, references | yes |
| 2 | Closed, valid, non-empty polygons; display points inside their feature | yes |
| 3 | No two units overlap on a level (> 0.05 m²) | yes |
| 4 | Every unit, fixture, kiosk and section inside its level outline | yes |
| 5 | Every occupant anchored inside its unit; amenities inside their units | yes |
| 6 | Every vertical connector links ≥ 2 levels and its units stack (≥ 80 % overlap in plan); unknown direction must have no relationship | yes |
| 7 | Every entrance on the building edge (≤ 0.5 m) | yes |
| 8 | Walking network reaches every public place from every entrance; step-free coverage reported per entrance | reachability yes, step-free gaps are warnings |
| 9 | No orphans: doors on walls, units with a door, kiosks in walkways, anchors used | yes |
| 10 | A complete provenance record for every feature: method and confidence from the fixed vocabulary; a retrieval date; a verifier wherever there is a verification date; no synthetic feature outside a venue flagged as sample data | yes |
| 11 | IMDF shopping-centre guidance (no emergency-exit or service openings, parking units named); a published emergency exit names where the mall publishes it, lies on its level and coincides with no opening | yes |
| 12 | Fidelity to the source: the ground footprint within 2 m of the reference footprint (Hausdorff distance between the outlines); every unit with a listed area within 5 % of it; a real venue must have a reference footprint | yes |

The IMDF rules come from `imdf/spec_1_0_0.json`, transcribed by script from the
published OGC 20-094 pages. `tests/test_validate_demo.py` (33 tests) breaks a
copy of the sample dataset in one specific way per test — an overlap, a lift
shaft that does not stack, an outline replaced by its bounding box, an area 10 %
off — and asserts that each defect is caught and each tolerance respected.

Two of the brief's tolerances are not automatic checks: "unit boundaries
within about 1 m of the source" rests on the georeferencing error (RMS ≤ 1 m,
a database constraint) and on the per-floor human review against the overlay;
"tenants match the official directory" is the reconciliation step.

## 5. Data model

### 5.1 IMDF as the canonical model

One IMDF archive per venue and version: `venue`, `building`, `footprint`,
`level`, `unit`, `opening`, `fixture`, `kiosk`, `section`, `amenity`,
`occupant`, `anchor`, `relationship`, `address` (plus empty `detail` and
`geofence`). Feature ids are UUIDs. The archive stays valid IMDF; everything
IMDF cannot express goes into two sidecars declared in the manifest's
`extensions`:

- `provenance.json` — one record per feature id;
- `extension.json` — floor labels and plan status, unit numbers and the area
  the source lists for each unit, gate labels and hours, parking zones,
  connector attributes, unmatched directory entries, and the reference
  footprint the outline is checked against (with its own source and method).

In PostGIS the same split is `imdf_feature` plus the sidecar tables in
`db/schema.sql`.

### 5.2 Levels

| Field | Where | Example |
|---|---|---|
| `ordinal` | IMDF level | `-1` |
| the mall's own label, exactly as on site | IMDF `name` + `level_ext.label` | `Alt Zemin`, `Cadde Katı`, `-2 Otopark`, `Mezanin`, `Teras` |
| short label for the floor switcher | IMDF `short_name` | `AZ` |
| plan status | `level_ext.plan_status` | `published` / `in_progress` |

A level whose plan is not digitised yet has a `level_ext` row and **no** IMDF
level feature, because there is no verified geometry to put in one. Directory
entries for such a floor are kept as `directory_unmatched` and shown as a list.

A second-language label (`label_en`) is stored only when the mall itself uses
one on its signs or plans; the pipeline never translates a floor name. Without
one, the app shows the Turkish label in every language.

### 5.3 Units, tenants and unit numbers

IMDF has no "shop" unit category: a shop is a `room` (or `foodservice`,
`movietheater` …) unit, and the business in it is an `occupant` anchored inside
the unit. The mall's unit number ("Z-12") is stored where IMDF puts it —
`address.unit`, reached through the occupant's anchor — and in `unit_ext` for
units with no tenant. Brand names are stored with one spelling and are never
translated.

### 5.4 Entrances

An entrance is an `opening` of category `pedestrian.principal` (street door),
`pedestrian.transit` (metro, Marmaray, metrobüs link) or `automobile` (car
park), lying on the footprint edge. `opening_ext` adds the mall's gate label
("Kapı 3"), the street or side it opens to, its hours when they differ from the
mall's, and the transit mode. Sloped sites are handled by recording each
entrance on the floor it is actually on.

**Emergency exits.** IMDF's shopping-centre guidance says emergency-exit
openings must not be captured, and the brief says they are shown only if the
mall publishes them and never routed. So an exit is never an IMDF feature. A
published one is a row of its own (`published_emergency_exit` in the
database, `emergency_exits` in the sidecar): a point, a label as posted,
where the mall publishes it — required — and its own provenance. Because the
walking network is built from openings only, such an exit has no door in it:
the app draws and lists it, marked "yalnızca acil durumda", and no route can
start at, end at or pass through it. Four layers enforce this, each tested:
the validator (no such opening; an exit coincides with no opening and names
where it is published), the database (the same, as constraints), the network
builder (leaves such an opening out even if it gets that far) and the pack
(the place carries no network nodes). The sample venue has two.

### 5.5 Vertical connectors

Each connector is a set of IMDF units (one per level it touches), openings at
its landings, and one relationship following the IMDF conventions:

| Kind | Relationship | Direction | Origin / destination | Intermediary |
|---|---|---|---|---|
| Lift | `elevator` | undirected | walkway units at the lowest and highest stop | the lift units on every served level |
| Stairs | `stairs` | undirected | landing openings | stair units |
| Escalator | `escalator` | **directed** | entry kick-plate opening → exit kick-plate opening | escalator units |
| Travelator | `movingwalkway` | **directed** | entry → exit openings | travelator units |
| Ramp | `ramp` | undirected | its two openings | ramp unit |

`connector` adds what routing and the UI need: levels served, wheelchair
access, car-park access, and `direction` ∈ `up | down | both | unknown`.
**Unknown direction:** the connector row exists, `relationship_id` is NULL, the
record is flagged for field verification, and the network builder lists it
under `excluded_connectors`. A database constraint and a validator check both
forbid "unknown" together with a relationship. Service and freight lifts are
not mapped unless publicly usable (`public = false` rows are not exported).

### 5.6 Facilities

IMDF categories cover most of what the brief asks for; the app uses a small
facility vocabulary mapped onto them:

| App facility | IMDF representation |
|---|---|
| WC (men / women / accessible / family) | unit `restroom.male`, `restroom.female`, `restroom.unisex.wheelchair`, `restroom.family` |
| Baby care | unit `mothersroom`, amenity `babychanging` |
| Lift, escalator, stairs, travelator, ramp | units of those categories + `connector` |
| Information desk | amenity `information` (+ fixture `desk`) |
| Prayer room | amenity `prayerroom.islam.female` / `.male` on a `room` unit |
| ATM | amenity `atm` |
| Pharmacy | occupant `pharmacy` |
| First aid | unit `firstaid`, amenity `firstaid` |
| Parking and zones | unit `parking` named with the zone ("P2 – B"), amenity `parking` |
| Parking pay machine | amenity `cashier` + sidecar `facility: parking_payment` (IMDF has no dedicated category) |
| EV charging | amenity `parking.ev` |
| Taxi, bus stop, metro | amenities `taxi`, `bus.muni`, `rail.muni` |
| Kids' play area | amenity `childplayarea` on a `recreation` unit |

### 5.7 Provenance

Every feature id has: `source`, `source_url` or acquisition id, `retrieved`,
`method` (`official_cad`, `official_bim`, `official_imdf`,
`traced_from_official_plan`, `openstreetmap`, `field_survey`, `partner_update`,
`synthetic_sample`), `verifier`, `confidence`, `last_verified`. The app's
"verified / not verified / sample" badge is computed from it, per place.

### 5.8 Versions

At most one version per mall is published. Publishing requires a validation
report with zero blocking errors, at least one digitised level, provenance for
every feature and a reviewer's sign-off for every digitised level; once
published, a version's features and sidecars cannot be inserted, changed or
deleted, and the version cannot be deleted or returned to draft. These rules
are triggers and constraints in `db/schema.sql`, so they hold whatever the
application does.

A change — a tenant swap from the weekly diff, a correction from a field
survey — creates a new draft that starts as a copy of the published version.
A diff is then a comparison of two feature sets by id, and a rollback is
marking the newer version superseded and publishing its parent again.

`db/tests/constraints.sql` loads the sample dataset into PostgreSQL 16 /
PostGIS 3.4, attempts twenty-two forbidden operations (publish without
sign-off, edit a published feature, move the reference footprint of a
published version, put a routing relationship on an escalator of unknown
direction, accept a 1.2 m georeference, …) and requires each to be refused; it
also walks through publish → new version → diff → rollback, and re-checks unit
overlap, containment, listed areas and the footprint tolerance with PostGIS as
a second opinion on the Python validator.

## 6. Mall pack and tiles

A pack (`apps/web/public/packs/<venue>.json`) holds: levels with labels and
plan status, render features, the list of places, connectors, unmatched
directory entries, the walking network, and per-place provenance. The Demo AVM
pack is 0.9 MB (120 KB gzipped). The builder refuses a pack whose labels
contain a character without a hosted glyph. **Planned:** for large malls and the citywide
discovery map, indoor layers are also cut into PMTiles; the pack keeps places
and the network. Packs are versioned by dataset version, so an offline device
knows when it is stale.

## 7. Routing (built)

The network is computed in the pipeline (`network/build.py`) and shipped in the
pack; the device only runs A*.

- **Walking space:** per level, walkway-type units minus kiosks and fixtures,
  shrunk by 0.5 m; nodes are its corners, one node per door, and amenities in
  the walkway; two nodes are joined when the straight line between them stays
  inside (a visibility graph). Routes are therefore true shortest paths around
  atriums and angled corridors, not a grid approximation.
- **Connectors:** lifts carry a boarding wait; stairs differ up and down;
  escalators and travelators are one-way edges; ramps and steps are same-level
  edges.
- **Profiles**, applied on the device by leaving out edge kinds: `fastest`;
  `step_free` (no stairs, steps, escalators or travelators — lifts and ramps
  only); `no_escalator`, the stroller route (no escalators, stairs or steps —
  lifts, ramps and travelators; D-029). A profile never falls back to an edge
  it leaves out: if there is no such route, the app says so.
- **Instructions:** bends within 3 m of each other are one turn, and no step
  is shorter than 3 m; turns name the shop whose door is nearest; the last
  half-metre through a door is reported as the door's side, never as a turn;
  lifts, stairs, escalators and travelators are called by their names; floor
  changes are their own step in the mall's floor names, with Turkish case
  suffixes generated correctly ("2. Kat'a", "Alt Zemin'e"). A route from a
  place to itself is one step: "Zaten buradasınız".
- **Emergency exits** never enter the network: the validator and the database
  refuse an opening of that category, and the network builder leaves one out
  even if it gets that far.
- **Cost:** seconds; the heuristic (straight-line distance over walking speed)
  is admissible because nothing moves a person across the plan faster than
  walking.

Tests cover the profiles from every entrance to every place, one-way
escalators, and the unknown-direction exclusion. Measured in a browser with a
fourfold CPU slowdown, on every entrance-to-place pair of the sample venue
under all three profiles (2,625 routes): median under 1 ms, slowest 13 ms,
including the written instructions.

## 8. Search (built)

On-device, from the pack's place list (`packages/core/src/search`). The query
is folded with the Turkish normaliser, facility synonyms are recognised
(WC/tuvalet/lavabo, asansör/lift, yürüyen merdiven/escalator, çıkış/kapı/exit,
mescit/prayer room, otopark/parking …), and each remaining word must match a
name, a unit number or a kind of shop — exactly, as a prefix, inside a word, or
as a typing error. A typing error is forgiven only when the typed word is not
itself a word the mall knows, its first letter matches, and the difference is
small for its length: none up to three letters, a missing, extra or swapped
letter at four, one edit up to eight, two beyond (D-033). The app hands the
index its own label tables, so every category and facility name on screen can
be typed back in either language, and the directory entries of a floor
without a plan, which are returned as results that have no position. A query
that finds nothing as written and names a floor by the mall's own name of two
words or more ("wc 2. kat") is searched again without that name and filtered
to that floor (D-036). An
emergency exit has a concept of its own and never answers to "çıkış" or the
Exits chip. The Python and TypeScript normalisers are tested against the same
vectors (`data/testvectors/turkish_normalization.json`).
**Planned:** a server-side index for cross-mall brand search.

## 9. Applications

**User app — web (built: prototype).** Next.js 16 static export, React 19,
MapLibre GL JS 6 (worker served as a same-origin file). The sample venue has
a route of its own, so the map engine loads with that page only; the pack, the
worker and the label fonts are announced in the page head and download in
parallel with the scripts; the map is given one floor at a time.
Discovery (list, map, search, district/side/coverage filters, near me,
favourites), mall page, indoor map (floor switcher, labels, pictograms, 2.5D),
in-mall search with quick chips, place details, directions with three
options (fastest, step-free, stroller), start from an entrance, a shop, a
tapped point or a link, parked-car note, list view, Turkish and English, high
contrast, report a problem. No link is prefetched (D-032): a page is requested
when the visitor opens it and not before.

**User app — mobile (planned).** React Native (Expo) with
maplibre-react-native, reusing `@avm/core` unchanged and the same packs.

**Admin / editor (planned, Phase 1).** Registry, source vault, georeferencing
tool with residuals, vector editor with snapping and source overlay and
onion-skin of adjacent floors, directory reconciliation, validation dashboard,
draft → review → published with roles, version diff and rollback, report
moderation. The partner portal for CAD/IMDF upload and tenant updates is the
brief's Phase 3 item; the importers themselves (DXF, IFC, IMDF) are Phase 1.

**Field survey capture (planned, Phase 1).** A phone mode of the admin app for
the person in the mall: the checklist per floor, photographs, notes and
corrections pinned to the plan, escalator directions and gate names entered on
the spot, all stored as `field_survey` / `survey_observation` rows that a
reviewer accepts into a new draft version.

### 9.1 Positioning

No blue dot without real indoor positioning. The start point is an entrance, a
tapped point, a shop, or a QR link (`?from=<place id>`) printed at partner
malls, which the phone's own camera opens (D-034). A tap inside a shop starts
at that shop's door; a tap outside the building, in a room closed to visitors
or on a floor without a plan is refused with a message. A place without
network nodes — an emergency exit — can be neither start nor destination.
BLE beacons or Wi-Fi RTT at partner malls plug in behind the same "start
point" interface later.

### 9.2 Offline

The static app plus one pack per mall is everything needed. **Planned for
Phase 3** (the brief's hardening phase): a service worker and a "download this
mall" control; on mobile, packs are stored in app storage.

### 9.3 Languages and accessibility

Turkish default, English complete; strings are keyed, layout uses logical CSS
properties, so right-to-left scripts need a translation column and nothing
else (checked with right-to-left forced: nothing lies over anything else).
The static pages are built in Turkish and switch on load; per-language pages
come with the backend.

Accessibility targets WCAG 2.2 AA: a list view of each floor as an
alternative to the map, a focus ring on every control (an outline, so that a
control's own shadow cannot remove it, D-037), 44 px targets, high-contrast
mode with hatching instead of colour, pictogram plus text for every class and
every store.

The layout is written in rem and has three regimes: wide (the panel floats
over the map), narrow (the panel below the map), and narrow-and-short (the
page scrolls as a whole; from 640 px width the map and the panel stand side
by side, which is a phone held sideways). Enlarged text arrives in the third
regime by itself when the browser's text size is raised, because that moves
the breakpoints; when text is scaled alone, the page measures the bars above
the indoor screen and switches when they need more than a third of the window
(D-035). Icons are sized in rem.

An automated check (axe-core, WCAG 2.0–2.2 A and AA rules) runs in the
end-to-end tests on every screen, panel and dialog, in both viewports, and
passes. It did not find what two independent click-throughs found: a panel
that collapsed on short screens, an invisible focus on the map and then on
the buttons over it, dialogs that did not hold focus, letters at 1.9 : 1, a
form cut off at 320 px. Those are fixed, and each has a test that measures
the thing itself (heights, focus rings, contrast, what covers the map, page
and dialog width at 320 px and at 200 % text, the latter with the browser's
own setting). None of this replaces a person with a screen reader: a formal
audit is Phase 3.

## 10. Privacy, security, law

- **KVKK.** Location is used on the device only (sorting the mall list);
  favourites and the parking note stay on the device; reports carry no
  account, device or location data. No tracking without explicit consent.
- **Access.** Roles: editor, reviewer, admin, mall partner, surveyor. Every
  data edit writes an `audit_log` row.
- **Copyright (FSEK).** Floor plans are tracing references only, kept in the
  private vault, never redistributed. Logos are not used; names are text.
- **OpenStreetMap.** ODbL: attribution in the app; anything derived from OSM
  (positions, districts, footprints) stays ODbL and is tagged by source so it
  can be separated.
- **No proprietary maps.** Nothing is traced or derived from Google, Apple or
  Yandex maps or imagery. AYD's directory is plotted on a Google map, so its
  coordinates are used only to match records and are never stored in the
  registry.

## 11. Non-functional requirements

| Requirement | State |
|---|---|
| Mall map interactive in < 2 s on a mid-range Android over 4G | **Not met in emulation, not measured on a device.** Headless Chromium, phone viewport, 4× CPU slowdown, 9 Mbit/s link with 60 ms latency: about 3 s until the Demo AVM map is completely drawn, labels included (sixteen runs on the final build on 2026-12-01: 2.9–3.2 s), against 3.4 s for the first-pass build. Most of what remains is the map engine starting on a slowed processor. Performance tuning is a Phase 3 item; what would close the gap is in the Phase 0 report |
| Pan/zoom at 60 fps | Not measurable here (software rendering gives about 33 fps); needs a device |
| Routes in < 200 ms on device | Met with a wide margin in emulation: under the same 4× slowdown, 2,625 routes took under 1 ms at the median and 13 ms at worst, instructions included. Search: 0.1 ms at the median, 7 ms at worst. Needs confirming on a phone |
| Location on device, no tracking without consent | Met in the prototype since 2026-11-30: no third-party request, no cookie, and no request at all when "Yakınımda" is pressed or a search is typed (D-032). Before that, link prefetching gave the nearest malls away |
| Role-based access and audit log | Tables designed (`app_user`, `audit_log`); nothing writes to them yet because there is no backend |
| OSM / ODbL attribution visible | Met (discovery map, mall pages, data page) |

## 12. Stack

As specified, with these adaptations for Phase 0:

| Area | Default | Phase 0 | Why |
|---|---|---|---|
| Mobile | React Native (Expo) | not built | no iOS/Android toolchain in the build environment; all logic sits in `@avm/core` for reuse |
| Backend | Node or FastAPI + PostGIS | schema, loader and database tests; no API | the prototype needs no server; packs are static files |
| Basemap | OSM-based provider | none: district outlines + mall marks | no provider chosen yet; avoids a third-party request from the prototype |
| Indoor tiles | PMTiles or Martin | GeoJSON inside the pack | one small venue; PMTiles comes with real malls |
| OSM access | Overpass / extract | QLever SPARQL endpoint | see DECISIONS.md D-003; fresher routes tried again on 2026-11-30, none usable |
