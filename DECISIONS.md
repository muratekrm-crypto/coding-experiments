# Decisions

Each entry records what was decided, why, and what would make it worth
revisiting. Entries marked **needs your decision** were made provisionally so
that work could continue; they are listed again in `docs/PHASE0_REPORT.md`.

Newest decisions are at the bottom. IDs are stable: code refers to them.

---

## D-001 — One repository: Python pipeline, TypeScript apps

**Decision.** `pipeline/` (Python) acquires, validates and packs data;
`packages/core` (TypeScript) holds everything the apps compute on the device —
Turkish text handling, search, routing, instructions; `apps/web` is the user
app. npm workspaces tie the TypeScript parts together.

**Why.** The brief's defaults (GDAL/Shapely/pyproj pipeline; React Native and
Next.js apps). Putting device logic in one package means the mobile app can
reuse it unchanged.

**Revisit** if the editor needs geometry code shared with the pipeline — then
either a small Python service or a WASM build.

## D-002 — The Phase 0 prototype is a web app

**Decision.** The clickable prototype is the Next.js web app. The React Native
app is not started.

**Why.** There is no iOS/Android toolchain or device in the build
environment, so a mobile build could not have been run or tested here. A web
prototype can be opened from a link on a phone.

**Consequence.** Nothing about the mobile app is verified. Search, routing and
instructions are written once in `@avm/core` and tested there.

## D-003 — OpenStreetMap and Wikidata are read through QLever

**Decision.** OSM and Wikidata are queried through the public QLever SPARQL
endpoints (`qlever.dev/api/osm-planet`, `qlever.dev/api/wikidata`).

**Why.** From the build environment the Overpass API and Geofabrik both reset
the connection. The French OSM extract server answers, but its robots.txt
disallows everything, so it was not used (a download that had started was
stopped and deleted). QLever publishes no robots.txt and documents the
endpoint for programmatic use.

**Consequence.** The OSM data is the planet dump of **2026-09-21**, about two
months old at the time of the survey. Everything in the registry that comes
from OSM carries that date.

**Revisit** when the pipeline runs somewhere with access to Overpass or a
regional extract: then use those, weekly.

## D-004 — robots.txt policy

**Decision.**

- Every request for a **web page or file on a website** is checked against
  that host's robots.txt (RFC 9309: wildcards, `$`, longest match). A 4xx for
  robots.txt means "allowed"; a 5xx or no answer means "disallowed". Every
  redirect hop is checked again.
- Requests to a **documented data API** (the QLever SPARQL endpoints) follow
  the API's usage policy instead, and are marked `kind="api"` in the manifest.
- The User-Agent names the project and its purpose and never imitates a
  browser. At least 2 s between requests to a host; more if the site asks.
- Every request is logged with its checksum in `data/sources/manifest.jsonl`.

**Why.** The brief: "check robots.txt and the terms of use, rate-limit, and
identify the crawler honestly."

**Not done.** Terms-of-use pages were **not** read mall by mall. That is
acceptable for a survey that only records *whether* a site publishes a plan;
it must be done, per site, before any plan is used as a tracing reference
(Phase 1), together with asking permission.

## D-005 — Source vault; no third-party floor plan is kept

**Decision.** Raw responses are stored once by SHA-256 in `data/vault/`, which
is git-ignored; the committed manifest holds URL, time, checksum, robots
decision and licence. In Phase 0 no floor-plan file is retained at all: where
a file had to be opened to see what it is, the manifest records its checksum
with `retained: false` and the file was deleted.

**Why.** Floor plans are copyrighted (FSEK). Phase 0 needs to know that a plan
exists and in what form, not to hold it. Keeping the repository free of
third-party plans also keeps it safe to share.

**Revisit** in Phase 1: plans obtained with permission go into a private
object store with object lock, never into git.

## D-006 — AYD is a cross-reference; its coordinates are not used

**Decision.** The AYD (Alışveriş Merkezleri ve Yatırımcıları Derneği)
directory is used to confirm that a mall exists and operates, and for its
address and opening year. AYD's coordinates are used only inside the matcher,
to decide whether two records are the same place; they are never written to
the registry.

**Why.** AYD plots its directory on a Google map, so the coordinates may
derive from Google's data. The brief forbids deriving geometry from
proprietary maps. Registry coordinates come from OpenStreetMap only.

**Needs your decision.** AYD's list is © AYD. The registry stores names,
addresses and years from it as facts with attribution. Before the registry is
published anywhere, AYD should be asked — it is also the natural partner for
reaching operators.

