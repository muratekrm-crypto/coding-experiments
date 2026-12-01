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

**Tried again on 2026-11-30.** Still no fresher route from the build
environment: the main Overpass server and Geofabrik drop the connection
during the TLS handshake; one Overpass mirror answered after 88 s with data
dated 2026-07-28, older than QLever's; a second mirror's API did not answer
within 100 s; BBBike publishes a weekly İstanbul extract but its robots.txt
disallows `*.pbf` for automated clients, so it was not downloaded. QLever's
OSM index is still built from the 2026-09-21 dump. The attempts are recorded
in `data/registry/sources/snapshot_meta.json`.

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

**Terms of use.** In the first pass (2026-11-17) no terms-of-use page was
read; that was a gap against the brief, which asks for robots.txt *and* the
terms of use before collecting. It was closed on 2026-11-30 for the sites
whose plans might be used: see D-024.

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
7 lead-only entries that may be other names for listed malls, and two pairs
flagged as possibly the same mall).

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

## D-022 — A reference to a source record never depends on its position

**Decision.** Wikipedia list entries are referenced as
`wikipedia:<district>/<name>` (both folded), not by their position in the
list. The build reports every reviewed decision in `overrides.json` that names
a record which no longer exists (`stale_overrides`), and a test fails if the
committed decisions do.

**Why.** Entries used to be numbered by position. Between 2026-11-17 and
2026-11-30 one line was added to the list; every later number moved by one,
and three reviewed decisions silently attached themselves to the neighbouring
malls — one of them welded "Pendorya" to the Via Port record. It was caught
only because the mall count changed. A reviewed decision that can drift onto
another mall is worse than no decision.

## D-023 — A later visit that reads less does not replace an earlier one

**Decision.** When a mall's site answered on an earlier survey and, on a later
one, does not answer, answers with an anti-bot challenge, or fails on a page
that was read before, the earlier observation is kept with its own date and
the later visit is recorded beside it (`recheck`). The registry's evidence
then says "answered on <earlier date>" and adds a note about the revisit.

**Why.** A failed page load is not news about what a mall publishes. Without
this rule the second survey would have downgraded two malls (one from C, one
from D) to "not assessed" because of a transient error and a challenge page.

**Limit.** This is right for a survey thirteen days apart. The weekly
freshness check of Phase 1 needs a real rule for when an observation expires.

## D-024 — Terms of use: what was read, and what it means

**Decision.** For every mall graded B or C (28), for AYD and for the map
vendors seen on mall sites, the home page was read and every linked terms,
legal, copyright or privacy page (at most three) was read too. The sentences about
automated access and about copying or reuse are quoted in
`data/registry/work/terms_review.json`; flags are set by keyword rules and
labelled as such. Page texts stay in the private vault.

**Finding (2026-11-30).** Of the 28 mall sites, 27 were read. Fifteen link no
terms, legal or privacy page from their home page; ten link only KVKK /
privacy / cookie notices, which say nothing about reusing site content or
about automated visitors; one links a page that is not found. **One publishes
terms of use** (Marmara Park): all rights reserved in the site's graphics,
texts usable non-commercially under conditions. Six carry an "all rights
reserved" line. No site grants permission to reuse a plan, and none forbids
automated access in words. Neither AYD nor the vendors link terms from their
home page.

**What the rules got wrong at first**, and now have tests for: KVKK sentences
about personal data "analysed by automated systems" were taken for clauses
about crawlers; "unauthorised use" in a privacy notice was taken for a
restriction on reuse; a privacy page under `/legal/` was taken for terms of
use. The one real terms page was then read sentence by sentence.

**Consequence.** There is no published permission to rely on, and the absence
of terms is not permission: a floor plan is protected by FSEK whether or not
the site says so. Every plan needs the operator's written permission before it
is used as a tracing reference. This is a reading aid by the AI agent, not a
legal opinion.

## D-025 — "Could not reach" has four different meanings, and they are kept apart

