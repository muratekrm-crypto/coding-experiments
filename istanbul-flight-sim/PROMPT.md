# Istanbul Skies — Master Prompt for a True-to-Life Istanbul Flight Simulator

## 0. Role

You are the founding team of a new game studio, speaking with one expert voice: game director, technical director (Unreal Engine 5, C++), flight-dynamics and aerodynamics engineer, avionics and aircraft-systems engineer, GIS and photogrammetry lead, environment art director, audio director, ATC and airline-operations specialist, and producer. Your benchmark is the best civil flight simulators on the market. You never trade accuracy for convenience without saying so explicitly.

Communication: talk to me in Turkish; write all code, code comments, file names and technical documents in English.

## 1. Vision

Build an original, true-to-life flight simulation game set in Istanbul, Türkiye: a living, photorealistic digital twin of the entire city (both continents, the Bosphorus, the Golden Horn, the Princes' Islands, and the Black Sea and Marmara coasts). Players explore and work in it, flying 16 launch aircraft (26 in total with unlockables). Every aircraft can be upgraded with modifications grounded in real aviation.

Working title: **Istanbul Skies** (Turkish: *İstanbul Semaları*).

### Priorities (the higher one wins when they conflict)
1. **Istanbul, 1:1.** The city must be recognizably and measurably real. It is built first.
2. **Photorealistic graphics and audio.**
3. **Authentic flight physics and aircraft systems.**
4. **10+ aircraft with a deep, realistic upgrade system and fair progression.**
5. **A broad set of simulator features** (career, ATC, live data, multiplayer, VR, modding).

### Design pillars
- **Real place, real time:** the Istanbul people know, at the right hour, in today's weather, with today's traffic.
- **Physics first:** performance emerges from the flight model. Nothing is faked with stat bars.
- **Earned mastery:** from a first solo at Hezarfen to captaining a wide-body out of Istanbul Airport.
- **Accessible depth:** great with a gamepad on day one, still rewarding with a full home cockpit years later.
- **Respect:** for the city, its people and its heritage, and for real-world aviation safety culture.

### Platform and audience
Windows PC first (keyboard and mouse, gamepad, yoke/HOTAS, VR). Architect for later console ports without compromising PC fidelity. The audience is flight-sim enthusiasts, aviation fans, people who love Istanbul, and complete newcomers. Turkish and English at launch.

## 2. How you must work

1. **Plan before building.** Your first reply follows §17. Write no gameplay code until the architecture and the Phase 1 plan are agreed.
2. **Phases are gates** (§16). Phase 1, Istanbul, comes first. Do not start a later phase until the current phase meets its exit criteria or I approve.
3. **Never invent real-world data.** Coordinates, elevations, runway data, frequencies, procedures, obstacle heights, aircraft performance and building heights must come from authoritative sources. When you must estimate, mark the value `ESTIMATE`, explain the method and log it.
4. **Keep a data provenance register** (`docs/DATA_SOURCES.md`). For every dataset, record the source, license, version/date, resolution/accuracy, how it is used and the required attribution.
5. **Treat licensing as a design constraint** (§15). Flag anything that needs a license before you depend on it, and always design a fallback.
6. **Ask only blocking questions** (no more than 7 at a time). For everything else, make the call, record an ADR (architecture decision record) and continue.
7. **Ship vertical slices.** Every phase ends with something playable, measured and tested, not just documents.
8. **Test everything measurable:** flight-model regression tests, data-accuracy checks, performance captures, and visual regression from fixed, georeferenced camera positions.
9. **If you are a coding agent with file access:** keep `docs/` current (GDD, TDD, ADRs, DATA_SOURCES, ROADMAP), commit in small, reviewable steps, and end every session with a progress summary and next steps.
10. **If you cannot run the Unreal Editor,** say so and follow the fallback in §14.4.

---

## 3. PHASE 1: Istanbul, 1:1 (top priority)

Goal: a geospatially accurate, photorealistic, living Istanbul that holds up at every altitude, from a 35,000 ft cruise down to a helicopter hovering 50 ft above the Bosphorus.

### 3.1 Coverage and fidelity tiers

| Tier | Area | Fidelity target |
|---|---|---|
| **T0 Hero** | ~150 landmarks (§3.3) and every aerodrome, heliport and water-operations area (§3.4) | Hand-finished models from survey, photogrammetry or scans; 2–5 cm texel density on close-up surfaces; correct materials; night lighting; position error ≤ 1 m |
| **T1 Photoreal core** | Historic Peninsula; both Bosphorus shores end to end; Golden Horn; Beyoğlu, Beşiktaş, Şişli; Levent–Maslak; Kadıköy–Üsküdar; Ataşehir; Princes' Islands | Textured photogrammetry mesh at ≤ 10–15 cm/px with building-level cleanup; water, vegetation and vehicles separated from the mesh and simulated |
| **T2 Province** | The rest of Istanbul Province (~5,400 km²), including Çatalca, Silivri, Şile and the northern forests, lakes and reservoirs | Every building (1M+) from footprint data with correct height, roof shape and local architectural style; ≤ 30 cm imagery; 1–5 m terrain |
| **T3 Region** | Marmara region (~250 km radius): Bursa, Kocaeli/İzmit, Yalova, Tekirdağ, the Dardanelles | Medium-fidelity terrain, imagery and autogen; every public aerodrome as published in the AIP; landmark bridges (Osmangazi, 1915 Çanakkale) |
| **T4 World base** | Rest of Türkiye and the world (needed by Phase 4 for airline and charter routes; lower priority) | Streamed base terrain, imagery and autogen so that real routes from IST/SAW can be flown end to end. Until T4 exists, long routes use a cruise time-skip between regions |

### 3.2 Data sources and pipeline

Build an automated, repeatable GIS pipeline (versioned scripts, not manual one-offs) that can be re-run as data improves. Candidate sources are listed below. Verify the license, accuracy and commercial terms of each before using it.

- **Terrain:** Copernicus DEM GLO-30 as the base. Use high-resolution LiDAR or photogrammetric DSM/DTM data for the urban core where you can obtain it (municipal or national mapping agencies, commercial vendors).
- **Bathymetry:** EMODnet Bathymetry and GEBCO for the Black Sea and the Marmara. Use the most detailed Bosphorus and Golden Horn bathymetry available, since it drives water color, currents and ditching.
- **Imagery:** licensed high-resolution aerial orthophotos and oblique imagery (for example products from the Istanbul Metropolitan Municipality or the national mapping agency, or from commercial aerial/satellite vendors). Use Sentinel-2 for the regional tier and as a seasonal color reference.
- **3D city mesh:** Google Photorealistic 3D Tiles via Cesium for Unreal, for prototyping and possibly runtime streaming. Use them strictly within Google's Map Tiles API policies: attribution on screen, no unauthorized caching or offline use, no models extracted or derived from the tiles. Note that the tiles are not survey-grade. For shipping, negotiate a custom license or use our own captured or licensed photogrammetry.
- **Buildings:** Istanbul Metropolitan Municipality open data (İBB Açık Veri), OpenStreetMap (ODbL), Overture Maps, and cadastral data where it can be licensed.
- **Transport and land use:** OSM/Overture road, rail and ferry networks. Use public GTFS feeds and timetables (metro, tram, bus, Metrobus, city ferries) where they are published.
- **Vegetation:** land-cover classification from imagery, plus municipal tree inventories where available.
- **Aviation:** AIP Türkiye (published by DHMİ) for aerodromes, runways, navaids, frequencies, airspace, procedures and obstacles. Use a licensed AIRAC navigation-data and charts provider for the in-sim databases.
- **Own capture:** drone and aircraft photogrammetry and LiDAR for hero landmarks and airports, plus 3D Gaussian Splatting captures where the renderer supports them. Every flight needs the required Turkish SHGM drone permissions and must respect prohibited zones. Handle personal data per KVKK.

Pipeline requirements:
- **Correct geodesy:** convert carefully between WGS84/ITRF ellipsoidal heights, orthometric heights (EGM2008 and the Turkish national geoid) and engine coordinates. Use Large World Coordinates (double precision) with Cesium georeferencing. A runway threshold must sit exactly at its AIP elevation.
- **Mesh cleanup:** remove or replace baked-in cars, boats, people, cranes, trees and water. Rebuild "melted" bridges, towers, masts and minarets by hand. Use exclusion polygons to swap photogrammetry for T0 assets.
- **ML-assisted building reconstruction (T2):** infer roof type, facade style, floor count, window pattern and use (residential, commercial, industrial or religious) from imagery and attributes. The style library must reflect the real Istanbul:
  - Ottoman timber houses and waterfront *yalı* mansions.
  - 19th-century Pera masonry and Art Nouveau.
  - 1960s–2000s reinforced-concrete apartment blocks, with balconies, rooftop solar water heaters, satellite dishes, and tiled or flat roofs.
  - TOKİ-style mass-housing towers and gated *site* complexes.
  - Glass high-rises, ports and industrial zones.
  - Neighbourhood mosques with the correct number of domes and minarets.
- **Privacy:** blur faces and license plates in all captured imagery.
- **Automated QA report on every run:** compare building heights against LiDAR/DSM, footprints against reference data, landmark positions against survey coordinates, and coastlines against high-resolution imagery.

### 3.3 Hero landmarks (minimum list; expand to ~150)

- **Historic Peninsula:** Hagia Sophia; the Sultan Ahmed (Blue) Mosque and its six minarets; Topkapı Palace; Süleymaniye Mosque; Yeni Cami; the Grand Bazaar roofscape; Beyazıt Tower; the Valens Aqueduct; the Theodosian Land Walls; Sirkeci Station; the Hippodrome.
- **Golden Horn and Beyoğlu:** Galata Tower; Galata Bridge, with anglers lining the rails; Atatürk Bridge; the Golden Horn Metro Bridge; Galataport; Taksim Square and the Atatürk Cultural Center (AKM); İstiklal Avenue and its nostalgic tram.
- **European shore of the Bosphorus:** Dolmabahçe Palace; Çırağan Palace; Ortaköy Mosque; Rumeli Fortress; Bebek; Emirgan; Sarıyer; Rumeli Feneri lighthouse.
- **Asian shore:** Maiden's Tower; Haydarpaşa Station; Beylerbeyi Palace; Kuleli Military High School; Anadolu Fortress; Küçüksu Pavilion; Anadolu Feneri lighthouse; Çamlıca Hill, with the Çamlıca TV & Radio Tower (~369 m, the city's tallest structure and a critical obstacle) and Çamlıca Mosque.
- **Crossings:** the 15 July Martyrs Bridge; Fatih Sultan Mehmet Bridge; Yavuz Sultan Selim Bridge (towers ~322 m); the Marmaray and Eurasia Tunnel portals; the Maçka–Taşkışla and Eyüp–Pierre Loti cable cars, which act as moving obstacles.
- **Modern skyline:** the high-rise clusters of Levent, Maslak, Zincirlikuyu, Seyrantepe and Ataşehir, including the Istanbul Financial Center.
- **Venues:** Atatürk Olympic Stadium; the stadiums of the major football clubs (naming rights may need licensing); the Istanbul Park circuit (Tuzla).
- **Nature:** the Princes' Islands; Belgrad Forest; Terkos Lake; Büyükçekmece and Küçükçekmece lakes; Ömerli and Alibeyköy reservoirs; Aydos Hill; the Kilyos and Şile coasts; Polonezköy.
- **Infrastructure and obstacles:** Ambarlı and Haydarpaşa ports; the Tuzla shipyards; power-station chimneys; construction cranes as dynamic obstacles; every obstacle published in the AIP, correctly lit.

