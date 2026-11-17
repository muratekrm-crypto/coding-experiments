# Data provenance register

Rule: no dataset is used without an entry here. Status values:
`IN USE` (in the repo/prototype now) · `CANDIDATE` (planned; terms **must be verified**
and this entry completed before first use) · `REJECTED`.
Licence text below for CANDIDATE rows is our current understanding, not legal advice.

## In use

| ID | Dataset | Source | Licence | Version / date | Resolution / accuracy | Vertical datum | Used for | Required attribution |
|---|---|---|---|---|---|---|---|---|
| DS-001 | POI coordinates (P625), ICAO codes (P239) | Wikidata SPARQL endpoint, via `pipeline/poi/fetch_wikidata_pois.py` | CC0 1.0 | Fetched 2026-11-17 (timestamp in `data/poi/istanbul_pois.json`) | Unspecified; typically 1–100 m. **Not survey-grade, not AIP.** | n/a (2D) | Map markers, teleport targets, benchmark route waypoints | None required; credited as "Wikidata" |
| DS-013 | OpenStreetMap standard raster tiles | tile.openstreetmap.org | Data ODbL 1.0; tiles CC BY-SA 2.0; OSMF tile usage policy | Live | Web-Mercator raster, zoom ≤ 19 | n/a | **Development-only** key-less imagery fallback in Path B. Not for shipping or heavy use. | "© OpenStreetMap contributors" (shown by Cesium credit display) |
| DS-020 | WGS84 ellipsoid constants | NIMA TR8350.2 | Public | — | Exact defining constants | — | `src/core/geodesy.ts` | — |

## Wired but inactive until a key is supplied

| ID | Dataset | Source | Licence / terms | Notes |
|---|---|---|---|---|
| DS-010 | Google Photorealistic 3D Tiles | Google Map Tiles API | Google Maps Platform ToS + Map Tiles API policies | Streaming only; on-screen attribution; no caching/offline; no derived models; not survey-grade. Prototype/reference only (ADR-0008). |
| DS-011 | Cesium World Terrain | Cesium ion | Cesium ion terms (commercial tiers) | Heights are ellipsoidal. Prototype use. |
| DS-012 | Cesium OSM Buildings | Cesium ion (OSM-derived) | ODbL + ion terms | Prototype stand-in for T2 buildings. |

## Candidates (verify licence, version and accuracy before first use)

| ID | Dataset | Intended use | Licence (to verify) | Open question |
|---|---|---|---|---|
| DS-030 | Copernicus DEM GLO-30 | Base terrain T2–T4 | Free with attribution (Copernicus/ESA licence) | It is a DSM (includes buildings/canopy): needs bare-earth correction in urban core. Vertical datum EGM2008. |
| DS-031 | High-res LiDAR / DSM / DTM (İBB, HGM, commercial) | T0/T1 terrain and building-height QA | Commercial / institutional | Availability and price (Q3). |
| DS-032 | EMODnet Bathymetry | Black Sea / Marmara seabed | Open, attribution | Resolution in the Bosphorus. |
| DS-033 | GEBCO grid | Regional bathymetry fallback | Public domain, attribution requested | — |
| DS-034 | Detailed Bosphorus / Golden Horn bathymetry | Water colour, currents | Likely official hydrographic data (licence) | Source to identify. |
| DS-040 | Licensed aerial orthophotos and obliques | T1/T2 imagery | Commercial / institutional | Vendor and budget (Q3). |
| DS-041 | Sentinel-2 L2A | T3 imagery, seasonal colour | Free and open (Copernicus) | — |
| DS-050 | İBB Açık Veri (open data portal) | Buildings, trees, lighting, transport | Portal licence — **read per dataset** | Commercial-use terms. |
| DS-051 | OpenStreetMap extract | Roads, rail, ferries, footprints | ODbL 1.0 (share-alike on derived databases) | Keep OSM-derived DBs separable. |
| DS-052 | Overture Maps | Buildings, transport, places | CDLA-Permissive-2.0 / ODbL per theme | Height coverage in Istanbul. |
| DS-053 | Cadastral data (TKGM) | Footprints | Licence required | Obtainable? |
| DS-054 | GTFS / timetables (İETT, Metro İstanbul, Şehir Hatları) | Traffic schedules | Per publisher | Which feeds are public. |
| DS-060 | AIP Türkiye (DHMİ) | Aerodromes, airspace, obstacles, procedures | Official publication; redistribution terms to verify | Access method and reuse terms (Q5). |
| DS-061 | Licensed AIRAC nav data + charts | In-sim databases | Commercial | Provider and tier (Q5). |
| DS-062 | World Magnetic Model | Magnetic variation | Public domain (NOAA/NCEI) | Use the current epoch. |
| DS-063 | EGM2008 geoid grid | h ↔ H conversion | Public (NGA) | Grid resolution to bundle. |
| DS-070 | METAR/TAF (LTFM, LTFJ, LTBA) | Live weather | Public aviation weather feeds | Pick a feed whose terms allow redistribution via proxy. |
| DS-071 | MGM products | Local weather detail | Licence required | — |
| DS-072 | GFS / ECMWF open data | Winds/temps aloft | Open (ECMWF open data: CC BY 4.0) | — |
| DS-073 | ERA5 reanalysis | Historical replay | Copernicus licence | Verify current terms. |
| DS-080 | Live AIS | Ship traffic | Commercial | Optional. |
| DS-081 | Airline schedules / ADS-B | AI traffic | Commercial | Optional; Phase 4. |
| DS-090 | Own drone/aircraft capture | T0 landmarks, airports | Owned | SHGM permits, no-fly zones, KVKK blurring. |

## Known data-quality notes
- DS-001: 3 of 41 seed POIs are not emitted (1 unresolved label, 2 ambiguous matches);
  the script reports and skips them rather than guessing. Positions are unreviewed
  against survey references; the Çamlıca Tower entry in particular should be checked.