## D-007 — Records are merged conservatively; doubts go to a person

**Decision.** Two records are merged only on strong evidence: an explicit
OSM↔Wikidata link, the same official website host, or the same normalised
name supported by district or distance. Names made only of generic or place
words need position or district to agree. A cluster may not span more than
2 km. Pairs the rules cannot settle are written to
`data/registry/review/undecided_matches.json`; decisions taken by review are
recorded with their reason in `data/registry/overrides.json`.

**Why.** A wrong merge silently deletes a mall or welds two together; a missed
merge leaves a visible duplicate that a reviewer can fix. The second failure
is the safer one.

**Consequence.** The registry may still contain duplicates (8 undecided pairs,
and 8 lead-only entries that may be other names for listed malls).

## D-008 — Evidence tiers and data-availability grades

**Decision.**

- *Evidence that the mall exists:* `corroborated` (two independent sources),
  `single_source`, `lead_only` (only Wikipedia or a name search).
- *Data-availability grade:* A–E as in the brief, plus **`?` = not
  assessed**. `?` is used whenever the official site could not be read (no
  site known, site unreachable, robots.txt forbids, plan drawn by script).
  A site that could not be read is never graded E.
- **A is never assigned by the survey** — it means the operator's files are in
  hand.
- A file counts as a floor plan when its name says so, unless it was opened
  and turned out to be something else; a file with an ambiguous name ("kroki")
  counts only after it was opened. Each grade records whether a file was
  looked at, and by whom.
- Every grade is machine-assessed. `grade_confidence` is at most `medium`.

**Why.** "Honest and partial beats complete and wrong" applies to the registry
as much as to the maps: an E for a site nobody could read would be a guess.

## D-009 — Wikipedia is a lead; historic arcades are held back

**Decision.** The Turkish Wikipedia list of İstanbul malls only ever produces
`lead_only` entries or supports an entry that another source already has.
Wikidata items whose class is an arcade, han or bazaar (285 items) are not in
the registry; they are listed in
`data/registry/review/wikidata_arcades_and_hans.csv`.

**Why.** Wikipedia is not a primary source. Whether historic pasaj and han
buildings belong in a mall app is a product question (see the edge cases).

## D-010 — Demo AVM is fictional, and looks it

**Decision.** The only venue with geometry in Phase 0 is "Demo AVM": generated
by code, placed in the Sea of Marmara (40.80° N, 28.90° E) where no building
can be, with invented tenant names that contain "Demo" or are plainly
generic, a `sample_data` flag in the dataset, and an "Örnek veri / Sample
data" banner on every screen that shows it.

**Why.** The brief: "use a clearly fictional venue … Never build a 'sample'
version of a real mall." Putting it in the sea means it cannot be mistaken for
any real site even with the banner cropped out of a screenshot.

**Enforced by.** The validator and the database reject synthetic features in
any venue without the flag, and reject anything else in a venue with it
(D-017).

## D-011 — IMDF 1.0.0 is the canonical model, with two sidecars

**Decision.** Venues are stored as valid IMDF 1.0.0 archives. What IMDF cannot
express goes into `provenance.json` and `extension.json`, declared in the
manifest's `extensions`. The IMDF rules used by the validator were transcribed
by script from the published OGC 20-094 pages into
`pipeline/avm_pipeline/imdf/spec_1_0_0.json`.

**Why.** The brief asks for IMDF; staying valid keeps export to partners and
import from them straightforward.

**Caveat.** The transcription was not checked against Apple's own validator.
A dataset that passes here should still be run through an independent IMDF
validator before it is handed to a third party.

## D-012 — Unknown means absent from routing

**Decision.** A vertical connector whose direction is not verified is stored
with `direction: "unknown"` and **no** IMDF relationship. The network builder
only creates edges from relationships, so no profile can route over it; the
app shows it with a "Yön doğrulanmadı / Direction not verified" label. A
validator rule and a database constraint forbid "unknown" together with a
relationship. Emergency exits are never IMDF openings and never network
edges; if a mall publishes them they are display-only sidecar rows.

**Why.** The brief: "routing must not assume a direction", and emergency exits
"never in normal routing". Making the unsafe state unrepresentable is stronger
than a rule in the router.

## D-013 — The walking network is computed in the pipeline

**Decision.** For each floor the pipeline builds a visibility graph over the
walkable area (shrunk by 0.5 m), adds door, lift, stair, escalator, travelator
and ramp edges, and ships the graph in the mall pack. The device runs A* and
applies a profile by leaving out edge kinds.