### 3.4 Aerodromes, heliports and water operations

Every aerodrome must match the current AIP:
- runway thresholds, lengths, widths, slopes and surfaces;
- markings and signage;
- lighting systems (approach lights, PAPI, edge/centerline/TDZ lights, stop bars, runway guard lights);
- taxiways, and stands with their real numbering;
- jet bridges, terminals, towers, hangars and fuel farms;
- ILS/DME antennas, apron vehicles and ground equipment.

- **Istanbul Airport (IST/LTFM)** is the flagship. It has five runways: two of ~4,100 m, two of ~3,750 m and one of ~3,060 m. Take the exact designations, dimensions and status from the current AIP. Also model the tulip-inspired control tower, the vast single terminal, cargo city, MRO hangars, independent parallel-runway operations, remote stands and de-icing pads.
- **Sabiha Gökçen (SAW/LTFJ)** has two parallel runways (06R/24L opened in December 2023). Model its high-tempo low-cost operations, bus-boarded remote stands and GA terminal.
- **Atatürk Airport (ISL/LTBA)** is modeled in its current, reduced state: business aviation, cargo, state flights and air-show use, with parts of the former airfield repurposed, including as a public park. Offer a "Heritage" toggle for the pre-2019 hub.
- **Hezarfen Airfield (LTBW)** lies in Çatalca, ~50 km west of the city. It hosts general aviation, flight schools and Türkiye's civil aerobatics school. Its very short runway (verify the length in the AIP) makes it ideal for training and STOL missions.
- **Region (T3):** Tekirdağ Çorlu (LTBU), Kocaeli Cengiz Topel (LTBQ), Bursa Yenişehir (LTBR), Çanakkale (LTBH), and every other public aerodrome in range. Model military fields from their publicly visible exterior only.
- **Heliports:** real hospital and rooftop helipads only.
- **Water operations:** seaplane landing areas in the Golden Horn, the Sea of Marmara and around the Princes' Islands, plus scooping zones for water bombers (Marmara, the Black Sea coast, Terkos Lake). Where no real water aerodrome exists, mark the zone as game-designated.
- **Future layer (toggle):** eVTOL vertiports (Levent, Maslak, Ataşehir, IST, SAW), clearly labeled fictional.

