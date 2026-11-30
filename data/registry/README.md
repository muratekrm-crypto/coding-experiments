# İstanbul mall registry

**Status: compiled by machine. No row has been checked by a person.**
`last_verified` and `verified_by` are empty on every row, and the app shows
every mall here as "Doğrulanmadı / Not verified".

Compiled twice: on 2026-11-17 and again, from scratch, on 2026-11-30.

| File | What it is |
|---|---|
| `istanbul_malls.json` | The registry: one record per mall, with every source and all evidence |
| `istanbul_malls.csv` | The same malls, flattened to one row each for spreadsheets |
| `edge_cases.csv` | Malls that may or may not belong in the app, with empty `decision` columns for you to fill in |
| `coverage.json` | Counts: by grade, district, side, status, evidence; what was left out and why |
| `overrides.json` | Merge decisions taken by review, each with its reason |
| `review/undecided_matches.json` | Record pairs the matcher would not decide, and any reviewed decision whose record has disappeared |
| `review/osm_objects_not_included.csv` | OSM objects tagged `shop=mall` that were left out, with the reason |
| `review/wikidata_arcades_and_hans.csv` | Wikidata arcades, hans and bazaars, held back for a decision |
| `sources/` | The source snapshots the registry was built from |
| `work/` | Intermediate results: website survey, searches, browser and file checks, terms of use |

Rebuild from the snapshots (no network needed):

```bash
cd pipeline
python -m avm_pipeline.registry.build      # match and merge
python -m avm_pipeline.registry.export     # grade and write the files above
```

## Sources and licences

| Source | Used for | Licence | Date |
|---|---|---|---|
| OpenStreetMap, via the QLever SPARQL endpoint | existence, name, position, footprint, district boundaries, website tag, indoor tagging | ODbL 1.0 — © OpenStreetMap contributors | planet dump of 2026-09-21 |
| Wikidata, via QLever | existence, aliases, opening year, website | CC0 1.0 | live on 2026-11-30 |
| AYD directory, `ayd.org.tr/alisveris-merkezleri` | malls in operation, address, opening year | © AYD — used as a cross-reference with attribution | 2026-11-30 (unchanged since 2026-11-17) |
| Turkish Wikipedia, "İstanbul'daki alışveriş merkezleri listesi" | **leads only** | CC BY-SA 4.0 | revision 38510027 |
| Each mall's official website | whether a floor plan and a store directory are published, and in what form | not copied: only what kind of thing is published is recorded | 2026-11-30, or 2026-11-17 where the later visit read less |
| İBB Açık Veri Portalı | — | — | **not used: unreachable on both dates** (connection dropped from the build environment; HTTP 503 through a second route) |

**The registry is a derivative database of OpenStreetMap** (positions,
districts, footprint references) and is therefore under ODbL 1.0: keep the
attribution "© OpenStreetMap contributors" and share alike. AYD's coordinates
were never copied (they are plotted on a Google map); see DECISIONS.md D-006.

Fresher OpenStreetMap routes were tried again on 2026-11-30 and none could be
used; `sources/snapshot_meta.json` lists each attempt and why.

## Fields (`istanbul_malls.json`)

**Identity**

| Field | Meaning |
|---|---|
| `mall_id` | Stable slug, e.g. `kanyon-sisli` |
| `name`, `name_source` | The name and the source it was taken from. Never translated or altered |
| `name_verified` | Always `false` for now |
| `aliases`, `former_names` | Other names, each with its source |

**Place**

| Field | Meaning |
|---|---|
| `district`, `district_source` | One of the 39 districts. Found by testing the OSM position against OSM district boundaries; otherwise from an address, and then flagged |
| `district_conflicts` | Sources that disagree about the district |
| `side` | `Avrupa` or `Anadolu`, derived from the district |
| `address`, `address_source` | As published by the source |
| `lat`, `lon`, `coordinates_source` | From OpenStreetMap only. Empty when OSM has no object for the mall (52 malls) |

**Website and status**

| Field | Meaning |
|---|---|
| `website`, `website_status`, `website_reached` | The official site and whether the survey could read it |
| `website_attempts` | What happened at each address that failed, in specific words: no DNS record, parked page, HTTP 403, anti-bot challenge, certificate that does not validate, connection reset |
| `website_search` | Result of a web search for the official site, with the date of the search |
| `status` | `open`, `closed`, `renamed`, `unknown` (`renovating` is reserved; no source reported one) |
| `status_confidence` | `medium` at most. "Open, medium": the mall's own website answered and its content was read. "Open, low": only AYD lists it as operating. "Closed" and "renamed" are always `low`: they rest on news items or list notes |
| `status_evidence`, `status_notes`, `status_leads` | Why. A lead is a news item or list note with its URL: a pointer for a person, not a fact. A note beginning "official website revisited on …" means the later visit read less than the earlier one, whose observation is kept |
| `possibly_same_as` | Another entry that may be the same mall under another name |

**Building**

| Field | Meaning |
|---|---|
| `opening_year`, `opening_year_sources` | Set only when all sources agree |
| `floors` | Empty for all but one mall: no source states retail floors reliably |
| `floor_labels_seen_on_site` | Floor words found in the site's text ("zemin kat", "b1" …). A hint for the survey, not a floor list |
| `osm_building_levels` | `building:levels` from OSM — the whole building, not necessarily the retail floors |

**Data availability**