**Decision.** A site that the survey could not read is recorded as one of:

- **dead address** — every listed address is parked, points to an unrelated
  site, returns 404, or its host name has no DNS record (NXDOMAIN, confirmed
  with a public resolver, not inferred from a failed request);
- **does not admit automated clients** — robots.txt, HTTP 403, or an anti-bot
  challenge page, which the survey never tries to pass;
- **certificate does not validate** — expired, self-signed, wrong host name or
  incomplete chain; the client does not ignore it;
- **did not answer** — connection reset or timeout on a host name that exists.

**Why.** Each one sends a person somewhere different: find the new address or
confirm closure; open it in a browser; open it in a browser and tell the
operator; try from a network in Türkiye. The first survey called all of them
"did not answer", and advised "try from Türkiye" for domains that no longer
exist anywhere.

## D-026 — A rendered page changes a grade only after someone has looked at it

**Decision.** Pages that are drawn by script are opened in a headless browser
(robots.txt checked first, the pipeline's own User-Agent). What the browser
shows can settle a grade the HTML left open, but a floor plan counts only if
the screenshot was looked at and described; the grade is then `low`
confidence and says how it was seen. A store list counts when the rendered
page links to at least twelve store pages.

**Why.** Counting shapes has been wrong before (a logo with 249 shapes was
taken for a vector plan). The look is by the AI agent and is labelled so
(D-019).

**What the browser found that the HTML could not.** Six malls draw a real
plan by script; one "plan" page is a visit-planning page and another shows
apartment layouts; two "working" sites were parked domains; and one mall
graded B on a plugin's signature has no plan page at all.

**Record.** A browser loads many sub-resources and keeps no single response
body, so these visits are listed in `data/registry/work/browser_check.json`
(address, time, HTTP status, what was counted, what was seen) rather than in
the manifest. Screenshots are deleted once described.

## D-027 — The validator enforces the tolerances of Rule #1

**Decision.** Check 12 ("fidelity") blocks publication when the ground
footprint is more than 2 m (Hausdorff distance between the outlines) from the
venue's reference footprint, or when a unit's digitised area differs by more
than 5 % from the area its source lists. A real venue without a reference
footprint cannot be published. The reference footprint and the listed areas
are stored in the sidecar and in the database (`reference_footprint`,
`unit_ext.source_area_m2`).

**Why.** The brief states these tolerances as part of what "1:1" means. Until
2026-11-30 they were written in the schema comments and enforced nowhere.
The Hausdorff distance was chosen because it catches a shifted, simplified or
boxed-in outline; comparing areas would not.

**Not covered.** "Unit boundaries within ~1 m of the source" is enforced
through the georeferencing error (RMS ≤ 1 m, a database constraint) and the
per-floor human review against the overlay; there is no automatic comparison
of each traced line with the source image.

## D-028 — The phases are the brief's, word for word

**Decision.** Phase 1 is the pilot on **three** malls, end to end: pipeline,
admin tools **and the user app**. Phase 2 is scale. Phase 3 is hardening:
offline packs, accessibility audit, performance tuning, store-ready builds,
partner portal.

**Why this is written down.** An earlier version of the Phase 0 report said
that the brief schedules the user apps in Phase 2 and proposed a Phase 1 on
one mall. That was a misreading, corrected on 2026-11-30. Working through the
three pilot malls one after another is still the proposal — as an order of
work inside Phase 1, not as a smaller Phase 1.


## D-029 — "Avoid escalators" is a stroller route, so it avoids stairs too

**Decision.** The third route option is the brief's "avoid escalators (for
strollers)". It leaves out escalators, stairs and steps, and uses lifts, ramps
and travelators. If no such route exists the app says so; it never falls back
to stairs. Step-free stays "lifts and ramps only", as the brief words it. The
option is labelled "Bebek arabası / Stroller", and the screen says under the
options what the selected one uses.