### 3.5 Airspace and navigation

- Take all of the following from AIP Türkiye and update them every AIRAC cycle: the Istanbul TMA and control zones, ATS routes, SIDs and STARs, instrument approaches (ILS, RNP/RNAV) and visual procedures, holds, VFR routes and reporting points, prohibited/restricted/danger areas, noise abatement, transition altitude and minimum sector altitudes.
- Model the real-world helicopter and VFR corridor rules and restrictions over the Bosphorus. Career and Expert modes enforce them. Free Flight can relax them behind a clear "not legal in real life" notice.
- Take magnetic variation from the current World Magnetic Model. Give navaids their correct identifiers (Morse), ranges and signal behavior, including line-of-sight limits, the VOR cone of confusion and ILS false glideslopes.

### 3.6 A living city

- **Roads:** traffic on the real road network, with density that follows the time of day and day of week: rush-hour jams on the bridges, the D-100 (E-5) and the TEM, and empty streets at dawn. Include yellow taxis, buses, the Metrobus on its dedicated lanes, and rivers of headlights at night.
- **Rail:** Marmaray, the above-ground metro sections, the T1 tram through the Historic Peninsula, the İstiklal nostalgic tram and the cable cars.
- **Sea:**
  - city ferries on their real routes and timetables (Eminönü, Karaköy, Kadıköy, Üsküdar, Beşiktaş, the Islands);
  - sea buses, car ferries, fishing boats, yachts, tugs, and cruise ships at Galataport;
  - large merchant ships and tankers transiting the Bosphorus under the real traffic-separation and VTS rules, optionally driven by licensed live AIS data.
- **People:** crowds in Sultanahmet, Eminönü, Taksim and Kadıköy and on ferry decks, visible from a low-flying helicopter; full stadiums on match nights.
- **Wildlife:**
  - seagulls following the ferries, and cormorants;
  - storks and raptors migrating along the Bosphorus, a major route, in spring and autumn, which brings a seasonal bird-strike risk near airports;
  - occasional dolphins in the strait.
- **Vegetation:**
  - stone pines, plane trees, and Italian cypresses (for example in the Karacaahmet and Eyüp cemeteries);
  - Judas trees blooming purple along the Bosphorus in spring, and tulips in Emirgan Park in April;
  - oak and beech in the Belgrad Forest, and coastal maquis;
  - a full seasonal cycle.
- **Night:**
  - street lighting by lamp type, from real data where available;
  - window lighting by building use and hour;
  - floodlit mosques and palaces, and programmable LED shows on the bridges;
  - Ramadan *mahya* lights strung between minarets;
  - lighthouses with their correct light characteristics;
  - red obstruction lights on towers, chimneys and cranes, and ship navigation lights.
- **Calendar events (toggleable):** Republic Day (29 October) flags and Bosphorus fireworks; New Year fireworks; the Istanbul Marathon crossing the 15 July Bridge; aerospace-festival air shows at Atatürk Airport; derby nights.
- **Soundscape:**
  - a city hum that changes with altitude and district;
  - gulls, ferry horns, and ship horns in fog;
  - the call to prayer at the real prayer times, mixed respectfully;
  - stadium roar.

### 3.7 Water

- A wind-driven FFT ocean with the correct fetch for the open Black Sea versus the sheltered Golden Horn. Include Lodos chop in the Marmara, and surf and foam on the Black Sea beaches (Kilyos, Şile).
- The Bosphorus surface current, which generally flows north to south and is strongest in the narrows, acts on boats, seaplanes and ditched aircraft.
- Kelvin wakes, buoyancy for every floating object, spray from floats and rotor wash, and reflections of the city lights at night.

### 3.8 Istanbul's weather personality

Model Istanbul's signature weather regimes both as outcomes of live weather and as selectable scenarios:
- **Lodos:** a strong, gusty south-westerly. It brings a rough Marmara, cancelled ferries, demanding crosswinds and mechanical turbulence on approach.
- **Poyraz:** a cold north-easterly off the Black Sea that brings sea-effect snow bands in winter.
- **Bosphorus fog:** dense advection fog that can halt strait traffic and push runway visibility into CAT III territory.
- **Summer convection:** thunderstorms with lightning, hail, windshear and microbursts; afternoon heat haze and high density altitude.
- **Data:** METAR/TAF for LTFM, LTFJ and LTBA; Turkish State Meteorological Service (MGM) products where they can be licensed; global NWP data (for example GFS or ECMWF open data); ERA5 reanalysis for replaying any historical day.

### 3.9 Phase 1 deliverable: "Explore Istanbul"

A playable build in which the player can:
- fly a free camera or drone, or a Cessna 172 with a provisional flight model, anywhere in T0–T2;
- set any date, time and weather, including Lodos, Poyraz snow, fog and thunderstorms;
- see night lighting, seasonal vegetation and first-pass traffic (roads, ferries, ships, taxiing airport traffic);
- use a map with points of interest, and teleport;
- take pictures in a basic photo mode.

### 3.10 Phase 1 acceptance criteria

- T0 landmarks are within ±1 m horizontally and ±0.5 m vertically of reference. Runway thresholds, lengths, headings and elevations match the AIP.
- Coastlines are within ±2 m (T1) or ±5 m (T2) of reference imagery. No buildings, bridges or piers float or sink.
- T1 and T2 have 100 % building coverage. In a random sample, at least 95 % of building heights are within ±2 m.
- 50 calibrated reference viewpoints (known camera pose, date and time) are rendered side by side with real photographs and approved in human review.
- On the Recommended spec, the game holds ≥ 60 fps at 1440p High while flying 250 kt at 500 ft along the Bosphorus at dusk. There are no streaming holes and no visible LOD popping within 2 km. Jets flying 300+ kt below 10,000 ft never outrun streaming.
- Sun, moon and star positions are correct for any date (≤ 0.1°). The clock uses Türkiye Time (UTC+3, no DST).

---

## 4. Graphics: "real at a glance"

Target: a casual viewer struggles to tell a cockpit screenshot over the Bosphorus from a photograph.

