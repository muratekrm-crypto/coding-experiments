# İstanbul mall registry

**Status: compiled by machine. No row has been checked by a person.**
`last_verified` and `verified_by` are empty on every row, and the app shows
every mall here as "Doğrulanmadı / Not verified".

| File | What it is |
|---|---|
| `istanbul_malls.json` | The registry: one record per mall, with every source and all evidence |
| `istanbul_malls.csv` | The same malls, flattened to one row each for spreadsheets |
| `edge_cases.csv` | Malls that may or may not belong in the app, with empty `decision` columns for you to fill in |
| `coverage.json` | Counts: by grade, district, side, status, evidence; what was left out and why |
| `overrides.json` | Merge decisions taken by review, each with its reason |
| `review/undecided_matches.json` | Record pairs the matcher would not decide |
| `review/osm_objects_not_included.csv` | OSM objects tagged `shop=mall` that were left out, with the reason |
| `review/wikidata_arcades_and_hans.csv` | Wikidata arcades, hans and bazaars, held back for a decision |
| `sources/` | The source snapshots the registry was built from |
| `work/` | Intermediate results: website survey, searches, browser and file checks |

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
| Wikidata, via QLever | existence, aliases, opening year, website | CC0 1.0 | live on 2026-11-17 |
| AYD directory, `ayd.org.tr/alisveris-merkezleri` | malls in operation, address, opening year | © AYD — used as a cross-reference with attribution | 2026-11-17 |
| Turkish Wikipedia, "İstanbul'daki alışveriş merkezleri listesi" | **leads only** | CC BY-SA 4.0 | revision 38148688 |
| Each mall's official website | whether a floor plan and a store directory are published, and in what form | not copied: only what kind of thing is published is recorded | 2026-11-17 |
| İBB Açık Veri Portalı | — | — | **not used: unreachable from the build environment** |

**The registry is a derivative database of OpenStreetMap** (positions,
districts, footprint references) and is therefore under ODbL 1.0: keep the
attribution "© OpenStreetMap contributors" and share alike. AYD's coordinates
were never copied (they are plotted on a Google map); see DECISIONS.md D-006.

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
| `lat`, `lon`, `coordinates_source` | From OpenStreetMap only. Empty when OSM has no object for the mall (51 malls) |

**Website and status**

| Field | Meaning |
|---|---|
| `website`, `website_status`, `website_reached` | The official site and whether the survey could read it |
| `website_attempts` | What happened at each address that failed |
| `website_search` | Result of a web search for the official site, where one was made |
| `status` | `open`, `closed`, `renamed`, `unknown` (`renovating` is reserved; no source reported one) |
| `status_confidence` | `medium` at most. "Open, medium": the mall's own website answered during the survey. "Open, low": only AYD lists it as operating. "Closed" and "renamed" are always `low`: they rest on news items or list notes |
| `status_evidence`, `status_notes`, `status_leads` | Why. A lead is a news item or list note with its URL: a pointer for a person, not a fact |
| `possibly_same_as` | Another entry that may be the same mall under another name |

**Building**

| Field | Meaning |
|---|---|
| `opening_year`, `opening_year_sources` | Set only when all sources agree |
| `floors` | Empty: no source states retail floors reliably |
| `floor_labels_seen_on_site` | Floor words found in the site's text ("zemin kat", "b1" …). A hint for the survey, not a floor list |
| `osm_building_levels` | `building:levels` from OSM — the whole building, not necessarily the retail floors |

**Data availability**

| Field | Meaning |
|---|---|
| `data_grade` | See below |
| `grade_basis` | One sentence: why this grade |
| `grade_confidence` | `medium` if the evidence was looked at, otherwise `low` |
| `grade_method` | Always "machine-assessed … not confirmed by a person" |
| `grade_evidence` | URLs, each with what was found there |
| `grade_needs` | What a person should do next to settle the grade |
| `floor_plan_form` | e.g. "interactive map (Mallframe)", "raster image (3 images)" |
| `interactive_map_platform` | The indoor-map vendor, when the site embeds one |
| `directory` | Store-list figures: links on one page, floor mentions, unit-number mentions |
| `browser_check` | For ten malls the floor-plan page was opened in a headless browser: shape counts, and for four a note on what the screenshot showed. `screenshot_note_by` says who looked — the AI agent that built the registry, not a human reviewer |

**Evidence and review**

| Field | Meaning |
|---|---|
| `evidence` | `corroborated` (two independent sources), `single_source`, `lead_only` |
| `evidence_sources` | Which ones. "official website" counts when the site was read and names the mall |
| `edge_cases` | Hints that the place may not be a mall in the app's sense, each with the reason |
| `osm_refs`, `osm_footprint`, `osm_footprint_area_m2_approx` | OSM objects; the footprint and its approximate area |
| `osm_indoor_signals` | Counts of OSM objects inside the footprint: level-tagged, shops, lifts, escalators, toilets, entrances |
| `sources` | Every source record merged into this mall, with its URL and licence |
| `review_flags` | Things a reviewer should look at |
| `last_verified`, `verified_by` | Empty until a person verifies the row |

## Grades

| Grade | Meaning | Malls |
|---|---|---|
| A | Operator CAD / BIM / IMDF in hand | 0 — never assigned by the survey |
| B | The official site publishes a vector or interactive map | 12 |
| C | The official site publishes raster floor plans | 7 |
| D | A store directory only | 52 |
| E | The site was read; no plan and no directory were found | 14 |
| ? | **Not assessed** | 119 |

`?` is not a bad grade; it means nobody has looked yet. The reasons:

| Reason | Malls |
|---|---|
| No official website is listed in any source | 48 |
| The listed site did not answer from the survey environment | 42 |
| The site does not admit automated clients (robots.txt or HTTP 403) | 8 |
| A floor-plan page exists but its plan is drawn by script | 7 |
| The whole site is rendered by script | 7 |
| Every listed address is dead, parked or points elsewhere | 5 |
| A site answered but does not mention the mall's name | 2 |

Things to know before relying on a grade:

- **B covers very different things.** Mallframe, Poilabs, inMapper and
  Mappedin are unit-level maps. Image Map Pro and Mapplic are clickable areas
  over a drawing, which may be a schematic rather than a scaled plan (the
  Carousel page, looked at, is a schematic).
- **C says a plan is published, not that it can be traced.** Sixteen files
  were opened to see what they are. Two malls publish oblique 3-D views, which
  cannot be georeferenced (`floor_plan_form` says so). Three "plan" files
  turned out to be a decorative illustration and one a road sketch; those
  malls were regraded.
- **D includes ten malls** whose store-list page exists but could not be
  counted automatically.
- **No terms of use were reviewed.** A grade says what a site shows, not what
  may be done with it.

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
