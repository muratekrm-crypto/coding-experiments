# Phase 0 report

First pass: 2026-11-17 · **Second pass: 2026-11-30** · Status: **complete,
waiting for your approval before Phase 1**

On 2026-11-30 every instruction of the brief was worked through again:
everything that had failed was retried, the registry was compiled a second
time from scratch, and the deliverables were checked against the brief line by
line (§10). This report replaces the first one. What changed is in §1.2;
what the second pass found wrong in the first is in §7.2.

## 0. Goal, assumptions, plan

**The goal, restated.** An app that shows, for every shopping mall in
İstanbul, a floor-by-floor indoor map that matches the building 1:1 — every
shop, restaurant, restroom, entrance, lift, escalator and stair where it
really is — with walking directions between any two points across floors.
Accuracy is the product: nothing about a real mall may be drawn from memory or
guessed, every feature carries its source, and whatever is missing or
unverified is shown as missing or unverified.

**Assumptions I am working under** (say so if any is wrong):

1. Phase 0 ends with this report and nothing of Phase 1 starts before you
   approve it.
2. No operator has been contacted and no permission exists yet, so no real
   mall's plan may be traced, stored or shown — the registry records only
   *that* a plan is published and in what form.
3. "Every mall" means every multi-tenant shopping centre; whether outlets,
   open-air streets, bazaars, trade centres and historic arcades count is
   yours to decide (§2.5).
4. I work in a cloud container without a phone, an iOS/Android toolchain or a
   network in Türkiye. Where that limits what could be done, the report says
   so instead of filling the gap.
5. What I looked at myself (screenshots, plan files, terms pages) is evidence,
   labelled as the AI agent's, and never counts as human verification.

**The Phase 0 plan** — the brief's five deliverables, each done twice: the
mall registry with grades (§2), three recommended pilot malls (§3), the
architecture and data-model document (`docs/ARCHITECTURE.md`), a clickable
prototype on the fictional Demo AVM only (§4), blockers and questions (§8).

## 1. Summary

### 1.1 Deliverables

| Deliverable | Where | State |
|---|---|---|
| Mall registry (CSV/JSON) with data-availability grades | `data/registry/` | 205 malls from four sources. Machine-compiled; **0 rows human-verified**. 96 graded, 109 open — each with the specific reason |
| 3 recommended pilot malls | §3 | İstinyePark, Kanyon, Watergarden — unchanged, re-observed on 2026-11-30 — plus one new strong alternate. Each needs the operator's permission first |
| Architecture and data-model document | `docs/ARCHITECTURE.md`, `db/schema.sql` | Written; the schema runs on PostgreSQL 16 / PostGIS 3.4 and its rules are tested |
| Clickable prototype on the fictional Demo AVM only | `apps/web` | Works in a browser, Turkish and English. An independent check against the brief found 22 defects; §4.1 says what was done about each. 249 end-to-end tests pass. No mobile build, no offline packs |
| Blockers and questions | §8 | Four need an answer before Phase 1 can start |

No real mall has a floor plan, store position or facility in this repository.
Every real mall is shown in the app as "Kat planı hazırlanıyor / Floor plan in
progress" and "Doğrulanmadı / Not verified".

### 1.2 What the second pass changed

| | 2026-11-17 | 2026-11-30 |
|---|---|---|
| Malls | 204 | 205 |
| Graded B (vector or interactive plan) | 12 | **17** |
| Graded C (raster plan) | 7 | **10** |
| Not assessed | 119, most of them "did not answer" | **109**, sorted into eight specific reasons |
| Terms of use read | none | all 28 sites graded B or C |
| Sites opened in a headless browser | 10 | 35 (43 pages; 39 screenshots looked at) |
| Malls never searched for a website | 6 | 0 |
| Rule #1 tolerances (2 m outline, 5 % area) | in schema comments only | enforced by the validator and the database |
| Accessibility | "no audit" | automated WCAG 2.2 A/AA check on every screen; keyboard, small-screen and contrast failures found by the independent check and fixed |
| Prototype checked by someone other than its author | no | yes, twice: 22 defects found, then re-checked after the fixes (§4.1) |
| Emergency exits | a flag that nothing read | a display-only record that cannot enter the walking network; two on the sample venue to prove it |
| Pipeline tests | 104 | 184 |
| End-to-end tests | 53 | 249 |
| Database checks | 20 refusals, 11 state checks | 26 refusals, 18 state checks |

**Still not possible from here:** the İBB open-data portal, fresher
OpenStreetMap data, 13 mall sites that do not answer, a phone, a mobile build
(§7.1).

## 2. The registry

### 2.1 How it was compiled

1. **OpenStreetMap** — every object tagged `shop=mall` inside the İstanbul
   boundary (318), plus the 39 district boundaries.
2. **Wikidata** — items that are shopping centres located in İstanbul (373, of
   which 285 are historic arcades and hans).
3. **AYD** (the shopping-centre association) — its public directory of malls
   in operation: 126 in İstanbul. Unchanged between the two passes.
4. **Turkish Wikipedia** — its list of İstanbul malls (114 entries), used only
   as leads.
5. Records were matched conservatively (DECISIONS.md D-007) and assigned to a
   district by testing the OSM position against the district boundaries.
6. Each mall's official website was surveyed with robots.txt respected: does
   it publish a floor plan, in what form, and a store directory? 156 sites,
   visited on both dates.
7. For 35 malls, pages that only appear once scripts have run were opened in a
   headless browser, and 18 files named like floor plans were opened to see
   what they are. Screenshots and files were looked at, described and deleted.
8. For the 28 malls that publish a plan, the terms, legal and privacy pages
   were read (§2.6).
9. For malls with no working website, the official site was looked up with a
   web search: 112 malls, 35 of them searched again on 2026-11-30.

Everything fetched is logged with URL, time and checksum in
`data/sources/manifest.jsonl`: 670 requests on 2026-11-17 and 875 on
2026-11-30, to 176 hosts in all; at most 13 requests to any one mall site on
the second day. Pages opened in the headless browser are listed in
`data/registry/work/browser_check.json` instead.

### 2.2 What it contains

| | |
|---|---|
| Malls | **205** |
| Evidence that the mall exists | corroborated by two sources 129 · single source 69 · lead only 7 |
| Status | open, medium confidence 101 · open, low 40 · unknown 57 · closed (lead) 5 · renamed (lead) 2 |
| Side | Avrupa 126 · Anadolu 62 · district unknown 17 |
| With a position (from OSM) | 153 — the other 52 have no OSM object |
| With an OSM footprint | 144 |
| Official website read | 103 · known but not read 23 · none known 79 |
| Districts with no mall found | Adalar, Esenler, Çatalca, Şile |

Every field the brief lists is there: official name and aliases, district,
side, address, coordinates, website, status, floors, grade. Two are mostly
empty and say so: **floors** (no source states retail floors reliably; the
floor words seen on each site are recorded as hints) and **renovating** as a
status (no source reported one).