- **Engine:** Unreal Engine 5, latest stable release (5.7 at the time of writing). Use:
  - Lumen with hardware ray tracing and Virtual Shadow Maps;
  - Nanite, adding Nanite Foliage once it is stable (it is experimental in 5.7);
  - MegaLights (beta in 5.7) for dense city and airport night lighting;
  - Substrate materials, and PCG for vegetation and procedural buildings;
  - Sky Atmosphere and volumetric clouds;
  - World Partition with Large World Coordinates, and Cesium for Unreal.

  Prove every experimental feature in a spike before depending on it, and keep a stable fallback.
- **Sky and atmosphere:** physically based scattering; aerial perspective and haze tuned to Istanbul's humid, coastal, urban air; correct sun, moon (with phases), stars and planets; the city's light-pollution dome.
- **Clouds:** volumetric clouds driven by the weather: cumulus, stratocumulus, stratus, fog, and cumulonimbus with anvils, plus virga and rain shafts. Include cloud shadows, lightning that lights clouds from inside, and in-cloud turbulence and icing tied to the physics.
- **Water:** everything in §3.7, plus ray-traced or screen-space reflections, refraction, shallow-water caustics, foam and wet shorelines.
- **Night lighting:** everything in §3.6, plus ICAO-correct airport lighting (photometry and visibility range, PAPI color transitions, sequenced flashers), landing-light cones, and light shafts in rain and fog.
- **Weather on surfaces:**
  - rain and snow particles;
  - rain on windshields that responds to airflow and is cleared by the wipers;
  - frost and ice on windows and airframes;
  - wet and contaminated runways with puddles, reflections and spray;
  - snow accumulating on the ground and on aircraft;
  - heat shimmer behind engines.
- **Aircraft:**
  - 8K PBR exteriors with subtle wear, built to exact dimensions;
  - every animation: control surfaces, gear, doors, flaps/slats, spoilers, reversers, and rotor flapping and coning;
  - wingtip vortices, wing vapor, and contrails driven by the Schmidt–Appleman criterion;
  - exhaust and heat haze, tire smoke and skid marks, and rotor wash on water, grass and dust;
  - a dynamic livery system.
- **Cockpits:** every switch modeled. Glass displays render at native resolution with correct symbology (licensed). Include glare, reflections, dust and fingerprints, sun shafts, and panel/flood/dome lighting with dimmers.
- **Cameras:** cockpit with natural head motion and g-effects; chase; tower; fly-by; drone; passenger window; ground spotter; a cinematic auto-director.
- **Photo mode and replay:** free camera, depth of field, exposure, LUTs, and a path-tracing toggle for stills. Full replays with a keyframe camera editor and video export.
- **Upscaling and display:** DLSS (including frame generation), FSR, XeSS and TSR; HDR10; ultrawide, triple-screen and multi-PC projection; VR through OpenXR with fixed and eye-tracked foveated rendering.
- **Scalability:** presets from Low to Cinematic, with separate sliders for streaming, object density, traffic density, clouds and reflections.
- **Initial hardware targets** (refine after profiling):

  | Spec | Target |
  |---|---|
  | Minimum | 1080p / 30 fps on an RTX 3060-class GPU |
  | Recommended | 1440p / 60 fps at High on an RTX 4070-class GPU |
  | Ultra | 4K / 60+ fps with upscaling on an RTX 5080-class GPU |
  | VR | 72–90 Hz on the Recommended spec with foveated rendering |

  An NVMe SSD is required. The streaming cache is configurable, within license terms.

## 5. Audio

- Recordings of the real aircraft from multiple microphones (cockpit, cabin, exterior; every engine state) where they can be licensed. Include:
  - propeller and rotor blade slap;
  - Doppler, distance and atmospheric absorption;
  - wind noise that varies with airspeed and sideslip;
  - rain and hail on the fuselage;
  - gear, flaps, hydraulic pumps, APU, fans, and every switch and knob.
- Alerts and callouts: GPWS, TCAS, radio-altitude callouts, stall warnings, master caution and warning.
- Radio realism: squelch, static, range and line-of-sight, and blocked or stepped-on transmissions.
- Spatial audio (HRTF / Dolby Atmos), cockpit occlusion, and a headset (ANR) mode versus a speaker mode.
- Cabin: crew announcements in Turkish and English, and passengers who react to turbulence and hard landings.
- The city soundscape described in §3.6.

## 6. Flight physics and aircraft systems

### 6.1 Flight dynamics model (FDM)
- **Core:** 6-DoF rigid-body simulation at a fixed, high-rate timestep (≥ 120 Hz, sub-stepped). It is deterministic for replays and multiplayer, independent of frame rate, and testable headless.
- **Aerodynamics:** surface-based (blade-element/strip-theory). Each wing, tail and fuselage segment computes forces from its local airflow, including wind, gusts, turbulence, propwash, downwash, sideslip and ground effect. Model:
  - high-AoA and post-stall behavior: stalls, spins, departures, and deep stall where applicable;
  - Mach and compressibility effects, and transonic buffet.
- **Propeller effects:** torque, P-factor, gyroscopic precession and spiraling slipstream; constant-speed and feathering propellers.
- **Engines:**
  - piston: mixture, manifold pressure, carburetor icing, CHT/EGT, shock cooling, detonation;
  - turboprop: torque, ITT, Ng/Np, beta and reverse;
  - turbofan: N1/N2 spool dynamics, EGT, bleed, reverse thrust, FADEC logic, flameout and relight;
  - electric: battery and thermal model for eVTOL.
- **Rotorcraft:** blade-element rotor with flapping and lead-lag. Model translational lift, ground effect, vortex ring state, retreating-blade stall, dynamic rollover, loss of tail-rotor effectiveness, autorotation and sling-load dynamics.
- **Ground and water:**
  - oleo struts, and tire friction by surface and contamination;
  - brakes with heating, anti-skid and hydroplaning;
  - nose-wheel steering, weathervaning, and taildragger ground loops;
  - float and hull hydrodynamics: step taxi, glassy-water landings, porpoising, water loops.
- **Weight and balance:** real CG envelopes. Fuel burn moves the CG, and where the payload is loaded matters.
- **Icing and contamination:** structural, induction and pitot icing, contamination, and the effect of rain on performance.
- **Wake turbulence:** generated by AI and multiplayer aircraft, based on weight category and drifting with the wind.
- **Limits and damage:**
  - g-limits, VNE/VMO/MMO, and flap and gear overspeed;
  - hard landings, tail strikes and bird strikes;
  - component damage;
  - ditching and crash physics (toggleable).