| Field | Meaning |
|---|---|
| `data_grade` | See below |
| `grade_basis` | One sentence: why this grade |
| `grade_confidence` | `medium` if the evidence is in the site's own HTML or a file that was looked at; `low` otherwise, and always `low` when the grade rests on a page seen only in a headless browser |
| `grade_method` | Always "machine-assessed … not confirmed by a person" |
| `grade_evidence` | URLs, each with what was found there |
| `grade_needs` | What a person should do next to settle the grade |
| `floor_plan_form` | e.g. "interactive map (Mallframe)", "raster image (3 images)" |
| `interactive_map_platform` | The indoor-map vendor, when the site uses one |
| `directory` | Store-list figures: links on one page, floor mentions, unit-number mentions |
| `browser_check` | For 35 malls, pages were opened in a headless browser: per page, shape counts and — where the screenshot was looked at — a note on what it showed. `screenshot_note_by` says who looked: the AI agent that built the registry, not a human reviewer. Earlier looks are kept under `earlier` |
| `terms_of_use` | For the 28 malls graded B or C: which terms, legal or privacy pages were read and what the keyword rules flagged. A reading aid, not a legal opinion; the quoted sentences are in `work/terms_review.json` |

**Evidence and review**

| Field | Meaning |
|---|---|
| `evidence` | `corroborated` (two independent sources), `single_source`, `lead_only` |
| `evidence_sources` | Which ones. "official website" counts when the site's content was read and names the mall |
| `edge_cases` | Hints that the place may not be a mall in the app's sense, each with the reason |
| `osm_refs`, `osm_footprint`, `osm_footprint_area_m2_approx` | OSM objects; the footprint and its approximate area |
| `osm_indoor_signals` | Counts of OSM objects inside the footprint: level-tagged, shops, lifts, escalators, toilets, entrances |
| `sources` | Every source record merged into this mall, with its URL and licence. Wikipedia entries are referenced as `wikipedia:<district>/<name>`, never by position in the list |
| `review_flags` | Things a reviewer should look at |
| `last_verified`, `verified_by` | Empty until a person verifies the row |

## Grades

| Grade | Meaning | Malls | 2026-11-17 |
|---|---|---|---|
| A | Operator CAD / BIM / IMDF in hand | 0 — never assigned by the survey | 0 |
| B | The official site publishes a vector or interactive map | 17 | 12 |
| C | The official site publishes raster floor plans | 10 | 7 |
| D | A store directory only | 55 | 52 |
| E | The site was read; no plan and no directory were found | 14 | 14 |
| ? | **Not assessed** | 109 | 119 |
| | Total | 205 | 204 |

`?` is not a bad grade; it means the question is open. The reasons, and what
each one calls for:

| Reason | Malls | What to do |
|---|---|---|
| No official website in any source, and a web search found none | 49 | Confirm that there is none — then the grade is E |
| Every listed address is dead: no DNS record (confirmed with a public resolver), a parked page, a 404, or a redirect to an unrelated site | 23 | Find the new address, or confirm closure |
| The site exists but did not answer from the survey environment | 13 | Try from a network in Türkiye |
| The site does not admit automated clients (robots.txt, HTTP 403, or an anti-bot challenge, which the survey never tries to pass) | 10 | A person opens it in a browser |
| The site's HTTPS certificate does not validate (expired, self-signed, wrong host name, incomplete chain) | 7 | A person opens it in a browser; the operator should know |
| The floor-plan page was opened in a headless browser and settled nothing (it did not load, or sits behind a link that was not opened) | 4 | Open it again |
| A site answered but does not mention the mall's name | 2 | Confirm whose site it is |
| What the site shows may not be this mall's own site | 1 | Confirm whose site it is |

Things to know before relying on a grade:

- **B covers very different things.** Mallframe, Poilabs, inMapper and
  Mappedin are hosted unit-level maps. Six malls draw their own plan by
  script (five as SVG, one over an image). Image Map Pro and Mapplic are
  clickable areas over a drawing, which may be a schematic (Carousel) or an
  oblique 3-D view (Perpa) that cannot be georeferenced as it is.
- **Six of the seventeen B grades rest on a page seen only in a headless
  browser**, by the AI agent. They are marked `low` confidence and say so.
- **C says a plan is published, not that it can be traced.** Eighteen files
  were opened to see what they are: fourteen are floor plans, four are not (a
  decorative illustration three times, a road sketch once). Two malls publish
  oblique 3-D views. One mall — Biz Cevahir Haliç — publishes orthographic
  leasing plans with unit numbers and areas in m², the best raster source seen.
- **D includes eleven malls** whose store-list page exists but could not be
  counted automatically.
- **A grade says what a site shows, not what may be done with it.** The terms
  of use of all 28 B and C sites were read on 2026-11-30: none grants
  permission to reuse a plan, and only one publishes terms of use at all (it
  reserves all rights in its graphics). See `work/terms_review.json` and
  DECISIONS.md D-024.

Mistakes the second survey found in the first, all corrected: one mall was
graded B because of a map plugin's script on every page of a site that has no
plan page; two "reachable" sites were parked domains; a list page was taken
for a single store's page on three sites; "did not answer" had been written
for domains that no longer exist.

## What is not in the registry

`coverage.json → left_out` counts them; the review files list them.

| Left out | Count | Why |
|---|---|---|
| Wikidata arcades, hans and bazaars with no mall source | 285 | Historic buildings; a product decision (see `edge_cases.csv`) |
| OSM points tagged `shop=mall` with no footprint, website or second source | 103 | Often small arcades or mis-tagged shops; no way to tell without a visit |
| Unnamed OSM objects tagged `shop=mall` | 34 | Nothing to list |
| Small OSM footprints (< 5,000 m²) whose name does not suggest a mall | 20 | Probably not malls |
| Chain stores tagged `shop=mall` (one name on many objects) | 19 | Supermarkets |
| OSM objects found by name search that matched no listed mall | 10 | Unconfirmed |

Four districts have no entry: Adalar, Esenler, Çatalca, Şile. That is what the
sources say; it has not been checked.