### 2.3 Data-availability grades

| Grade | Meaning | Malls |
|---|---|---|
| A | Operator CAD / BIM / IMDF in hand | 0 |
| B | Official vector or interactive map | 17 |
| C | Official raster floor plan | 10 |
| D | Store directory only | 55 |
| E | Site read; no plan, no directory | 14 |
| ? | Not assessed | **109** |

**Grade B (17).**

- Hosted indoor-map services, unit-level: İstinyePark (Poilabs) · Kanyon,
  Forum İstanbul, Mall of İstanbul, Metropol İstanbul, Watergarden (all
  Mallframe) · Terminal Kadıköy (inMapper) · Tersane İstanbul (Mappedin).
- Plans the mall's own site draws by script — found only in the second pass:
  **Vadistanbul**, **Nevçarşı**, **Pendorya**, **Kale Outlet Center** (SVG),
  **Marmara Park** (SVG and canvas), **212 Outlet** (interactive, over an
  image).
- Clickable drawings: Carousel, Atlaspark (Image Map Pro) · Perpa (Mapplic —
  an oblique 3-D view).

**Grade C (10).** Airport AVM · Anatolium Marmara · Ataköy Galleria · **Biz
Cevahir Haliç** · Buyaka · Güngören Park · Metrocity · **Oasis Cadde** · Ömür
Plaza · **ÖzdilekPark İstanbul**. (Bold: new in the second pass.)

**Why 109 are not assessed, and what each group needs.**

| Reason | Malls | Next step |
|---|---|---|
| No official website in any source, and a web search found none | 49 | Confirm there is none — then the grade is E |
| Every listed address is dead: no DNS record, a parked page, a 404 or a redirect elsewhere | 23 | Find the new address, or confirm closure |
| The site exists but did not answer from here | 13 | Try from a network in Türkiye |
| The site does not admit automated clients (robots.txt, HTTP 403 or an anti-bot challenge) | 10 | A person opens it in a browser |
| The site's HTTPS certificate does not validate | 7 | A person opens it in a browser |
| The floor-plan page was opened in a browser and settled nothing | 4 | Open it again |
| The site does not mention the mall's name, or may not be the mall's own | 3 | Confirm whose site it is |

A site that could not be read is never graded E — that would be a guess.

### 2.4 What you should know before relying on it

- **Nothing is human-verified.** Names, districts, statuses and grades are
  what the sources say, merged by rules. `last_verified` is empty on every
  row.
- **The OSM data is ten weeks old** (planet dump of 2026-09-21). Fresher
  routes were tried again and none is usable from here (§7.1).
- **"Looked at" means by the AI agent that built the registry**, not by a
  person. Such notes are labelled and never count as verification
  (DECISIONS.md D-019). Six of the seventeen B grades rest on a page seen only
  in a headless browser; they are marked low confidence.
- **Grade B is uneven.** Eight are hosted unit-level maps; six are the mall's
  own script-drawn plans; three are clickable drawings, one of them a
  schematic (Carousel) and one an oblique 3-D view (Perpa).
- **Grade C does not mean "traceable".** Two malls publish oblique 3-D views
  that cannot be georeferenced. One — Biz Cevahir Haliç — publishes
  orthographic leasing plans with unit numbers and areas in m².
- **Probably incomplete.** 103 OSM points tagged `shop=mall` with no second
  source were left out, and four districts have no entry.
- **Probably a few duplicates.** 8 record pairs are undecided
  (`review/undecided_matches.json`), and two pairs are flagged as possibly the
  same mall: "City's İstanbul" / "Kozyatağı Carrefour", and "City Center" /
  "City Center Outlet" in Esenyurt.
- **The list moves.** Between the two passes Kanyon's store list went from 172
  links to 170, Wikipedia gained an entry and Wikidata lost a duplicate.

### 2.5 Edge cases for your decision

84 malls carry at least one hint that they may not be a "mall" in the app's
sense. `data/registry/edge_cases.csv` lists each with the reason and empty
`decision` columns. The types, with a suggested default:

| Type | Malls | Examples | Suggested default |
|---|---|---|---|
| Çarşı / bazaar / market | 24 | Büyük Beşiktaş Çarşısı, Bahçeşehir site markets | Decide case by case: include enclosed multi-tenant buildings; leave neighbourhood site markets out |
| Outlet centre | 19 | 212 Outlet, Colony Outlet | Include |
| Retailer-anchored | 13 | CarrefourSA entries, Bauhaus AVM, Koçtaş AVM | Include only where there are other tenants; a single store is not a mall |
| Mixed-use (residence / office / plaza) | 11 | Buyaka, Ömür Plaza | Include the retail floors only |
| Marina, port, terminal, airport | 8 | Terminal Kadıköy, Ataköy Marina Park, Tuzla Port | Include where there is a tenant mix and public access |
| Single-trade centre | 6 | Addres İstanbul, Wedding World | Include, labelled by trade |
| Open-air / street retail | 4 | Bulvar 216, First Avenue | Include; outdoor walkways are routable |
| Han / business centre | 3 | Perpa, Atirus | Probably leave out: wholesale and offices |
| Pasaj / arcade | 2 | Atlas Pasajı | Decide together with the 285 historic arcades |
| Entertainment complex | 1 | Vialand | Include the retail part |

The second pass added what was seen on the sites themselves: **Mevlana
Bazaar** (Fatih) is the website of a single shop, not a multi-tenant mall;
**"CarrefourSA AVM"** and **"Koçtaş AVM"** appear in search results only as
the retail chains, not as distinct malls; **Cadde 1453**'s listed website is a
residence sales site.

Separately: **285 historic arcades, hans and bazaars** from Wikidata are not
in the registry (`review/wikidata_arcades_and_hans.csv`). Including them
would more than double the list and is a different product (heritage
buildings, mostly without operators or plans).

### 2.6 Terms of use

The brief asks for robots.txt **and the terms of use** before collecting. The
first pass checked only robots.txt. On 2026-11-30 the home page and every
linked terms, legal, copyright or privacy page were read for all 28 malls
graded B or C, for AYD, and for the map vendors seen on mall sites.

| Finding | Sites |
|---|---|
| Mall sites read | 27 of 28 (Güngören Park did not answer) |
| Link no terms, legal or privacy page from the home page | 15 |
| Link only KVKK / privacy / cookie notices, which say nothing about reusing site content or about automated visitors | 10 |
| Link only a page that turned out to be "not found" | 1 (Perpa) |
| Publish terms of use | **1** — Marmara Park: all rights reserved in the site's graphics; its texts may be used non-commercially under conditions and may not be altered |
| Carry an "all rights reserved" line | 6 |
| Grant permission to reuse a floor plan | **0** |
| Forbid automated access in words | 0 (robots.txt allowed every page that was read) |