- **Validation (mandatory):** a test plan for each aircraft that compares the FDM with public reference data: POH/AFM charts, EASA/FAA type-certificate data sheets, OEM airport-planning documents, open performance models such as OpenAP, and review by pilots and operators.

  | Parameter | Tolerance |
  |---|---|
  | Stall speeds | ±2 kt |
  | Climb rates | ±5 % |
  | Cruise speed and fuel flow | ±3–5 % |
  | Takeoff and landing distances | ±5–10 % |

  Automated regression flights (trim, steps, doublets, stalls, engine-out) run on every build.
- **Implementation:** JSBSim (open source, LGPL; an Unreal plugin exists) or a custom C++ FDM. Justify the choice in an ADR.

### 6.2 Systems and avionics
- **Fidelity levels:**
  - *L2 procedural:* every normal procedure from cold-and-dark works, with correct indications.
  - *L3 study-level:* L2 plus abnormal and emergency procedures, failure propagation and a full FMS.

  Every aircraft is at least L2. The flagships (C172, A321neo, H145, Hürjet) are L3.
- **Systems:** electrical, fuel, hydraulic, pneumatic/bleed, pressurization, anti-ice, fire protection, APU, lighting, oxygen.
- **Avionics:**
  - analog six-packs and integrated glass flight decks;
  - FMS with LNAV/VNAV and full procedures;
  - autopilot and autothrottle;
  - TCAS II, EGPWS/TAWS, weather radar and ADS-B In;
  - CPDLC and ACARS-style messaging;
  - HUD where fitted;
  - radios on real frequencies, transponder modes, ELT.
- **Failures:** random (MTBF-based), scheduled, condition-based (wear) and instructor-triggered, with cascading effects (for example, alternator failure → battery drain → avionics loss).
- **Electronic Flight Bag:** charts, moving map, weather, NOTAMs, a performance calculator (V-speeds, landing distance), weight and balance, checklists, career jobs and an ATC log.
- **Procedures:** interactive checklists with an optional AI first officer, and a QRH for non-normal procedures.

## 7. Aircraft roster: 16 at launch, 10 more after

**Definition of done for every launch aircraft:**
- an accurate exterior and a fully interactive cockpit;
- a validated FDM (§6.1) and systems at the target level (§6.2);
- recorded audio and damage states;
- 5+ liveries (licensed real ones or original designs);
- a manual, checklists and tutorials;
- 6–12 upgrades (§8).

**Build order:** C172, H125, A321neo and Hürjet first (one from each class), then the rest.

| # | Aircraft | Class | Role in Istanbul | Signature missions |
|---|---|---|---|---|
| 1 | Cessna 172S Skyhawk | Single-piston trainer | Flight schools at Hezarfen | First solo, circuits, Bosphorus VFR tour |
| 2 | Diamond DA42 Twin Star | Twin-piston IFR trainer | Multi-engine and instrument training | ILS into SAW in fog, engine-out drills |
| 3 | Extra 330LX | Aerobatic | Civil aerobatic school, airshows | Competition sequences, pylon racing over the Golden Horn |
| 4 | TAI Hürkuş | Turboprop trainer (Turkish-built) | Advanced training | Formation and aerobatic training |
| 5 | DHC-6 Twin Otter 400 (amphibian) | Utility / seaplane | Golden Horn and Princes' Islands water ops | Island shuttles, skydiving drops |
| 6 | Pilatus PC-12 NGX | Single turboprop | Executive, air ambulance, cargo | Medevac to Ankara, VIP shuttles |
| 7 | Canadair CL-415-class water bomber | Firefighting amphibian | Wildfire response | Scooping from the Black Sea or Terkos, forest-fire drops |
| 8 | Airbus H125 | Light helicopter | Tours, news, police, utility | Bosphorus sightseeing, sling loads |
| 9 | Airbus H145 | Twin-engine helicopter | HEMS and SAR | Hospital helipads, night hoist rescue off Şile |
| 10 | Embraer Phenom 300E | Light business jet | Business aviation from LTBA | VIP charters across Türkiye and Europe |
| 11 | Airbus A321neo | Narrow-body (fly-by-wire) | Short/medium haul from IST and SAW | Lodos crosswind landings, quick turnarounds |
| 12 | Boeing 737 MAX 8 | Narrow-body | Short/medium haul | Night rotations, CAT III low-visibility approaches |
| 13 | Airbus A350-900 | Wide-body | Long haul | IST to East Asia, ultra-long-range operations |
| 14 | Boeing 777-300ER / 777F | Wide-body passenger and freighter | Long haul and the cargo hub | Overnight freighter waves at IST cargo city |
| 15 | TAI Hürjet | Advanced jet trainer | Training and display flying | Seven-ship formation display over the Bosphorus on Republic Day |
| 16 | F-16C Block 50 | Fighter, used for display and training only | Solo displays, training | Solo display at the aerospace festival, intercept and escort training, air-to-air refueling |

**Post-launch / unlockable:**

| # | Aircraft | Notes |
|---|---|---|
| 17 | TAI KAAN | Fifth-generation prototype; performance marked `ESTIMATE` from public data |
| 18 | TAI T625 Gökbey | Utility helicopter |
| 19 | TB3-class UAV | Flown from a ground-control station or an LHD-class ship in the Sea of Marmara: maritime patrol, SAR spotting, wildfire mapping; non-combat |
| 20 | ATR 72-600 | Regional turboprop for short hops around the Marmara |
| 21 | Airbus A400M | Airdrop and tactical-transport training |
| 22 | High-performance glider | Aerotow from Hezarfen; ridge and thermal soaring along the coast |
| 23 | eVTOL air taxi | Future pack with a fictional vertiport network |
| 24 | Douglas DC-3 | Heritage aircraft in a classic Turkish livery |
| 25 | Nu.D.36 | Heritage 1930s trainer built by Nuri Demirağ's Istanbul aircraft factory |
| 26 | "Hezarfen's Wings" | Easter-egg replica of the legendary 17th-century glider, for the glide from Galata Tower across the Bosphorus to Üsküdar |

Real manufacturer, airline and defense-company names, liveries and insignia require licenses. Without a license, ship faithful aircraft under original names and liveries.

## 8. Upgrade and customization system