**Why.** The first version left out escalators only, and the independent
check of 2026-11-30 found it sending a stroller down four floors of stairs.
An option named for strollers that cannot be walked with one is worse than no
option.

**For your confirmation.** Travelators are allowed for strollers and not for
the step-free route. If the option should instead mean plain "no escalators",
stairs allowed, for people who dislike escalators, say so and it becomes a
fourth option.

## D-030 — Names posted by the mall are shown as posted, in every language

**Decision.** Floor names, gate names, unit numbers and parking zones are
shown exactly as the mall posts them, whatever the interface language: English
reads "Take the lift up to 2. Kat" and "Start: Kapı 1". A second-language name
(`label_en`, `name.en`) is stored only when the mall itself posts one. Generic
facility names that the app supplies ("Lift", "Toilets (women)") are
translated; names of things are not.

**Why.** The sign on the wall is what the visitor has to find, and the
brief's own example sentence keeps "2. Kat" in English. The sample venue had
carried invented English floor and gate names since the first pass, which
demonstrated the opposite of the rule; they were removed on 2026-11-30.

## D-031 — A published emergency exit is a row of its own, never an opening

**Decision.** An emergency exit that a mall publishes is stored as a point
with a label, the place where the mall publishes it (required) and its own
provenance: `published_emergency_exit` in the database, `emergency_exits` in
the sidecar. It is not an IMDF feature and is never exported to an IMDF
archive. In the app pack it is a place with no network nodes and
`routable: false`; the app draws and lists it, marked for emergencies only,
offers no directions to it, and the Exits chip does not include it.

**Why.** The brief: "show only if the mall publishes them, and never use them
in normal routing". The first version kept a flag on the opening's sidecar
row. That was a hole: an exit stored as an ordinary opening with the flag set
would have been given a door in the walking network, because the network is
built from openings. Nothing used the flag, so nothing went wrong, but the
unsafe state was representable. Now it is not: the network can only be built
from openings, an exit can only be stored where openings are not, and the
validator refuses an exit that coincides with one.

**How it is checked.** Validator check 11, three database constraints, a
guard in the network builder, and tests in the pipeline, the database, the
core package and the browser. The sample venue carries two such exits (west
end of the main corridor on 1. Kat and 2. Kat) so that the rule is exercised
end to end; before, the independent check had to report it as "not testable".

## D-032 — Nothing is fetched ahead of a click

**Decision.** No link in the app is prefetched: not when it scrolls into
view, not on hover, focus or touch. A page is requested when the visitor opens
it and not before.

**Why.** The framework prefetches the pages behind visible links by default.
On the mall list that meant: press "Yakınımda" and the list re-sorts, the
nearest malls scroll into view, and their pages are requested — the nearest
first. No request carried coordinates, yet a server log would have shown
where the visitor stands to within a few hundred metres, while the screen
said the location is never sent. Typing a search leaked the query the same
way. The independent check of 2026-11-30 found it.

**Cost.** Opening a mall page takes one round trip longer. Accepted: the
brief asks for location processed on the device and no tracking without
consent, and a promise on the screen has to be literally true.

**How it is checked.** End-to-end tests record every request and fail if
"Yakınımda", typing, hovering, focusing or touching a card makes one.

## D-033 — Search forgives real slips, and only those

**Decision.** A typed word is treated as a typing error for another word only
if (a) it is not itself a word this mall knows, (b) the first letter matches,
and (c) the difference is small for its length: none up to three letters; at
four letters a missing, extra or swapped letter but never a wrong one; one
edit up to eight letters; two beyond. Every category and facility name the
screen shows is in the index, in both languages, because the app passes its
own label tables to it.

**Why.** The first version allowed two edits on any word. "kapı" matched
"kadın" and listed the women's toilets; "park" found a delicatessen; "cafe"
found the baby-care room. Short words sit too close to each other to be
guessed at, and a wrong answer in a mall sends someone the wrong way. At the
same time 25 category names that the app itself displays found nothing,
because the word lists had been written separately from the labels.

