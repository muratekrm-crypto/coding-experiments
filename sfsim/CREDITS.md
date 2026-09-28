# Credits and licences

San Francisco Flight uses the following software, data and assets. Each module's notes in
`docs/agents/<ID>.md` hold the full details. Because it includes GPL-2.0 FlightGear assets, the distributed
bundle as a whole is GPL-2.0-compatible.

## Software

* three.js — MIT
* JSBSim — LGPL-2.1 (compiled to WebAssembly, unmodified; binding in `tools/P/jsbsim_bind.cpp`)

## Ground data (terrain, bathymetry, imagery, masks)

Contains modified Copernicus Sentinel-2 data 2023–2025 (ESA). Satellogic EarthView (CC BY 4.0). USGS 3D Elevation Program DEMs and lidar point clouds (public domain). NOAA NCEI CUDEM topobathy (public domain). Mapzen/AWS Terrain Tiles (terrarium; sources incl. SRTM, GMTED, ETOPO1, 3DEP). ESA WorldCover 2021 map and S2 RGBNIR composites (CC BY 4.0). Overture Maps Foundation data incl. OpenStreetMap contributors (ODbL). X-Plane Scenery Gateway airport data via FlightGear fgdata (GPL).

## City data (buildings, trees, roads)

* Overture Maps Foundation, release 2026-09-23.1 — buildings, transportation, base (land use, infrastructure, water,
  land): © OpenStreetMap contributors (ODbL 1.0), Esri Community Maps (CC BY 4.0), Microsoft ML Buildings (ODbL),
  other Overture sources (CDLA Permissive 2.0).
* USGS 3DEP LiDAR (public domain): CA_SanFrancisco_1_B23, CA_CaliforniaGaps_3_B23, USGS_LPC_CA_NoCal_Wildfires_B5b_QL1_2018,
  CA_AlamedaCo_3_2021 (rasterised by A1).
* AWS Terrain Tiles (Mapzen/Tilezen, USGS 3DEP; public domain) — ground fallback.

## Flight physics (JSBSim)