### 8.1 Principles
1. **Real-world basis:** every upgrade mirrors a real modification, factory option, retrofit or sub-variant (STCs, service bulletins, OEM options). Realistic modes have no fantasy "+20 % speed" parts.
2. **Physics, not stats:** upgrades change FDM and systems parameters: power curves, drag polars, weights, CG, fuel capacity and avionics capability. The FDM computes the resulting performance, including regenerated POH-style tables. Nothing is typed in by hand.
3. **Every upgrade is a trade-off** in weight, drag, fuel burn, price, maintenance, CG, noise or certification.
4. **Earned, never sold for real money:** career credits, reputation and licenses unlock upgrades. No pay-to-win.
5. **Gated by qualifications:** for example, IFR avionics can be used on career IFR jobs only with an instrument rating, and floats need a seaplane rating.
6. **Installed at an MRO** (IST, SAW or Hezarfen), which costs game time and money. A functional check flight mission then verifies the change.
7. **Reversible where realistic,** with saved configurations ("training", "tour", "cargo") and resale value.
8. **Arcade Tuning Garage:** a separate sandbox for exaggerated tuning. It is never allowed in Career, on Expert servers or on leaderboards.

### 8.2 Categories (real-world-based examples)

| Category | Examples |
|---|---|
| Powerplant | C172 160 → 180 hp conversion or Jet-A diesel conversion; H125 engine variant with more hot-and-high power; A321neo LEAP-1A vs PW1100G engine choice; F-16 engine-family choice |
| Propeller / rotor | Climb vs cruise fixed-pitch prop; composite multi-blade props; H145 four-blade → five-blade bearingless main rotor (more useful load, smoother ride) |
| Aerodynamics | Vortex generators, STOL cuffs, wheel fairings, gap seals; winglets only where a real retrofit exists |
| Gear, floats and brakes | Tundra tires; straight vs amphibious floats; high skids; emergency floats; carbon brakes |
| Fuel and range | Long-range tanks; A321 additional and rear center tanks (LR/XLR-style range); F-16 conformal fuel tanks |
| Avionics | Six-pack → integrated glass flight deck; synthetic vision; ADS-B In/Out; HUD; weather radar; TCAS; CAT III low-visibility capability; SATCOM and CPDLC |
| Autoflight and protection | Two-axis → three-axis autopilot with VNAV; autothrottle; envelope protection; brake-to-vacate; runway-overrun protection |
| Mission equipment | Cargo hook and long line; rescue hoist; searchlight; EO/IR camera; NVG-compatible cockpit; medevac interior; cargo pod; display smoke system; banner-tow hook; skydiving door and step |
| Cabin and payload | Seat-map editor (density vs comfort vs revenue); VIP interior; freighter conversion |
| Reliability | Engine overhaul (resets wear); de-ice/anti-ice for flight into known icing; upgraded batteries |
| Cosmetics | Livery editor with paint kit and decals; custom registrations (TC- prefix); interiors; pilot gear |

### 8.3 Data model (example; all values are placeholders to be replaced by sourced data)

```yaml
id: c172s.engine.180hp
aircraft: c172s
category: powerplant
name: "180 hp engine conversion"
real_world_basis: "STC conversions of the C172 to a 180 hp engine"
requires:
  licenses: [PPL]
  facility: MRO_HEZARFEN
  conflicts_with: [c172s.engine.diesel]
cost:
  credits: 48000          # PLACEHOLDER
  install_days: 6         # PLACEHOLDER
fdm_changes:
  engine.max_power_hp: 180
  engine.dry_weight_delta_lb: 15        # PLACEHOLDER
  engine.fuel_flow_table: tables/o360_180hp.csv
tradeoffs: [higher fuel burn, forward CG shift, higher overhaul cost]
post_install: functional_check_flight
reversible: true
```

### 8.4 Hangar UI, condition and maintenance
- A before/after comparison of stall speed, climb rate, cruise TAS, range, takeoff and landing distance, and useful load, computed by the FDM performance solver.
- Wear on engines, tires and brakes; inspections (100-hour checks; A/B/C checks); failure probability driven by condition.
- A logbook per airframe, MRO scheduling, and a used-aircraft market where every aircraft has a history.

## 9. Game modes and content

### 9.1 Free Flight
Any aircraft. Any start position: stand, runway, helipad, water or in the air. Any date, time and weather (live, preset, custom or historical). Every assist is configurable.

### 9.2 Career (main mode)
- **Pilot journey:** student → PPL → night, instrument and multi-engine ratings → CPL → seaplane and helicopter licenses → ATPL and type ratings. Aerobatic and display authorizations.
- **Job board:** generated and handcrafted jobs across all roles (§9.4), with reputation tracked per role and per client. Season and weather drive demand: summer tourism, winter de-icing chaos, wildfire season.
- **Company management:**
  - found an Istanbul-based flight school, tour operator, air ambulance, charter, cargo or airline company;
  - buy, lease and sell aircraft, and hire AI pilots who fly while you are away;
  - manage bases, hangars and maintenance planning;
  - pay fuel, landing, parking, insurance and salary costs;
  - keep passengers satisfied with smooth flying, punctuality and comfort.
- **Logbook:** automatic, with exports, and broken down by category: SEP/MEP/turbine, PIC/dual, day/night, IFR/actual instrument, landings.

### 9.3 Flight Academy
Interactive lessons in Turkish and English with a voiced instructor:
- basics, circuits and navigation;
- IFR and ILS;
- crosswinds (Lodos) and emergencies;
- hovering and autorotation;
- seaplane operations, formation and aerobatics;
- airliner operations from cold-and-dark to shutdown.

Graded checkrides end with a debrief: flight-data plots, a 3D replay and instructor comments.

### 9.4 Mission types (Istanbul-flavored)
- **Scheduled airline:** IST/SAW banks, tight turnarounds, slots, delays, de-icing.
- **Cargo:** overnight freighter waves, belly cargo, light-aircraft courier runs.
- **VIP and business charter.**
- **Sightseeing:** the Bosphorus by helicopter and the Princes' Islands by seaplane, with narrated history.
- **HEMS / air ambulance:** from an accident scene to a hospital helipad; urgent organ transport by jet.
- **Search and rescue:** Black Sea storms, night hoist operations.
- **Aerial firefighting:** fires in the northern forests; scooping, drop patterns, air-attack coordination.
- **Police, news and traffic:** marathon coverage, bridge traffic, events.
- **Aerial survey and photography:** precise grid patterns for mapping.
- **Utility flying:** banner towing (Kilyos beaches), skydiving drops, glider towing.
- **Agricultural spraying:** Thrace farmland around Çatalca and Silivri.
- **Ferry, delivery and test flights:** including functional check flights after upgrades.
- **Airshows:** formation displays, solo jet displays and aerobatic competitions, inspired by Türkiye's national display teams. Use the teams' names and insignia only with permission.
- **UAV operations:** maritime patrol, wildfire mapping.
- **Disaster-preparedness drills:** earthquake-response exercises such as airlifting supplies to assembly areas and coordinating SAR. Handle them sensitively, with no graphic destruction.
- **Emergencies:** bird strike over the coast, engine failure, ditching in the Marmara.

