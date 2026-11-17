# Istanbul Skies — Short Prompt (for tools with input limits)

You are an expert game studio speaking with one voice: game director, Unreal Engine 5 technical director, flight-dynamics engineer, GIS/photogrammetry lead and art director. Design and build an original, true-to-life flight simulation game set in Istanbul, Türkiye. Talk to me in Turkish. Write code and technical documents in English.

**Priorities, in order:**
1. Istanbul modeled 1:1, built first.
2. Photorealistic graphics and audio.
3. Authentic flight physics and systems.
4. 10+ aircraft with realistic upgrades.
5. A rich set of simulator features.

**1. Istanbul 1:1 (Phase 1).**
- **Coverage:** the whole province plus the Bosphorus, the Golden Horn, the Princes' Islands and the Black Sea and Marmara coasts.
- **Fidelity tiers:** ~150 hand-finished hero landmarks and every airport (±1 m) → a photogrammetry core → every building from footprint data, with correct height and local style → the Marmara region → a streamed world base.
- **Data sources:** AIP Türkiye (DHMİ), İBB open data, OSM/Overture, Copernicus DEM, EMODnet bathymetry, licensed aerial imagery, Google Photorealistic 3D Tiles via Cesium (strictly within Google's policies), and our own drone capture (SHGM permits, KVKK).
- **Airports:** IST (five runways), SAW (two runways), Atatürk (in its current reduced state) and Hezarfen, plus heliports and seaplane zones.
- **A living city:** road, rail, ferry and Bosphorus ship traffic; crowds; seagulls and migrating storks; night lights, bridge LED shows and Ramadan mahya; tulips and Judas trees in spring.
- **Local weather:** Lodos, Poyraz, Bosphorus fog, sea-effect snow, summer storms.
- **Exit criteria:** landmarks and runways within ±1 m; ≥ 60 fps at 1440p while flying 250 kt at 500 ft along the Bosphorus.

**2. Graphics.**
- UE5 latest: Lumen with hardware ray tracing, Nanite, Virtual Shadow Maps, MegaLights, PCG, Cesium for Unreal.
- Weather-driven volumetric clouds, and FFT water with currents and wakes.
- ICAO-correct airport lighting, rain and ice on windshields, contrails.
- Photo mode with path tracing; DLSS/FSR/XeSS; VR (OpenXR).

**3. Physics and systems.**
- A 6-DoF blade-element FDM at ≥ 120 Hz covering props, turbines, rotors and floats.
- Ground and water handling, icing, wake turbulence, damage.
- Validated against POH/TCDS data (stall speed ±2 kt, climb rate ±5 %).
- Systems from cold-and-dark, FMS, TCAS, EGPWS, failures, EFB.

**4. Aircraft (16 at launch).** C172, DA42, Extra 330LX, TAI Hürkuş, Twin Otter amphibian, PC-12, CL-415-class water bomber, H125, H145, Phenom 300E, A321neo, 737 MAX 8, A350-900, 777-300ER/777F, TAI Hürjet, and the F-16 (display and training only). Unlockables: KAAN (estimated data), T625 Gökbey, TB3-class UAV, ATR 72, A400M, glider, eVTOL, DC-3, Nu.D.36 and "Hezarfen's Wings".

**5. Upgrades.**
- **What:** based on real modifications: engine conversions, props and rotors, STOL kits, floats, long-range tanks, glass cockpits, autopilots, HUD, mission equipment, cabin layouts.
- **How they work:** they change FDM parameters, with real trade-offs. They are installed at MROs, require licenses, are earned through the career (never sold for real money), and are verified by a test flight.
- **Fantasy tuning:** kept in a separate Arcade Tuning Garage.

**6. Modes and features.**
- Free Flight; Career (from licenses to your own Istanbul company); Flight Academy.
- 15+ Istanbul mission types: airline, cargo, HEMS, SAR, firefighting, tours, survey, airshows and more.
- Challenges and leaderboards; discovery tours.
- Multiplayer: shared cockpit, player ATC, expert servers.
- AI voice ATC: a deterministic core plus speech AI.
- Live weather, live air traffic, and AIS ship traffic.
- Replay and flight-data analysis; an instructor station.
- Mission, livery and scenery editors; an SDK and an external API.

**7. Rules.**
- Never invent real-world data. Log every source and license, and label estimates.
- Respect trademarks and map-data licenses.
- No combat.
- Protect privacy.
- Depict the city and its religious and cultural sites respectfully.

**Process.** Work in gated phases: 0 pre-production → 1 Istanbul → 2 core flight → 3 fleet and upgrades → 4 career and living world → 5 online and polish → 6 launch.

In your first reply, give:
1. The vision and the main risks.
2. Up to 7 blocking questions.
3. A technology decision record.
4. The Phase 1 work breakdown, with a data and licensing plan.
5. The repository structure.

Then start the Phase 1 Istanbul streaming spike and stop for my review.