**Why.** Routes must work offline and return in under 200 ms. A visibility
graph gives true shortest paths around atriums and along angled corridors,
which a grid does not. Building it once, in the pipeline, also lets the
validator test reachability on exactly the graph the app will use.

**Revisit** for very large floors: the Demo AVM graph has 825 nodes and 6,426
edges; a mall several times larger may need corner pruning.

## D-014 — The prototype draws no third-party basemap

**Decision.** The discovery map shows district outlines (from OSM) and mall
marks on a plain background; the indoor map shows only the venue. Fonts are
self-hosted Noto Sans glyphs. The app makes no request to any third party.

**Why.** No basemap provider has been chosen, and a prototype should not send
visitors' requests to a provider nobody agreed to (KVKK: no tracking without
consent).

**Needs your decision.** Which OSM-based basemap to use in production (a
hosted provider, or self-hosted tiles such as Protomaps).

## D-015 — Static export; mall packs are static files

**Decision.** The web app is exported as static files. Each venue is one JSON
"mall pack" with geometry, places, the network and provenance.

**Why.** No server is needed to show a map, which keeps hosting simple and
makes offline use natural. The database is for editing and publishing, not for
serving users.

**Revisit** when the citywide map and large malls need vector tiles (PMTiles).

## D-016 — Publication rules live in the database as well

**Decision.** PostgreSQL triggers and constraints refuse to publish a version
that has blocking validation errors, no digitised level, a feature without
provenance or a level without a reviewer's sign-off; they freeze a version's
features once it leaves draft, and refuse to delete a published version.

**Why.** Rule #1 should not depend on every future piece of application code
remembering it. `db/tests/constraints.sql` attempts each forbidden operation
and requires a refusal.

## D-017 — Provenance has a fixed vocabulary; sample and real never mix

**Decision.** `method` is one of `official_cad`, `official_bim`,
`official_imdf`, `traced_from_official_plan`, `openstreetmap`, `field_survey`,
`partner_update`, `synthetic_sample`. There is no value for "estimated" or
"drawn from memory". `synthetic_sample` is valid only in a venue flagged
`sample_data`, and such a venue may contain nothing else. A real venue's
records need a retrieval date, and a verification date needs a verifier.

**Why.** If a feature cannot be described by one of these methods, it should
not exist.

## D-018 — Crawler identity

**Decision.** The User-Agent is
`IstanbulAVMRegistryBot/0.1 (automated survey of public mall information for
an indoor-map project; obeys robots.txt; low rate; operator contact pending)`.
It contains no name, e-mail address or URL.

**Why.** It is honest about what the client is. It lacks a contact because
your contact details are private and were not to be sent to third parties
without your say-so.

**Needs your decision.** A contact URL or address to put in the User-Agent
before any larger crawl — site owners should be able to reach the operator.

## D-019 — What the AI agent looked at is not human verification

**Decision.** Where the agent that built the registry opened a page in a
headless browser or looked at a file to see what it is, the note is stored
with `screenshot_note_by` / `note_by` saying exactly that. Such notes raise a
grade's confidence to `medium` at most. `last_verified` and `verified_by` stay
empty on every registry row, and the app shows every real mall as "Doğrulanmadı
/ Not verified".

**Why.** The brief requires a verifier for every fact. An automated check
by the builder is useful evidence, but calling it verification would hide
that no person has checked anything yet.

## D-020 — Turkish text is handled explicitly, in both languages' code

**Decision.** Lower-casing, upper-casing and folding are implemented for
Turkish (İ/i, I/ı, and Ç Ğ Ö Ş Ü) in Python and in TypeScript, and both are
tested against the same vectors in
`data/testvectors/turkish_normalization.json`. Folding is used only for
matching; names are stored and shown exactly as their source writes them.

**Why.** Default Unicode case mapping turns "IŞIK" into "işik". And the brief:
never translate or alter brand names.

## D-021 — Current major versions, and an audit in CI

**Decision.** The apps use the current major versions of their frameworks
(Next.js 16, React 19, MapLibre GL JS 6, Vitest 5). CI runs `npm audit` and
fails on a high or critical advisory.

**Why.** The first build used versions two majors behind, chosen from habit
rather than checked; `npm audit` listed nine advisories, four critical. Most
concerned server features a static export does not use, but a project should
not start its life with a list of known holes to explain away.

**Consequence.** A newly published advisory can turn CI red on an unrelated
change. That is the point: it gets looked at.