AYD, QLever and inMapper link no terms from their home page; Poilabs links a
privacy and security page; Mallframe's root address answers "not found".

**What it means.** There is no published permission to rely on, and the
absence of terms is not permission: a floor plan is protected by copyright
(FSEK) whether or not the site says so. Every plan needs the operator's
written permission before it is used even as a tracing reference. This is a
reading aid by the AI agent — the sentences are quoted in
`data/registry/work/terms_review.json` for a person to check — not a legal
opinion.

### 2.7 Status leads

Twenty-one malls carry a lead from news items or list notes — pointers for a
person to check, each with its URL in the registry. The ones that change
whether a mall should be listed: Prestige Mall (reported closed, August 2025),
Profilo (reported closed, being redeveloped), Colony Outlet (reported closed
around 2008–09), Grandhaus and Town Center (list note "kapatıldı"), Sapphire
(retail reportedly converted to offices), Demirören İstiklal (reportedly
renamed "İstiklal AVM"), Kozyatağı Carrefour (reportedly rebranded "City's
İstanbul"), Carrefour Haramidere (demolition reportedly planned), and — new in
the second pass — **M1 Kartal** and **M1 Meydan Merter** (property news says
both are to be demolished for housing; undated). **None is confirmed.** The
web addresses listed for both M1 malls no longer exist.

## 3. Recommended pilot malls

Chosen to cover different hard cases with the best public evidence, on both
sides of the Bosphorus. **Each needs permission from the operator before any
plan is traced**; what is listed here is only what the public website showed
on 2026-11-30.

### 3.1 İstinyePark — Sarıyer (Avrupa)

| | |
|---|---|
| Official map | Interactive, by Poilabs (`webnav.poilabs.com`, embedded in `istinyepark.com.tr/guide`). The screenshot showed a unit-level plan with store names and facility symbols, a search box and a floor selector ("Giriş Katı") |
| Directory | `istinyepark.com.tr/stores`: 269 store links; floors are listed (275 floor mentions on the page). Same on both dates |
| Floor words on the site | "zemin kat", "1 kat", "2 kat", "3 kat", "p1" — a hint, not a verified floor list |
| OpenStreetMap | Building footprint `way/163625174` (about 40,800 m²); 48 shops mapped inside |
| Existence | Official website, AYD, OSM, Wikidata. Opened 2007 (AYD, Wikidata) |
| Terms | Privacy and KVKK notices only; no terms of use |

**Why.** The largest directory with floors among the candidates, a clean OSM
footprint to georeference against, and 48 OSM shops as an independent
cross-check. A good first mall: it exercises the whole pipeline at full size
without unusual geometry.

### 3.2 Kanyon — Şişli (Avrupa)

| | |
|---|---|
| Official map | Interactive SVG, by Mallframe: 567 shapes and 154 text labels on both dates. The screenshot showed a unit-level plan with curved outlines, WC, lift and escalator symbols, a floor selector reading 2, 1, 0, −1, and the vendor's own directions button |
| Directory | `kanyon.com.tr/markalar`: 170 store links (172 thirteen days earlier); floors are listed (143 floor mentions) |
| Floor words on the site | "1 kat", "2 kat", "p1", "p2" |
| OpenStreetMap | `way/152274167` (about 25,400 m²), a named outline not tagged as a mall; no shops or indoor features counted inside it |
| Existence | Official website, AYD, OSM, Wikidata. Opened 2006 (AYD, Wikidata) |
| Terms | A personal-data notice only; no terms of use |

**Why.** Curved outlines — the hard geometric case the brief warns about. OSM
gives little help, so it tests the pipeline when the operator's plan is the
only source. Two other malls stand within 350 m (ÖzdilekPark about 95 m,
Metrocity about 340 m, by registry positions), which tests the discovery map
where malls cluster.

### 3.3 Watergarden — Ataşehir (Anadolu)

| | |
|---|---|
| Official map | Interactive SVG, by Mallframe: 405 shapes on both dates. The floor selector read 2, 1, 0, "Cadde Katı", B1, "P3 Otopark"; the plan includes outdoor areas and a pool labelled "Şov Havuzu" |
| Directory | `watergarden.com.tr/magazalar`: 93 store links on both dates |
| OpenStreetMap | Building relation `relation/15745066` (about 26,600 m²); 13 level-tagged objects and 19 shops inside |
| Existence | Official website, AYD, OSM. Opened 2016 (AYD) |
| Terms | No terms, legal or privacy page linked from the home page |

**Why.** Anatolian side; outdoor and indoor areas on one plan; and floor names
that do not fit a simple numbering ("Cadde Katı" beside 0 and B1) — exactly
what the level model (ordinal plus the mall's own label) has to get right.
The smallest of the three, so a good second or third.

### 3.4 Alternates, and one I would now put first among them

- **One vendor conversation may unlock several malls.** Mallframe serves
  five of the seventeen grade-B malls (Kanyon, Watergarden, Forum İstanbul,
  Mall of İstanbul, Metropol İstanbul).
- **New — Biz Cevahir Haliç** (Eyüpsultan). Its site publishes orthographic
  leasing plans, one image per floor at 9,000 × 7,200 px: unit outlines with
  **unit numbers and areas in m²**, tenant names, stair and lift cores,
  columns, and escalators and travelators **with direction arrows**. That is
  the only published source seen that lets the pipeline test the brief's
  ±5 % area rule and match the directory by unit number, and it shows
  escalator directions that otherwise need a visit. Caveats: the plans carry
  the leasing agent's disclaimer that brands and areas are not binding, their
  date is not stated, and the OSM footprint is small (`way/666884175`, about
  4,900 m²). If the first pilot has to start from published images rather
  than operator files, this is the one to ask first.
- **Forum İstanbul** (Bayrampaşa): Mallframe map with 814 shapes and floor
  tabs "Kat 2, Kat 1, Zemin Kat, B1"; OSM footprint of about 64,100 m² with 43
  shops and 3 toilets mapped.
- **New — Vadistanbul** (Sarıyer): its own SVG plan with store names and
  floor buttons −2, −1, "Park Etabı", Z, 1, 2, 3 — another unusual floor name.
- **Metrocity** (Şişli) and **Airport AVM** (Bakırköy): raster plans, as
  before.
- **Akasya** (Üsküdar) has the richest indoor data in OSM of any İstanbul
  mall (73 level-tagged objects, 64 shops, 8 escalator or travelator objects,
  2 lifts), which would make an OSM-first pilot possible. Its official site
  did not answer on either date, so it is ungraded.

**Suggested order:** whichever operator answers first. On technical grounds
alone: İstinyePark, then Kanyon, then Watergarden.

## 4. The prototype

`apps/web` — open `/avm/demo-avm/`. It runs entirely on **Demo AVM**, a
fictional venue generated by code, placed in the Sea of Marmara, with invented
shop names and a "sample data" banner on every screen.

What you can click through: mall list and map with search and filters; the
indoor map with a floor switcher using the mall's own floor names; search in
Turkish or English with typo tolerance and quick chips (food, WC, lift,
escalator, exits, ATM, prayer room, parking); place details; directions
across floors with three options (fastest; step-free: lifts and ramps only;
stroller: no escalators or stairs) and landmark-based steps; starting from an
entrance, a shop, a tapped point or a link; remembering where the car is
parked; a list view as an alternative to the map; a 2.5D view; high-contrast
mode; reporting a problem and seeing what was reported.

Honesty features you can see working on the sample data:

- **A floor without a plan** ("Teras") is listed with "Kat planı
  hazırlanıyor" and its three unplaced directory entries, with no geometry.
- **An escalator of unknown direction** (K2) is drawn, labelled "Yön
  doğrulanmadı", and no route uses it.
- **An entrance behind steps** (Kapı 4) has a ramp beside it: the fastest
  route takes the steps, the step-free and stroller routes take the ramp.
- **Two emergency exits the (fictional) mall publishes** are drawn and listed
  on 1. Kat and 2. Kat, marked "yalnızca acil durumda". No directions are
  offered to them, the Exits chip leaves them out, and no route can start at,
  end at or pass through one.
- **A store the mall lists but that has no place on a plan** is found by
  search under "Haritada henüz yeri yok", with its floor and unit number.
- **Names posted by the mall stay as posted in English:** "Zemin Kat",
  "Kapı 1", "Take Lift A1 up to 2. Kat".
- **Every real mall page** shows its sources and "Doğrulanmadı", and no map;
  hours, parking and transit read "Bilinmiyor", because no source has been
  collected for them.

Demo AVM has 5 mapped floors, 177 units, 73 tenants, 5 entrances and 19
connectors (4 lifts, 3 stairs, 8 escalators, 2 travelators, a ramp and a flight
of steps). Its curved façade, angled wing and elliptical atrium are
there to exercise the hard geometric cases. It now also carries a (synthetic)
reference footprint and listed areas for its 72 numbered units, so that the
outline and area checks run on it, and two published emergency exits, so that
the rule about them can be tested.

### 4.1 An independent check against the brief

On 2026-11-30 a second agent was given the brief and the built app — not this
report — and clicked through all ten app features and the rules in a headless
browser, at desktop and phone size, in Turkish and English. It changed no
code. It compared 24 routes with a router of its own (all matched in metres
and minutes), tapped each of the then 176 places, searched all 73 store names in
nine spellings each, and ran axe-core on 27 page states.

**The rules held wherever they could be tested:** the sample label is on every
screen; none of the real-mall pages contains a map; the escalator of unknown
direction is never routed; all 73 store names are identical in both
languages; no page makes a third-party request and none sets a cookie.
Emergency exits could not be tested then: the sample venue had none. It has two
now (§4), and the rule is tested at four layers.

**The features did not all hold.** Nine of the ten were partly there and one,
offline use, was missing (the brief places it in Phase 3). The check found 22
defects. They are listed as found; the last column says what was done. Each
fix has a test that fails without it.

| # | What was wrong | Severity | What was done |
|---|---|---|---|
| 1 | No offline use: nothing to download, and with the signal lost a language or contrast switch blanked the map | High | **Not built** — offline packs are Phase 3 in the brief. Fixed within it: once a map is open, switching language or contrast fetches nothing and the map stays |
| 2 | "Yakınımda" made the page fetch the nearest malls' pages in advance, so a server could infer where the user is, while the screen said the location is never sent. A typed mall search leaked the same way | High | **Fixed.** No link is prefetched any more (D-032). Tests fail on any request made by "Yakınımda", typing, hovering, focusing or touching |
| 3 | The "avoid escalators" option, which the brief means for strollers, routed over stairs | High | **Fixed.** The option leaves out stairs and steps as well, is labelled "Bebek arabası", and the screen says under the options what each one uses (D-029; question 11) |
| 4 | The results and route panel shrank to a strip on short screens: phone held sideways, 200 % zoom, 320 px width | High | **Fixed.** Tested at 640×400, 844×390, 320×568 and 390×844. On a short screen the page scrolls; there is no side-by-side layout for a phone held sideways |
| 5 | Place details never showed phone or website, not even as unknown | Medium | **Fixed.** Both rows are there; "Bilinmiyor" where the data has none. No contact details were invented for the sample venue |
| 6 | Mall pages showed no hours, parking or transit, not even as unknown | Medium | **Fixed as far as the rule goes:** the three rows read "Bilinmiyor", with a note that no source has been recorded. Collecting them is Phase 1 |
| 7 | Keyboard: invisible focus on the map; results 25 Tab presses after the search box; focus lost when a route starts or closes; Escape closed dialogs only; dialogs did not hold focus; route options ignored the arrow keys | Medium | **Fixed**, all six |
| 8 | Start by tapping the map: the hint covered a quarter of a phone's map; the mode could not be cancelled; a tap inside a shop started the route behind its wall; a tap 300 m outside the building was accepted; a tap on the floor without a plan did nothing | Medium | **Fixed**, all five. On a wide screen the route panel still floats over the lower-left corner of the map, as before |
| 9 | A start set by link or by "Buradan başla" showed nothing on screen; there is no QR scanner | Medium | **Fixed:** a "Başlangıç: …" bar that stays and can be removed, and a marker on that floor; a link that names something that does not exist says so. **No scanner** in the web app, deliberately (D-034) |
| 10 | Search: 17 English and 8 Turkish category names that the app itself displays found nothing; typing errors were tolerated in store names only; short words matched unrelated places; Enter opened a different result than the first one listed; stores on the floor without a plan were not found | Medium | **Fixed**, all five (D-033). Not forgiven: an error in the first letter of a word |
| 11 | The overview map left out the malls without coordinates and did not say so | Medium | **Fixed:** a line under the map gives the count (52), the cards are tagged "Konumu bilinmiyor", and "Yakınımda" shows "uzaklık bilinmiyor" for them |
| 12 | Grade letters on the overview map and in the list were too faint (contrast down to 1.9 : 1) | Medium | **Fixed:** every letter at 4.5 : 1 or better in both colour schemes; a test computes it from the colours as rendered |
| 13 | On the indoor map a store's category was shown by colour alone, and the escalator of unknown direction only by a fainter icon | Medium | **Fixed:** every store carries its category pictogram, also in high contrast; the escalator has a "?" mark; the legend explains both |
| 14 | Phone layout: the floor switcher needed scrolling when a panel was open; the previous / next buttons scrolled the current step away; filter chips ran off the screen with no cue; the grade letter had no legend in the list | Medium | **Fixed**, all four |
| 15 | Languages: English renamed the floors and gates; Turkish mall pages show English evidence sentences; map controls and the not-found page were English only; every page had the same title | Low | **Fixed**, except one. Still English: the evidence sentences that come from the registry. They are marked as English for screen readers and the Turkish page says so; translating them needs the pipeline to emit structured reasons (Phase 1) |
| 16 | Report a problem: an empty report was accepted; the photo was not kept; the camera was forced; the form was reachable only from a place; nothing listed what was stored | Low | **Fixed**, on the device. The moderation queue itself is Phase 1 |
| 17 | The privacy notice was a four-line draft; the OpenStreetMap attribution had no link | Low | **Partly.** The notice now says what the prototype does and lists the five things only the operator can supply; it stays a draft until the operator is named (question 4). The attribution is a link |
| 18 | The page scrolled sideways at 320–360 px width and with enlarged text | Low | **Fixed:** tested at 320, 344 and 360 px, and at 150 % and 200 % text |
| 19 | Instructions: an occasional "turn back" beside a kiosk; stairs and escalators never named; steps of 2 m; "Take Glass lift"; a route from a place to itself read "1 min · 0 m" | Low | **Fixed**, all five. Not announced: a bend within the first 3 m when it is not known which way the walker faces |
| 20 | Switching language or contrast reset the camera and dropped the 2.5D tilt | Low | **Fixed** |
| 21 | Kiosks and parking zones answered a tap only on their label or icon; the compass reset to north, not to the building's bearing | Low | **Fixed** |
| 22 | Small things: two clear buttons in the search field; a notice pointing "below" in map view; a tagline saying "verified maps" above a note that nothing is verified; two identical rows for two ATMs; a navigation landmark named "Dil" | Low | **Fixed.** A sliver between two district polygons on the overview map comes from the OpenStreetMap boundaries and was left |

A further defect (button names that did not start with their visible text,
WCAG 2.5.3) was fixed while the check ran.

**How the fixes were made and checked.** Three workers took one area each —
search, routing and instructions; the mall list and mall pages; the indoor
screen — and wrote a test for every fix that fails on the old build. The
parts where their work meets (the stroller route on screen, category search,
stores without a position, emergency exits) were wired and tested afterwards.
249 end-to-end tests pass on the result.

The check could not cover: real devices and frame rate (software rendering
only), screen readers, Firefox and Safari, camera capture, and a live position
dot (no venue has positioning).

## 5. Verified and not verified

| Claim | State |
|---|---|
| The registry's 205 malls exist and are named correctly | **Not verified.** Sourced, with every source cited per row |
| Districts | Computed from OSM positions and OSM boundaries for 153 malls; from addresses for the rest; 17 unknown. Not checked by a person |
| Open / closed status | "Open, medium" means the mall's own site answered and its content was read, on 2026-11-30 or — for five malls whose later visit read less — on 2026-11-17. Closures are leads only |
| Grades B and C | Machine-assessed. The AI agent also looked at a screenshot of the map of 15 of the 17 B malls, at plan files of 8 of the 10 C malls and at a screenshot of the other two. Not human-verified |
| Pilot malls publish what §3 says | Observed on 2026-11-17 and again on 2026-11-30 on the public sites. Counts are machine counts |
| Terms of use | Read by keyword rules and by the AI agent on 2026-11-30. **Not a legal review** |
| Demo AVM dataset is internally consistent | **Verified by test:** 0 blocking errors in 12 checks; every public place reachable from every entrance, also step-free and with a stroller |
| The validator catches defects | **Verified by test:** 38 tests, each breaking the sample data in one way or checking a tolerance |
| The outline and area tolerances of Rule #1 are enforced | **Verified by test** on the sample venue (validator and PostGIS). Never yet exercised on a real building |
| The database enforces the publication rules | **Verified by test** on PostgreSQL 16.15 / PostGIS 3.4.2: 26 forbidden operations refused |
| Routing honours direction, profiles and unknowns | **Verified by test** (Python network tests, TypeScript routing tests, and in the browser). The independent check compared 24 routes with a router of its own |
| Emergency exits are shown and never routed | **Verified by test** at four layers (validator, database, network builder, app) on two sample exits. Never yet exercised on a real building |
| Nothing leaves the device unasked | **Verified by test:** no third-party request and no cookie on any page; pressing "Yakınımda", typing a search, hovering or focusing a mall make no request at all. The first version failed this (§4.1, 2) |
| Turkish search (İ/ı, accents, typos, synonyms) | **Verified by test**; Python and TypeScript agree on shared vectors |
| IMDF validity | Checked against rules transcribed from the OGC specification. **Not** run through an independent IMDF validator. A search on 2026-11-30 found no open-source one; Safe Software offers a free online validator that e-mails its report, which needs an address (item 14 in §8) |
| Routes in < 200 ms on device | **Met in emulation by a wide margin**, not measured on a phone: with a fourfold CPU slowdown, 2,610 routes (every entrance to every place, three profiles) took under 1 ms at the median and about 10 ms at worst, instructions included. Search answers in 0.1 ms at the median, 7 ms at worst |
| Mall map interactive in < 2 s; 60 fps | **Not met in emulation, not measured on a device.** Phone viewport, fourfold CPU slowdown, 9 Mbit/s link: about 2.9 s until the map is completely drawn, labels included (eight runs on the final build: 2.7–3.2 s). The first-pass build, measured side by side under the same conditions, took 3.4 s. What remains is mostly the map engine starting on a slowed processor. About 34 frames per second with software rendering, which says little about a phone's GPU |
| Accessibility (WCAG 2.2 AA) | An automated check (axe-core, WCAG 2.0–2.2 A and AA rules) passes on every screen, panel and dialog in both viewports. That was not enough: the independent check found failures no such tool reports — a panel that collapsed on short screens, an invisible keyboard focus on the map, dialogs that did not hold focus, grade letters at 1.9 : 1 contrast, category shown by colour alone. Those are fixed and tested (§4.1). **Still not an audit:** no screen reader was used |
| Works offline | Not implemented (the brief's Phase 3). The app is static and each mall is one file, but there is no service worker yet. What changed: once a map is open, switching language or contrast needs no network and no longer blanks it |
| Turkish and English | Every interface string exists in both, including the map's own controls, the page titles and the not-found page. The evidence sentences that come from the registry ("official website answered on …") are English only; they are marked as English for screen readers, and the Turkish page says so |

## 6. Tests

All run on 2026-11-30 in the build environment.

| Suite | Result |
|---|---|
| Pipeline unit tests (`pytest`) | **184 passed** — Turkish normalisation, robots.txt, grading, survey helpers, terms of use, record references, validator, pack contents and glyphs, routing network |
| Demo AVM validation | **publishable**: 0 errors in 12 checks, 1 warning (the escalator of unknown direction — intended) |
| Database (`db/tests/run.sh`) | **passed**: 26 refusals and 18 state checks |
| Core package (`vitest`) | **203 passed** (146 before the independent check); type-check clean |
| Web app type-check and production build | clean; 210 static pages and a not-found page |
| End-to-end (`playwright`), desktop and phone viewport | **249 passed** (75 before the independent check): 53 functional as before (among them 3 visual snapshots of rendered floors and 10 checks that no page makes a failed or third-party request), 26 accessibility checks, and 170 written for the defects of §4.1 — 48 for the mall list and mall pages, 92 for the indoor screen, 30 for the places where search, routing and the screen meet |
| Continuous integration on GitHub | Run 13 passed on commit `6c7ea95`: all five jobs (pipeline tests and dataset validation, database rules, core package, dependency audit, web build and end-to-end tests). Of the thirteen runs since 2026-11-17, one failed: run 11, on a new end-to-end test that relied on the map's opening view and behaved differently on the CI machine; the test was corrected. A commit cannot record its own result; the result for the last commit is in the hand-over message |
| `npm audit` | **0 advisories** |

Not tested: the mobile app (not built); real devices; screen readers.

## 7. What failed, and what was wrong

### 7.1 What still could not be done

| What | Tried | Consequence |
|---|---|---|
| İBB Açık Veri Portalı (`data.ibb.gov.tr`) | Both dates. From here the connection is dropped during the TLS handshake; through a second route (a web-fetch service) every page answered HTTP 503 | Not used. The brief names it as a registry source and as an authoritative footprint source. **I need either a run from a network in Türkiye or the files themselves** — any dataset of shopping centres or building footprints, with its licence page |
| Fresher OpenStreetMap data | Main Overpass server and Geofabrik: connection dropped. One Overpass mirror answered after 88 s with data of 2026-07-28, older than what is used. A second mirror's API did not answer in 100 s. BBBike has a weekly İstanbul extract, but its robots.txt disallows `*.pbf` for automated clients, so it was not downloaded | OSM stays at the planet dump of 2026-09-21 |
| 13 mall websites | Four passes on 2026-11-30, with and without "www." | Ungraded. Their host names exist; they may answer from Türkiye |
| 17 sites that decline automated clients or have a broken certificate | Not worked around, on principle | Ungraded. A person must open them in a browser |
| 4 floor-plan pages that settled nothing in the browser | One look each | Ungraded. Vialand offers its plan as a document that was not opened; İdealist Park's plan image did not load; Venezia's plan panel stayed empty; Veneris' plan page was not opened |
| Mobile app | Checked again on 2026-11-30: Java and Gradle are present, but there is no Android SDK, no emulator support (no KVM) and no macOS. An Android app could at most be compiled here, never run or tested; an iOS app cannot be built at all | No React Native app. The brief puts the user app in Phase 1 (question 6) |
| A real device | None | Performance and touch behaviour unverified on a phone |
| Written permission | Not asked — that is yours to do or to delegate (§8) | No plan may be used |

### 7.2 What the second pass found wrong in the first

Each of these was a way for wrong data to get in or for the report to mislead.
All are fixed and have a test.

| Mistake | How it was found | Fix |
|---|---|---|
| **The report misread the brief's phases.** It said the user apps are due in Phase 2 and proposed a Phase 1 on one mall. The brief: Phase 1 is three pilot malls with pipeline, admin tools *and the user app*; offline packs are Phase 3 | Re-reading the brief | §9 and the architecture document now follow the brief word for word |
| **Reviewed decisions drifted onto the wrong malls.** Wikipedia entries were referenced by position; the list gained a line and three decisions moved to the neighbouring entries — one of them welded "Pendorya" to the Via Port record | The mall count changed from 204 to 206 instead of 205 | References are built from district and name; the build reports any decision whose record has gone |
| **A mall was graded B for a plugin, not a plan.** Wedding World's site loads a map plugin's script on every page and has no plan page at all | The browser showed no map anywhere | A general-purpose plugin counts only on a plan page. Now D |
| **Two parked domains counted as working official sites**, and so as evidence that the mall is open (World Atlantis, and the address listed for Migros Beylikdüzü) | The browser showed a domain-parking page; the HTML had been an empty shell | A site whose content was not read no longer counts as "answered"; a parked page seen in the browser is a dead address |
| **"Did not answer" was written for domains that no longer exist**, with the advice to try from Türkiye | Looking at how each request failed | Four kinds of failure are kept apart; a dead address is confirmed with a second DNS resolver |
| **A store-list page was taken for one store's page** on three sites, which were graded E | Starcity came out "nothing published" although its menu has "Mağazalar" | Fixed; the three are D |
| **A weaker second visit would have erased a stronger first one** for two malls (a page that failed to load; an anti-bot challenge) | Two grades dropped between the passes | The earlier observation is kept, with its date, and the revisit recorded beside it |
| **Terms of use were never read**, although the brief asks for it before collecting | Re-reading the brief | §2.6 |
| **The 2 m and 5 % tolerances of Rule #1 were not enforced anywhere** | Re-reading the brief | Validator check 12 and the database |
| **A name with a character the app has no glyph for would be drawn with the character missing** — an altered brand name, silently | Reading the font files while tuning load time | The pack builder refuses such a pack |
| **Floor buttons and the language switch failed WCAG 2.5.3** (their spoken name did not contain what they show: "AZ" was announced as "Alt Zemin") | The new automated accessibility check | The spoken name now starts with the visible text |
| **Nevçarşı was graded D** although its page draws a real plan below a decorative banner | The browser, scrolled to the plan | Now B |
| **The prototype had only ever been tested by its author.** Its tests passed, and 22 defects were in it — among them a location leak that contradicted the privacy notice, and a stroller route down four floors of stairs | An independent check against the brief, by an agent that had not seen the code's tests or this report | §4.1: fixed, with a test for each, and checked again by the same agent |
| **Emergency exits were a flag that nothing read.** An exit stored as an ordinary opening with the flag set would have been given a door in the walking network. The first report called the rule "built" | A worker fixing the routing looked for where the rule was enforced | A record of its own that cannot be an opening, enforced at four layers, with two sample exits to test it (D-031) |
| **The sample venue translated floor and gate names** ("Ground floor", "Gate 1"), and a test titled "English keeps … floor names as they are" asserted the translation | The independent check, quoting the brief's own example | The sample data has no English names for things the mall names; the test asserts what its title says (D-030) |

Mistakes found and fixed during the first pass are in `CHANGELOG.md`.

## 8. Blockers and questions for you

**Needed before Phase 1 can start**

1. **Which pilot malls, and who asks for permission?** Phase 1 needs three
   malls whose operators agree — ideally providing CAD or IMDF, otherwise
   allowing their published plan to be traced. §2.6 shows that no site grants
   this in its terms. I can draft the request (Turkish and English) for you to
   send to the operators, to Mallframe and Poilabs, and to AYD. Do you already
   have a contact at any of them?
2. **Who verifies on site?** Escalator directions, gate names and restroom
   doors cannot be established remotely, and Phase 1 is only done when "a
   human field check, using a checklist you provide, has signed off"
   (`docs/FIELD_SURVEY_CHECKLIST.md` is the draft).
3. **Edge-case policy** (§2.5): approve the suggested defaults or change them,
   and decide whether the 285 historic arcades belong in the product.
4. **Operator identity.** A name and contact for the crawler's User-Agent
   and for the KVKK notice (who the data controller is). I have deliberately
   put neither into any request or file. Wikimedia's User-Agent policy asks
   automated clients to say how their operator can be reached, so this should
   be settled before the next run.

**Decisions with a sensible default — say so if you disagree**

5. **Basemap.** Default: self-hosted OSM vector tiles (Protomaps), no
   third-party requests.
6. **Mobile.** The brief wants iOS and Android in Phase 1. Default: React
   Native (Expo) reusing `@avm/core`, built on a machine that has the iOS and
   Android toolchains — yours, or a build service you choose. If none is
   available, the responsive web app can carry the pilot and the native builds
   follow; that would be a change to the brief and is yours to approve.
7. **Hosting.** Default for Phase 1: one PostgreSQL/PostGIS instance, an
   object store for packs and for the private source vault, static hosting
   for the app. Any provider preference, or a requirement to host in Türkiye?
8. **Repository.** This lives in `coding-experiments`. Should the project move
   to its own repository? If it becomes public, the registry must carry the
   ODbL notice (it does) and AYD should be asked first.
9. **Closed malls.** Default: keep them in the registry marked closed, hide
   them in the app.
10. **First right-to-left language.** The layout is ready. Default: Arabic.
11. **What "avoid escalators (for strollers)" means.** I read it as a route
    that can be walked with a stroller: no escalators, and therefore no stairs
    or steps either; lifts, ramps and travelators. The first version avoided
    escalators only and sent a stroller down four floors of stairs. If you
    also want a plain "no escalators, stairs are fine" option, it becomes a
    fourth one (D-029).

**Things you could unblock**

12. **A run from a network in Türkiye** would probably grade the 13 sites
    that do not answer and reach the İBB portal. Alternatively, send me any
    list or dataset you have.
13. **Any data you already hold** — a CAD file, a leasing plan, a contact —
    changes the pilot choice. Grade A beats everything in §3.
14. **An independent check of the IMDF output.** The sample archive
    (`data/demo-avm/imdf/`, zipped) can be uploaded to Safe Software's free
    online IMDF validator, which e-mails a report. It needs an e-mail address,
    so it is yours to run or to authorise.

## 9. Phase 1, as the brief defines it

**Scope.** Three pilot malls, end to end: pipeline, admin tools and the user
app.

**Done when**, for each pilot mall: 100 % of units on every floor are
digitised; 100 % of directory entries are matched or explicitly flagged; every
public restroom, elevator, escalator and entrance is mapped; georeferencing
RMS ≤ 1 m; validation passes with zero blocking errors; automated tests find a
route from every entrance to every public place (and a step-free route
wherever the building has one); and a human field check, using the checklist,
has signed off.

**Order of work I propose inside Phase 1** — a sequence, not a smaller phase:

1. Permission for the first mall; then its sources into the vault.
2. Importers (DXF, IFC, IMDF) if the operator provides files; otherwise the
   georeferencing and tracing tools for the published plan.
3. The editor (admin web app): source overlay with an opacity slider,
   snapping, onion-skin of adjacent floors, level alignment by shared
   structural points, connectors, directory reconciliation.
4. Review workflow on the database rules that already exist: validation
   dashboard, per-floor sign-off, publish, diff, rollback; roles and the audit
   log.
5. Field survey with the checklist and the phone capture mode; corrections
   fed back; publish version 1 of the first mall.
6. The user app on real data: web first, then the native builds (question 6).
7. The second and third mall through the same tools; the weekly directory
   diff into a review queue.

I would show you the first mall published and field-checked before starting
the second, as a checkpoint inside the phase.

Phases 2 and 3 are the brief's: all remaining malls, ordered by data
availability and visitor traffic, with a weekly coverage report; then offline
packs, the accessibility audit, performance tuning, store-ready builds and the
partner portal.

**Nothing in Phase 1 will be started until you approve this report.**

## 10. The brief, instruction by instruction

What each instruction of the brief looks like today. "Phase 1" and later mean:
designed, not built, because the brief schedules it there.

**Rule #1 and the non-negotiables**

| Instruction | State |
|---|---|
| Never draw or guess a real mall's geometry | Kept. No real mall has any geometry in the repository |
| Every feature stores provenance (source, date, method, verifier, confidence, last verified) | Built and enforced by the validator and the database; method from a fixed list with no "estimated" |
| Missing or unverified data is shown as such | Built: "Doğrulanmadı", "Kat planı hazırlanıyor", a floor without a plan and its stores without a position, an escalator of unknown direction, "Bilinmiyor" for a missing phone, website or hours and for a mall's hours, parking and transit, and a note on the overview map for the malls that have no coordinates. The last four were missing until the independent check (§4.1, 5, 6 and 11) |
| A clearly fictional venue for demos and tests | Built: Demo AVM, in the sea, labelled on every screen; the validator and the database keep sample and real data apart |
| If a source cannot be reached, stop and say what is needed | §7.1 |
| Shape within 2 m of an authoritative footprint | Enforced since the second pass (validator check 12, PostGIS) — on the sample venue only so far |
| Unit boundaries within about 1 m of the source | Georeferencing RMS ≤ 1 m is a database constraint; the per-floor human review against the overlay is Phase 1 |
| Listed unit areas within ±5 % | Enforced since the second pass |
| Tenants match the official directory as of a recorded date | Reconciliation is Phase 1; the schema and the Turkish-aware matching exist |
| Facilities at their real positions with correct attributes | Needs the field survey (Phase 1) |
| Stacking of shafts, cores and escalators between floors | Enforced (validator check 6) |

**Data sources and legal constraints**

| Instruction | State |
|---|---|
| Partner upload / import for CAD, BIM, IMDF | Phase 1; the IMDF reader and the database loader exist |
| Official plans and directories | Surveyed for 156 sites; nothing collected for use |
| OpenStreetMap footprints and indoor tagging; ODbL | Used for positions, districts and footprint references, with attribution; data of 2026-09-21 |
| Field surveys: checklist and capture mode | Draft checklist written; capture mode is Phase 1 |
| User reports as leads only | Prototype form stores reports on the device; moderation queue is Phase 1 |
| Nothing from Google, Apple or Yandex maps | Kept. AYD's coordinates, which sit on a Google map, are never stored |
| robots.txt, **terms of use**, rate limit, honest crawler | robots.txt per request and per redirect; 2 s per host; honest User-Agent; terms read since the second pass (§2.6). The User-Agent still lacks a contact (question 4) |
| Plans as tracing references only where permitted; no logos; no implied affiliation | No plan retained; names as text; "not affiliated" stated |
| Prefer written permission and partnerships | Not asked yet (question 1) |
| KVKK and FSEK | Location stays on the device; no tracking; a privacy notice page exists; the controller's identity is missing (question 4) |

**Pipeline**

| Step | State |
|---|---|
| 1 Registry: all 39 districts, several sources, all listed fields, grades A–E, edge cases | Done twice. Municipal data is the missing source (§7.1) |
| 2 Acquire: immutable, checksummed | Built |
| 3 Georeference: ≥ 4 control points, RMS ≤ 1 m | Schema and constraint built; the tool is Phase 1 |
| 4 Digitise into IMDF, human review per floor | Phase 1 |
| 5 Reconcile the directory, Turkish-aware | Matching primitives built; the step is Phase 1 |
| 6 Validate in CI | Built: 12 checks, run in CI on the sample venue |
| 7 Review and publish: sign-off, versions, diff, rollback | Rules built and tested in the database; screens are Phase 1 |
| 8 Keep fresh: weekly diff, "last verified" in the app | Phase 1. The survey has now been run twice |

**Data model**

| Instruction | State |
|---|---|
| IMDF canonical, in PostGIS (WGS84), valid archives, provenance sidecars | Built. Not yet checked with an independent IMDF validator |
| Levels: ordinal plus the mall's own label | Built |
| Unit numbers, gate names and hours, parking zones as used on site | Built |
| Escalators: unknown direction never routed | Built and tested |
| Lifts: floors served, accessibility, car-park access; no service lifts | Built |
| Emergency exits: only if published, never routed | Built on 2026-11-30, properly this time: a display-only record with the place of publication, which cannot be an opening and so cannot enter the network; drawn and listed in the app, never offered as a destination (D-031). Tested at four layers on two sample exits |

**User app (prototype on Demo AVM)**

| # | Feature in the brief | State on the sample venue |
|---|---|---|
| 1 | Mall discovery: list, map, search, district and side filters, near me, favourites, mall info, coverage badge | Built: list and overview map, Turkish-aware search, district / side / coverage filters, near me (on the device; nothing is fetched), favourites, coverage badge with a legend in the list and on the map. Mall info shows status, district, address and website; hours, parking and transit read "Bilinmiyor", because the registry has no source for them yet. The 52 malls without coordinates are in the list, and the map says they are missing from it |
| 2 | Indoor map: the mall's own floor names, 2D and 2.5D, collision-aware labels, pictograms, colour-blind-safe colours, pan / zoom / rotate, tap a unit | Built. Every store carries the pictogram of its category, so category is never shown by colour alone, also in high contrast; the escalator of unknown direction has a "?" mark. Shops, kiosks and parking zones answer a tap anywhere on them |
| 3 | Search in a mall: Turkish and English, case and accent, typing errors, synonyms, quick chips | Built: store names in any spelling; typing errors in names and in facility or category words; every category and facility name the app itself shows; the brief's synonyms; stores the mall lists on a floor without a plan. Chips: the seven in the brief plus parking. Not forgiven: an error in the first letter, and loose matches on words of three letters or fewer |
| 4 | Place details: name, category, floor, unit number, hours, phone, website, last verified | Built. Whatever the data lacks reads "Bilinmiyor"; the sample data has no phone or website, and none were invented for it |
| 5 | Wayfinding: across floors, floor by floor, landmark steps, three options, walking time | Built: floor changes are their own step in the mall's floor names, turns name the nearest shop, lifts, stairs and escalators are called by their names, no step is shorter than 3 m and none says "turn back". Options: fastest; step-free (lifts and ramps only); stroller (no escalators, stairs or steps) — question 11 |
| 6 | Starting point: tap, pick, QR; live dot only with real positioning; where I parked | Tap the map (a shop: its door; a corridor: that point; outside the building, a closed room or a floor without a plan: refused, with a message), pick a store or entrance, or open a `?from=` link. That link is what a QR code at a partner mall would hold; the phone's own camera opens it, and place details show it. There is no scanner inside the web app — that belongs to the native apps. No live dot anywhere, and the screen says why. Parking: level, zone, note, "Arabama git" |
| 7 | Offline packs | **Not built** — Phase 3 in the brief. The pack is one self-contained file per mall, ready for it. Once a map is open, search, routing, language and contrast work without a signal; opening a page does not |
| 8 | Turkish (default) and English; ready for right-to-left | Both complete: interface, map controls, page titles, not-found page. Names the mall posts are never translated. Logical CSS properties throughout; no right-to-left language ships. Evidence sentences on real-mall pages are English only, and marked so |
| 9 | Accessibility: WCAG 2.2 AA, list view, dynamic type, high contrast | List view per floor; high contrast; text enlarged to 200 % and screens down to 320 px without sideways scrolling; every function by keyboard, with visible focus, dialogs that hold it and Escape that closes; grade letters at 4.5 : 1 or better. axe-core finds no violation. **Not an audit:** no screen reader, no real device (§5) |
| 10 | Report a problem, with an optional photo, into a moderation queue | The form takes a type, a description (one of the two is required) and an optional photo from the camera or the gallery, about a place, a floor or the mall. The report and a reduced copy of the photo stay on the device, are listed under "Bildirimlerim" and can be removed. The screen says so; the moderation queue comes with the admin app in Phase 1 |

**Admin / editor app, stack, non-functional requirements, how to work**

| Instruction | State |
|---|---|
| Admin and editor web app | Phase 1 (the brief). Not started |
| Mobile: React Native (Expo) + MapLibre | Not built: no toolchain here (question 6) |
| Web: Next.js + TypeScript + MapLibre GL JS | Built |
| Backend, PostGIS, object storage, vector tiles, production basemap | Schema and loader built; no API, no tiles, no basemap yet (question 5) |
| Routing: per-venue network, A*, on device | Built |
| Search: on-device index with a Turkish normaliser; server-side search | On-device built; server-side is Phase 1 |
| Pipeline: Python with GDAL/OGR, Shapely, pyproj, ezdxf, IfcOpenShell | Shapely and pyproj in use; the CAD and BIM importers are Phase 1 |
| Tests: unit, dataset validation in CI, end-to-end, visual snapshots | Built for web; none for mobile |
| < 2 s interactive, 60 fps, routes < 200 ms | §5 |
| Privacy: on-device location, no tracking, KVKK notice | Kept, after a leak was found and closed: the list used to fetch the nearest malls' pages in advance (§4.1, 2). Tests now fail on any third-party request, any cookie, and any request made by "Yakınımda", typing, hovering or focusing. The notice says what the prototype does and lists what only the operator can supply; it stays a draft (question 4) |
| Role-based access and an audit log | Tables designed; nothing writes to them yet |
| OSM attribution visible | Yes |
| Restate the goal, assumptions, plan | §0 |
| Small steps; DECISIONS.md and CHANGELOG.md up to date | Yes |
| Cite a primary source or mark unknown | Every registry value names its source |
| Report honestly | This document |
