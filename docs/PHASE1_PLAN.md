# Phase 1 plan — Istanbul 1:1

Scope: brief §3. Deliverable: "Explore Istanbul" (§3.9). Gate: §3.10.
Task IDs are stable; `→` lists hard dependencies.

## 1. Work breakdown

### E0 Spikes and foundations (Phase 0 tail)
| ID | Task | Depends on |
|---|---|---|
| P0-SPK-01 | Path B georeferenced streaming spike (**done, M0.1**) | — |
| P0-SPK-02 | Re-run spike with Google 3D Tiles + World Terrain on a real GPU; capture frame times and streaming holes at 250 kt / 500 ft and 300+ kt | API keys, GPU |
| P0-SPK-03 | UE 5.7 + Cesium for Unreal spike on Recommended spec; same route, same metrics | UE workstation |
| P0-SPK-04 | Spikes for Nanite Foliage, MegaLights, Substrate with fallbacks | P0-SPK-03 |
| P0-LIC-01 | Confirm licensing path: imagery, photogrammetry, AIRAC, Google terms | Q3–Q5 |

### E1 Geodesy and world frame
| ID | Task | Depends on |
|---|---|---|
| P1-GEO-01 | WGS84/ECEF/ENU library with tests (**done in Path B core**) | — |
| P1-GEO-02 | C++ twin of the geodesy library, cross-checked against the TS tests | P0-SPK-03 |
| P1-GEO-03 | EGM2008 geoid lookup; MSL display; national-geoid option | DS-063 |
| P1-GEO-04 | Sun/moon/star ephemeris validated to ≤ 0.1° against a reference ephemeris; TRT clock | — |
| P1-GEO-05 | Survey control set: reference coordinates for T0 landmarks and runway thresholds | DS-060, DS-031 |

### E2 Data pipeline
| ID | Task | Depends on |
|---|---|---|
| P1-PIP-01 | Pipeline skeleton: step runner, manifests, versioned outputs, CI | — |
| P1-PIP-02 | Terrain: Copernicus DEM ingest, bare-earth correction, tiling, coast conflation | DS-030 |
| P1-PIP-03 | Bathymetry merge and shoreline-consistent seabed | DS-032/033/034 |
| P1-PIP-04 | Imagery mosaic, colour balancing, water masks | DS-040/041, P0-LIC-01 |
| P1-PIP-05 | Building database: merge İBB + OSM + Overture footprints, heights, attributes | DS-050/051/052 |
| P1-PIP-06 | Height inference and QA against DSM/LiDAR | P1-PIP-05, DS-031 |
| P1-PIP-07 | Procedural building generator with the Istanbul style library (yalı, Pera masonry, RC apartment blocks, TOKİ towers, glass high-rise, industrial, mosques) | P1-PIP-05 |
| P1-PIP-08 | ML roof/facade/use classification | P1-PIP-04, P1-PIP-05 |
| P1-PIP-09 | T1 photogrammetry ingest, cleanup (cars, boats, cranes, water), exclusion polygons | P0-LIC-01 |
| P1-PIP-10 | Road/rail/ferry network extraction for traffic and lighting | DS-051, DS-054 |
| P1-PIP-11 | Vegetation: land cover + tree inventory → species scatter with seasons | P1-PIP-04, DS-050 |
| P1-PIP-12 | Automated QA report per run (§4) | P1-PIP-02…09 |
| P1-PIP-13 | POI dataset expansion to ~150 with reviewed positions (v0 **done**: 38 from Wikidata) | P1-GEO-05 |

### E3 Aviation data
| ID | Task | Depends on |
|---|---|---|
| P1-AVN-01 | AIP ingest: aerodromes, runways, thresholds, lighting, stands | DS-060/061 |
| P1-AVN-02 | Airspace, procedures, navaids, obstacles; AIRAC update job | P1-AVN-01 |
| P1-AVN-03 | Magnetic variation from WMM | DS-062 |
| P1-AVN-04 | Runway-vs-AIP QA (position, length, heading, elevation) | P1-AVN-01, P1-GEO-03 |

### E4 Hero content (T0)
| ID | Task | Depends on |
|---|---|---|
| P1-ART-01 | Landmark list to ~150 with reference packs and capture plan | P1-PIP-13 |
| P1-ART-02 | Capture campaign (SHGM permits, KVKK) | Q6 |
| P1-ART-03 | LTFM, LTFJ, LTBA (current + Heritage), LTBW airport models | P1-AVN-01 |
| P1-ART-04 | Bridges, towers, minarets rebuilt by hand; obstacle lighting | P1-ART-01 |
| P1-ART-05 | First 20 landmarks to T0 quality (vertical slice), then the rest | P1-ART-01 |

