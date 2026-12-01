# İstanbul mall indoor maps

Floor-by-floor indoor maps of İstanbul shopping malls: shops, food, restrooms,
entrances, lifts, escalators, and walking directions across floors.

**Rule #1: the map matches reality, or says that it doesn't know.** Nothing
about a real mall is drawn from memory or guessed. Every feature traces back to
a cited source; anything missing or unverified is shown as "Doğrulanmadı / Not
verified" or "Kat planı hazırlanıyor / Floor plan in progress".

## Status — Phase 0 (second pass, 2026-12-01)

- A registry of **205 malls** compiled from OpenStreetMap, Wikidata, AYD and
  the malls' own websites, twice (2026-11-17 and 2026-11-30). **Compiled by
  machine; no row has been checked by a person.** 27 malls publish a floor
  plan of some kind; none grants permission to reuse it.
- **No real mall has a floor plan here.** The app runs on **Demo AVM**, a
  fictional venue that is labelled as sample data on every screen.
- The pipeline, validator, routing, search and database rules are built and
  tested on that sample venue.
- The prototype was checked against the brief, twice, by an agent that had
  not seen its tests. It found 22 defects, and seven more on the fixed build;
  what was done about each, and what is still open, is in the report (§4.1,
  §4.2).

Read **[docs/PHASE0_REPORT.md](docs/PHASE0_REPORT.md)** first: what was
delivered, what is and is not verified, the recommended pilot malls, and the
questions that need an answer before Phase 1.

| Document | What it covers |
|---|---|
| [docs/PHASE0_REPORT.md](docs/PHASE0_REPORT.md) | Deliverables, pilot malls, test results, blockers and questions |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Architecture and data model |
| [DECISIONS.md](DECISIONS.md) | Why things are the way they are |
| [CHANGELOG.md](CHANGELOG.md) | What changed |
| [data/registry/README.md](data/registry/README.md) | The registry: fields, grades, sources, licences |
| [docs/FIELD_SURVEY_CHECKLIST.md](docs/FIELD_SURVEY_CHECKLIST.md) | Draft checklist for on-site verification |

## Run it

Requirements: Node 20.9 or later, Python 3.11 or later. PostgreSQL 16 with
PostGIS 3 is needed only for the database tests.

**The app**

```bash
npm install
```

```bash
npm run dev
```

Open <http://localhost:3000>; the sample venue is at `/avm/demo-avm/`.

**Tests**

```bash
npm test
```

```bash
npm run build
```

```bash
npm run e2e
```

The end-to-end tests run against the production build, so build first. If
Playwright has no browser yet: `npx playwright install chromium`.

**The pipeline**

```bash
python -m venv .venv && . .venv/bin/activate && pip install -e "pipeline[dev]"
```

```bash
cd pipeline && python -m pytest -q
```

Validate a venue dataset (exit code 1 on any blocking error):

```bash
cd pipeline && python -m avm_pipeline.imdf.validate ../data/demo-avm
```

Rebuild the sample venue, its mall pack and the registry exports from what is
in the repository (no network needed):

```bash
cd pipeline && python -m avm_pipeline.demo.export_imdf && python -m avm_pipeline.pack.build ../data/demo-avm
```

```bash
cd pipeline && python -m avm_pipeline.registry.build && python -m avm_pipeline.registry.export && python -m avm_pipeline.registry.app_export
```

**The database rules** (needs an empty PostGIS database; connection from the
usual `PG*` variables):

```bash
PGDATABASE=avm_test db/tests/run.sh
```

## Layout

```
pipeline/        Python: polite fetching, registry, terms of use, IMDF validator, network, packs
packages/core/   TypeScript shared by the apps: Turkish text, search, routing
apps/web/        The user app (Next.js + MapLibre GL JS), static export
db/              PostGIS schema with the publication rules, and their tests
data/registry/   The mall registry and its review lists
data/demo-avm/   The fictional sample venue as an IMDF archive with sidecars
data/sources/    Manifest of everything fetched: URL, time, checksum, robots decision
docs/            Report, architecture, field checklist
```

## Data and licences

- **OpenStreetMap** data © OpenStreetMap contributors, ODbL 1.0. The registry
  takes positions, district boundaries and footprint references from OSM and
  is a derivative database under the same licence.
- **Wikidata** — CC0 1.0.
- **AYD** directory — © AYD, used as a cross-reference with attribution. Its
  coordinates are not used.
- **Mall websites** — nothing is copied from them. The registry records only
  whether a site publishes a floor plan and a store directory, and in what
  form, and quotes the sentences of its terms that concern reuse. No
  floor-plan image and no screenshot is stored in this repository.
- **Noto Sans** glyphs for map labels — SIL Open Font License 1.1.
- Nothing is traced or derived from Google, Apple or Yandex maps or imagery.

This project is not affiliated with any mall, operator or brand.