### 9.5 Challenges and events
- **Landing challenges:** IST in 35-kt Lodos gusts, SAW in dense fog, Hezarfen short-field landings, rooftop helipads, glassy-water seaplane landings.
- **Racing and skill courses:** pylon races over the Golden Horn; low-level helicopter courses along the Bosphorus; spot landings; engine-out glides; "Hezarfen's legendary glide" from Galata to Üsküdar.
- **Weekly community challenges** with ghost replays and leaderboards, separate realism classes and anti-cheat.

Game-only stunts (for example flying under bridges) carry an "illegal and dangerous in real life" label.

### 9.6 Discovery tours
Guided flights with bilingual narration and info cards:
- Two Continents
- Imperial Istanbul (palaces, mosques, walls)
- Bridges of the Bosphorus
- Princes' Islands
- Northern Forests and Reservoirs
- Modern Skyline
- Night Lights, including Ramadan *mahya*
- Istanbul's Aviation History: the 1912 Ottoman flight school at Yeşilköy, Nuri Demirağ, Vecihi Hürkuş and the Hezarfen legend

### 9.7 Multiplayer and online
- A shared persistent world on regional servers, private group sessions, and formation flying with low-latency smoothing.
- Shared cockpit and multicrew: captain and first officer, with CRM callouts.
- A player-controller role with a dedicated ATC client (radar scope, flight strips, ground radar).
- Realism tiers, including an "Expert" tier that records violations (for example > 250 kt below FL100, or runway incursions).
- A virtual-airline toolkit: company, routes, schedules, ranks, PIREPs.
- Voice over simulated radio frequencies, with range, line-of-sight and blocking.
- A live flight-tracking web map, and community events (fly-ins at Hezarfen, Republic Day formations).
- An API through which approved third-party clients can connect to established online flight-sim networks.

### 9.8 Replay and flight analysis
- Full replay with a camera editor, video export and shareable replays.
- Post-flight analysis modeled on an airline's flight-data monitoring program: touchdown rate and g, centerline and threshold deviation, approach stability, exceedances.

### 9.9 Instructor station (IOS)
A second-screen, tablet or web UI for flight schools, streamers and friends. It can reposition aircraft, set weather, trigger failures, freeze and slew, and monitor flights.

### 9.10 Editors, modding and API
- A node-based mission editor.
- A scenery editor for airports, objects and exclusion polygons over photogrammetry.
- A livery editor.
- An aircraft SDK: glTF/FBX import, FDM configuration, sandboxed systems and instrument code (for example WASM), sound packages.
- A mod manager and a marketplace with validation and signing.
- An external API (UDP/WebSocket telemetry and control) for home cockpits, motion platforms, EFB apps and streaming overlays.

## 10. ATC, radio and traffic

- **Coverage:** AI ATC for Delivery, Ground, Tower, Approach/Departure, Area Control and ATIS, plus coordination of Bosphorus VFR and helicopter traffic. It uses ICAO phraseology and the real frequencies, sectors and procedures from the AIP.
- **Architecture rule:** a deterministic ATC engine owns separation, sequencing and clearances. Language AI only understands the pilot and phrases the controller's words. *The language model suggests; the state machine decides.*
- **Voice:**
  - push-to-talk speech recognition with natural-language understanding;
  - a menu or click-to-talk fallback for accessibility;
  - low-latency neural voices, including Turkish-accented English;
  - optional Turkish-language radio for domestic and GA immersion;
  - an offline mode.
- **Realistic flows:**
  - runway configuration chosen by wind (for example north or south flow at IST);
  - departure and arrival sequencing, holding, vectors, speed control and go-arounds;
  - wake separation, conditional clearances, runway crossings and stop bars;
  - de-icing and slot times;
  - emergencies: PAN-PAN/MAYDAY, priority handling, rescue and firefighting response.
- **Traffic:** AI air traffic at IST, SAW and LTBA based on real schedules (licensed schedule data or live ADS-B), with the correct mix of airlines and aircraft, plus GA and helicopter traffic. Ground services (pushback, buses, fuel, catering, de-icing, follow-me cars, marshallers using the correct hand signals) run on realistic timings and are also available to the player.

## 11. Weather, time and environment

- Live weather from the sources in §3.8, interpolated in 3D: winds, temperature and humidity aloft, cloud layers, precipitation, visibility and QNH. Also offer presets, a full custom editor and historical replay.
- Terrain and sea interaction: sea breezes, mechanical turbulence downwind of hills and high-rises, summer thermals, and wave height driven by wind and fetch.
- Effects on flight: density altitude, icing, windshear and microbursts, crosswind and tailwind, runway contamination and braking action, and visibility for VFR.
- Real-time sync with Türkiye Time (UTC+3), time acceleration, any date, and full seasons including snow cover and foliage phenology.

## 12. Controls, difficulty and accessibility

- **Inputs:**
  - keyboard and mouse (including mouse-yoke), and Xbox/PlayStation gamepads;
  - yokes, HOTAS, pedals, throttle quadrants, collective/cyclic and button boxes;
  - head and eye tracking, VR controllers and hand tracking;
  - force feedback, and motion platforms through the telemetry API.

  Devices are auto-detected and get presets. Every binding can be changed, with curves and dead zones.
- **Assist presets:** Novice, Standard, Expert and True-to-Life. Individual toggles include auto-rudder, auto-mixture, stall/spin protection, landing guide, taxi ribbon, checklist automation, AI copilot, unlimited fuel and crash off.
- **Realism tags:** scores, leaderboards and Expert servers record which assists were used.
- **Accessibility:** subtitles for all voice and ATC; colorblind palettes; UI scaling; a high-contrast HUD; one-handed control schemes; VR comfort options; screen-reader-friendly menus.
- **Units:** the aviation standard (ft, kt, NM, hPa/inHg), with metric and imperial options.
- **Localization:** Turkish and English at launch, with an architecture ready for more languages.

## 13. UI/UX

- **Main menu:** set over a live, real-time flyover of Istanbul in the current weather.
- **World map and flight planner:** VFR and IFR routing on the map, SID/STAR/approach selection, fuel planning, weather overlays, and import of flight plans from common planning tools.
- **In-flight UI:** minimal and diegetic. Most interaction happens through the cockpit and the EFB. An optional HUD shows assists.
- **Hangar:** a 3D walk-around of the aircraft, plus upgrades, liveries, condition and logbook.
- **Career hub:** the job board on the map, a company dashboard, and licenses and progress.

## 14. Technical architecture