### E5 Runtime world
| ID | Task | Depends on |
|---|---|---|
| P1-RUN-01 | Streaming with predictive prefetch; budgets per spec | P0-SPK-03 |
| P1-RUN-02 | Sky, atmosphere, volumetric clouds, weather presets (Lodos, Poyraz, fog, convection) | P0-SPK-03 |
| P1-RUN-03 | Water: FFT ocean, fetch, Bosphorus current, wakes | P1-PIP-03 |
| P1-RUN-04 | Night lighting: streets, windows, floodlit monuments, obstacle and airport lights | P1-PIP-10, P1-AVN-01 |
| P1-RUN-05 | Seasons and vegetation rendering | P1-PIP-11 |
| P1-RUN-06 | First-pass traffic: roads, ferries, ships, taxiing aircraft | P1-PIP-10 |
| P1-RUN-07 | Live weather proxy (METAR/TAF) | DS-070 |

### E6 "Explore Istanbul" slice
| ID | Task | Depends on |
|---|---|---|
| P1-APP-01 | Free camera / drone (**prototype done**) | — |
| P1-APP-02 | Provisional C172 flight model | ADR-0002 spike |
| P1-APP-03 | Date/time/weather UI (**date/time prototype done**) | P1-RUN-02 |
| P1-APP-04 | Map with POIs and teleport (**teleport prototype done**) | P1-PIP-13 |
| P1-APP-05 | Basic photo mode | P1-RUN-01 |

### E7 QA and performance
| ID | Task | Depends on |
|---|---|---|
| P1-QA-01 | Scripted flythrough harness (**prototype done**: `?bench=bosphorus`) | — |
| P1-QA-02 | 50 calibrated reference viewpoints with real photographs | P1-GEO-05 |
| P1-QA-03 | Visual regression from fixed georeferenced cameras in CI | P1-RUN-01 |
| P1-QA-04 | Perf captures on Minimum / Recommended / Ultra rigs each milestone | hardware |

Critical path: P0-LIC-01 → P1-PIP-04/09 → P1-ART → §3.10 review. Everything on open
data (E1, P1-PIP-01/02/05/07/10, E3 once AIP access is settled) can start immediately.

## 2. Data acquisition and licensing plan
| Need | First choice | Fallback (always buildable) | Action / owner question |
|---|---|---|---|
| Terrain | LiDAR/DTM for the core (DS-031) | Copernicus DEM GLO-30 + bare-earth correction | Request quotes: İBB, HGM, vendors (Q3) |
| Imagery | Licensed ≤ 15 cm aerial (DS-040) | Sentinel-2 + procedural ground materials | Same quotes (Q3) |
| T1 mesh | Own/licensed photogrammetry | Procedural T2 buildings promoted into T1 | ADR-0008; Google custom licence enquiry (Q4) |
| Buildings | İBB + cadastral | OSM + Overture (ODbL obligations) | Read İBB portal terms per dataset |
| Aviation | Licensed AIRAC + charts | AIP Türkiye entered through our own ingest, if terms allow | Choose provider (Q5) |
| Weather | MGM + NWP | METAR/TAF + GFS/ECMWF open data | — |
| Hero capture | Drone/aircraft campaign | Photo-reference modelling from licensed imagery | SHGM permits, legal entity (Q6) |
| Brands | Licences per OEM/airline | Original names and liveries | Q7 |

Process: nothing enters the build before its `DATA_SOURCES.md` row is complete; ODbL-
derived databases are kept in separable layers; an in-game attribution screen is
generated from the register.

## 3. Privacy and safety
Faces and plates blurred in all captured imagery before it enters the pipeline; capture
flights avoid prohibited zones; military and sensitive sites show public exterior only.

## 4. QA plan for §3.10
| Criterion | Method | Automation | Pass |
|---|---|---|---|
| T0 landmarks ±1 m H / ±0.5 m V | Compare model anchor points with survey control (P1-GEO-05) | Script in pipeline QA | 100 % within tolerance |
| Runways match AIP | Threshold positions, length, true heading, elevation vs P1-AVN-01 | P1-AVN-04 | Exact to AIP precision |
| Coastline ±2 m (T1) / ±5 m (T2) | Hausdorff-style distance between generated shoreline and reference imagery shoreline | Pipeline QA | 95th percentile within tolerance |
| No floating/sunk structures | Footprint base height vs terrain under it; bridges/piers flagged for manual review | Pipeline QA | 0 violations > 0.3 m |
| 100 % building coverage | Reference footprints with no generated building | Pipeline QA | 0 missing |
| ≥ 95 % heights within ±2 m | Stratified random sample vs LiDAR/DSM | Pipeline QA | ≥ 95 % |
| 50 reference viewpoints | Render at known pose/date/time beside the photograph | Capture automated; approval is human | Owner sign-off |
| ≥ 60 fps, 1440p High, 250 kt / 500 ft, dusk | Scripted flythrough on Recommended rig; 1 % low reported | P1-QA-01/04 | avg ≥ 60, no holes, no pop < 2 km |
| Jets never outrun streaming | Same harness at 300–350 kt below 10,000 ft | P1-QA-01 | 0 frames with missing tiles in view |
| Sun/moon/stars ≤ 0.1°; TRT clock | Compare with reference ephemeris over a date grid | Unit test | max error ≤ 0.1° |

Until survey control and LiDAR exist, the accuracy rows cannot be evaluated; they are
reported as "not measurable yet", never as passing.