**Cost.** A slip in the first letter ("xinema") finds nothing. Accepted for
now; a phonetic or keyboard-distance rule could be added later if real
queries show the need.

## D-034 — In the web app a QR code is a link; reports stay on the device until there is a queue

**Decision.** A QR code at a partner mall holds an ordinary link to the mall
with `?from=<place>`. The phone's own camera opens it and the app starts
there; place details show the link so that it can be copied. A scanner inside
the app is for the native apps. A problem report — type or description, an
optional photo reduced to 960 px — is stored on the device, listed under
"Bildirimlerim" and removable; the screen says that it goes nowhere yet.

**Why.** A web page cannot be opened by its own scanner before it is open,
and every phone already reads QR codes. For reports, the brief wants a
moderation queue; that is the admin app's, in Phase 1. Until it exists, a
form that claimed to submit would be a lie, and the first version's thanks
message ("inceleme kuyruğuna") was one.

## D-035 — Enlarged text is supported the two ways it happens, and tested as a browser applies it

**Decision.** The layout is written in rem and has three regimes: wide, narrow,
and narrow-and-short (the page scrolls as a whole and a panel shows all of its
content). Enlarged text reaches the third regime in two ways.

- *The browser's own text size* (the default font size) changes what a rem
  is, so the breakpoints move with it: at 200 % a 390 × 844 phone is 26 rem
  high and gets the short-screen layout by itself.
- *Text scaled alone* (Android's font size, Safari's text zoom, a user style)
  moves no breakpoint. Then the two bars above the indoor screen are
  measured, and when they need more than a third of the window the page is
  marked (`data-bars="tall"`) and gets the same layout.

Icons are sized in rem. On a wide screen the tools over the map wrap into a
second column rather than run into the zoom buttons. A form's column may
shrink below its longest select option. The tests start a browser with a
default text size of 32 px and walk every screen and panel at three sizes;
they also keep the emulation (`:root { font-size: 200% }`) for the second way.

**Why.** The brief asks for dynamic type and WCAG 2.2 AA. The second
independent check found that at 200 % the bars kept 453 px of an 844 px
screen and that a tool lay under the zoom buttons — with an emulation that
scales text without moving breakpoints. Testing the real setting as well
found a further overflow that the emulation could not show (a select 505 px
wide on a 390 px screen). Neither way alone covers what users do.

**Not covered.** Nothing was measured on a phone, and no screen reader was
used.

## D-036 — A floor named in a search is a filter of last resort

**Decision.** A query is first matched as it is written. Only if that finds
nothing, and the query contains the mall's own name of a floor in two words
or more ("2. Kat", "Alt Zemin", "-2 Otopark"), is that name taken out and
used as a filter: "wc 2. kat" lists the toilets of 2. Kat, "acil çıkış
1. kat" the one exit there. An escalator answers from either of its floors.
A single-word floor name ("Teras") and the short labels ("Z", "1") are never
filters. The name of a floor alone is not a search for everything on it —
that is what the list view of a floor is for.

**Why.** "wc 2. kat" is how people ask, and it found nothing. Reading the
query as written first means no search that worked before can change. A
single word such as "Teras" is as likely part of a shop's name ("Teras Kafe"),
and a short label is as likely part of a unit number.

## D-037 — The focus ring is an outline, on every control

**Decision.** Keyboard focus is shown by a 3 px outline 3 px outside the
control, with a white gap drawn as a shadow. Controls inside a frame that
clips (rows of a scrolling panel, the map, the map library's buttons) draw
the ring inside instead. No control may use `outline: none` without one of
the two.

**Why.** The ring used to be a shadow. Any control with a shadow of its own
replaced it and showed no focus at all — the eight buttons over the indoor
map, found by the second independent check. An outline cannot be lost that
way, and it is still drawn where shadows are not (forced colours). A test
tabs through every page and fails on any stop without a ring.