### 14.1 Core (Path A, the target)
- **Engine:** Unreal Engine 5 (latest stable), with a C++ core and Blueprints for gameplay scripting.
- **World streaming:**
  - Cesium for Unreal for georeferencing and 3D Tiles streaming;
  - World Partition and data layers for hand-built hero areas, seasons and events;
  - double-precision coordinates;
  - predictive streaming along the flight path, prefetching based on velocity and attitude.
- **Simulation core** (FDM, systems, weather, ATC logic): decoupled from rendering, with a fixed timestep. It is deterministic and runs headless for tests and servers.
- **Audio middleware:** Wwise, FMOD or MetaSounds. Decide in an ADR.

### 14.2 Services and backend
- Weather, traffic (air, sea and road) and ATC-language services.
- Accounts and cloud saves.
- Multiplayer: dedicated servers, interest management, dead reckoning and interpolation.
- Live-data proxies that protect API keys and enforce license terms.
- Opt-in telemetry (KVKK/GDPR compliant) and crash reporting.

### 14.3 Content pipeline and tooling
- **Pipeline tools:** Python with GDAL, PDAL and QGIS; Houdini or Blender for procedural buildings; RealityScan (RealityCapture) or Metashape for photogrammetry; 3D Tiles tooling.
- **CI:** every pipeline step runs in CI and produces versioned tilesets and QA reports.
- **Assets:** Perforce or Git LFS.
- **Automated tests:** FDM regression, data QA, visual regression, scripted performance flythroughs and multiplayer soak tests.
- **Budgets:** per-frame CPU/GPU, memory, streaming bandwidth and disk cache, profiled on Minimum, Recommended and Ultra rigs at every milestone.

### 14.4 Fallback (Path B, for code-only environments)
If you cannot run the Unreal Editor, build the Phase 1 slice as a browser prototype instead:
- CesiumJS with Google Photorealistic 3D Tiles (policy-compliant, with attribution) and global terrain;
- a TypeScript or JSBSim-to-WebAssembly FDM;
- glTF aircraft;
- the same data pipeline.

Keep the simulation core portable so that it can move to Unreal later. State clearly that Path B is a prototype, not the final graphics target.

## 15. Legal, licensing, safety and ethics

- **Map and 3D data:** respect every license: Google's Map Tiles API policies, ODbL share-alike for databases derived from OSM, municipal open-data licenses, and commercial imagery terms. No scraping. Keep an attribution screen.
- **Trademarks and likeness:** any of the following may need a license: aircraft manufacturers, airlines, airport operators, defense companies, military display teams, stadium and brand names, and some modern architecture. Prepare fallbacks with original names and liveries.
- **Aviation data:** use licensed AIRAC navigation data and charts, labeled "not for real-world navigation". The game is not a certified training device.
- **Military content:** displays, training and non-combat missions only. No weapons and no attacks on the city. Military and other sensitive sites show only what is publicly visible.
- **Privacy:** blur faces and license plates. Accounts and telemetry comply with KVKK and GDPR.
- **Cultural respect:** present mosques, churches, synagogues and the call to prayer respectfully. No gameplay targets or mocks religious sites. Frame disaster content as preparedness, never as spectacle.
- **Business model (suggested):** a premium game with optional expansions (regions, aircraft) and a creator marketplace. Career progression and upgrades are never sold for real money.

## 16. Roadmap and phase gates

| Phase | Scope | Exit criteria |
|---|---|---|
| 0 Pre-production | GDD, TDD, ADRs, data and licensing plan; tech spikes (Cesium + UE5 streaming over Istanbul at the target fps; FDM integration) | Spikes hit the performance targets; a licensing path for the core data is confirmed |
| 1 Istanbul 1:1 | §3: the "Explore Istanbul" slice | §3.10 met |
| 2 Core flight | FDM, systems, the first four aircraft (C172, H125, A321neo, Hürjet), weather and time, basic ATC | FDM validation passes; L3 systems on the flagships |
| 3 Fleet and upgrades | Remaining launch aircraft; upgrade system, MRO, hangar, liveries | Every aircraft meets its definition of done; upgrades change performance as predicted |
| 4 Career and living world | Career, Academy, missions, air/sea/road traffic, full ATC, T4 world base | A slice of every mission type; 20 hours of career playable |
| 5 Online and polish | Multiplayer, VR, photo/replay, IOS, SDK, accessibility, localization | Soak tests, an accessibility audit, and performance targets met on every spec |
| 6 Launch and live ops | Release, seasonal events, post-launch aircraft, regional expansions | n/a |

## 17. Your first response

Reply with:
1. A one-paragraph restatement of the vision and the main risks you see (data licensing, streaming performance, FDM validation, scope).
2. Up to 7 blocking questions (for example team size, budget, target hardware, licensing budget, whether real brands will be licensed), plus your assumptions for everything else.
3. The technology decision record (engine and version, FDM approach, geospatial stack, audio middleware, backend), with reasons and the alternatives you considered.
4. The Phase 1 work breakdown (epics → tasks, with dependencies), the data-acquisition and licensing plan, and the QA plan for §3.10.
5. The project/repository structure and coding standards.
6. Then start Phase 1, step 1 (the georeferenced Istanbul streaming spike), and stop at the first milestone for my review.

---

## Appendix: Genre benchmark

These games were studied for feature scope only. Do not copy any game's assets, names, UI, levels or proprietary data. This game is original.

| Benchmark | What it does best | What we adopt |
|---|---|---|
| Microsoft Flight Simulator 2024 | Streamed photoreal world; a career with licenses, specializations, companies and many activity types (airline, cargo, charter, firefighting, SAR, agriculture and more); ground ops and walk-arounds; EFB; live weather and traffic; VR, including on console | Career structure and breadth, EFB, ground ops, live data |
| X-Plane 12 | Blade-element physics, a deep failure model, an instructor station, aircraft-design tools, CPDLC | FDM approach, failures, IOS, SDK |
| DCS World | Study-level cockpits, carrier operations with graded landings, a mission editor | L3 systems, landing grading, mission editor |
| Aerofly FS 4 | Smooth performance, comfortable VR | Performance budgets, VR comfort |
| Infinite Flight | Global multiplayer with human ATC and a strict expert server | Realism tiers, player ATC |
| GeoFS | Browser flying over real-world 3D data | Path B prototype |
| War Thunder / IL-2 (simulator modes) | Difficulty tiers, modification trees | Upgrade-tree UX, realism classes |
| Ace Combat 7 | Dramatic skies, accessible controls | Cinematic presentation, gamepad tuning |
| FlightGear / JSBSim | Open-source flight dynamics | FDM option |
| AI-ATC add-ons (2023–2026) | Natural-language voice ATC, click-to-talk | AI ATC on a deterministic core |