JSBSim (LGPL-2.1), © the JSBSim team (Jon S. Berndt, Bertrand Coconnier, Agostino De Marco, David Culp, Erik Hofman et al.),
https://github.com/JSBSim-Team/jsbsim — compiled to WebAssembly unmodified (binding in `tools/P/jsbsim_bind.cpp`).
Aircraft FDMs: JSBSim repo `aircraft/c172p` and `aircraft/f16` (+ `engine/eng_io320`, `prop_75in2f`, `F100-PW-229`, `direct`;
JSBSim team, F-16 by Erik Hofman et al. from NASA TP-1538 data; LGPL-2.1 with JSBSim). A320: FlightGear A320-family FDE
(`FDE/`, `Systems/a320-{core,fbw,fcs,spoilers,cfm56-5b4-engine-fadec}.xml`, `Engines/cfm56-5b4_*`), © Josh Davidson (Octal450),
Jonathan Redpath, Matthew Maring et al., GPL-2.0 (https://github.com/Octal450/A320-family); the JS port of its
`a320-fbw-rules.xml` load-factor controller is derived from it (GPL-2.0).

## Aircraft models

* Cessna 172P: c172p-team (https://github.com/c172p-team/c172p) — Anders Gidenstam, Gilberto Agostinho, Wayne
  Bragg, Juan Vera del Campo, Clément de l'Hamaide and contributors. Pilot figure: FlightGear
  `Aircraft/Generic/Human` (fgdata, GPL-2.0).
* Airbus A320-family: Josh Davidson (Octal450), Jonathan Redpath, Matthew Maring, merspieler, Andrea Vezzali;
  3D/textures Semir Gebran (CaptB), Thorsten Herrmann (TH-555) — https://github.com/Octal450/A320-family.
* F-16: Erik Hofman, Martin "Pegasus" Schmitt, Pensacola, Nikolai V. Chr., J Maverick 16, Richard Harrison,
  Josh Davidson, Martien van der P., Jonathan Redpath, Gary Brown, Justin Nicholson, Enrico Castaldi, Timi,
  Barszczisbad, PH-JAKE, Bat Campion, LJQCN101 — https://github.com/NikolaiVChr/f16.
* meshoptimizer (MIT, build-time only), three.js GLTFLoader/MeshoptDecoder (MIT).

## Sky, lighting and post-processing

* Star catalogue + Milky Way outlines: **d3-celestial** 0.7.35 data (`stars.6.json`, `mw.json`,
  Hipparcos-derived), © 2015 Olaf Frohn, BSD-3-Clause. Embedded (compact binary) in `stardata.js`.
* Atmosphere: S. Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique"
  (EGSR 2020) — reimplemented; E. Bruneton's transmittance parametrisation.
* Sun: NOAA solar calculator (Meeus); Moon: J. Meeus, *Astronomical Algorithms* ch. 47.
* GTAO: Jimenez et al. 2016 (+ XeGTAO notes); bloom: Jimenez 2014 (CoD AW); FXAA: T. Lottes;
  CAS: AMD FidelityFX (MIT); ACES fit: S. Hill; AgX: three.js/Blender implementation (MIT).

## Terrain and water rendering

All textures are generated at runtime (no files). Algorithms: CDLOD (F. Strugar 2009), Tessendorf
"Simulating Ocean Water" (2001), JONSWAP (Hasselmann et al. 1973), LEAN mapping (Olano & Baker 2010),
GGX (Walter et al. 2007), oblique near-plane clipping (E. Lengyel 2005). Mock heights (dev only, not
shipped): Mapzen/AWS Terrain Tiles (terrarium), © contributors per their attribution (USGS 3DEP, NOAA…).

## Clouds and weather

* Cloud modelling/lighting after A. Schneider & N. Vos, "The Real-Time Volumetric Cloudscapes of Horizon Zero Dawn"
  (SIGGRAPH 2015) and GPU Pro 7; S. Hillaire, "Physically Based Sky, Atmosphere and Cloud Rendering in Frostbite"
  (SIGGRAPH 2016); multiple-scattering octaves after Wrenninge et al. (Oz, 2013). All code reimplemented; noise
  generated procedurally at runtime (no third-party assets).
* Blue noise: void-and-cluster, R. Ulichney (1993), reimplemented.

## City rendering

* earcut — Mapbox, ISC licence (copy from three.js r186 `src/extras/lib/earcut.js`).
* Data: A2 (Overture Maps Foundation incl. OpenStreetMap contributors ODbL, USGS 3DEP LiDAR), A1 (imagery/masks).

## Landmarks

* Overture Maps Foundation data (buildings, building parts incl. OSM contributors' 3D models of the Golden Gate towers, transportation segments, infrastructure): ODbL / CDLA Permissive 2.0 — © OpenStreetMap contributors, Overture Maps Foundation.
* Terrain heights: A1's tiles (USGS 3DEP). Everything else (geometry, textures) is procedural code by E.

## SFO airport

* Airport layout, linear features, signs, lighting codes: **X-Plane Scenery Gateway** KSFO/KOAK via FlightGear
  `fgdata/Airports/apt.dat.gz` (GPL-2.0).
* Gate positions: Overture Maps Foundation / **OpenStreetMap contributors** (`aeroway=gate`, ODbL).
* Parked airliners: **FlightGear AI aircraft** (fgdata `AI/Aircraft`, GPL-2.0): 737-800 (Brett Harrison et al.),
  A320/A321, 777-300ER, 787-8/-9 and their livery authors; converted with agent M's converter.
* Everything else (tower, jet bridges, piers, signs, markings, lights) is procedural.

## Traffic

* AI airliner models and liveries: **FlightGear AI aircraft** (fgdata `AI/Aircraft`, GPL-2.0) — 737-300 Southwest,
  ERJ-175 United Express / Alaska, A350-900 Singapore, 747-400 Lufthansa (converted by I with agent M's converter), plus
  F's 15 conversions (737-800, A320/A321, 777-300ER, 787-8/-9 liveries; see F.md). Livery/model authors per fgdata.
* Road graph: A2 (Overture Maps Foundation / OpenStreetMap contributors, ODbL). Bridge lanes: E. Taxi network/stands: F
  (X-Plane Scenery Gateway apt.dat via fgdata, GPL-2.0; OSM gates).
* Everything else (vehicles, boats, wakes, lights, simulation) is procedural code by I.

## UI, cameras and audio

* Sounds: FlightGear c172p (c172p team), A320-family (Josh Davidson et al.; CFM56 recordings by SASA), F-16 (FlightGear F-16 team; Timi, GEED, FGUK sound sets), fgdata base sounds — all **GPL-2.0**.
* Thumbnails: FlightGear c172p preview, A320-family splash, F-16 splash screenshots — **GPL-2.0**.
* Hero placeholders and icons: original work (icon paths in the style of Feather/Lucide, MIT).

