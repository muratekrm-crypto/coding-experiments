// Reference geometry for the landmarks, baked from Overture Maps release 2026-09-23.1
// (theme=base/type=infrastructure bridge supports, theme=transportation/type=segment bridge
// decks, theme=buildings footprints/parts, theme=places) and cross-checked against published
// dimensions (Golden Gate Bridge District, Caltrans, Britannica). Positions are WGS84 lat/lon —
// convert them with latLonToLocal() (src/core/geo.js); heights are metres above mean sea level
// unless stated otherwise. Keep this file data-only (no three.js) so tests and the city pipeline
// can import it cheaply.

/** [lat, lon] pairs. */
const ll = (lat, lon) => [lat, lon];

// ---------------------------------------------------------------------------------------------
// Golden Gate Bridge
// ---------------------------------------------------------------------------------------------
// Tower centres from the OSM/Overture 3D tower parts (bridge:support=pier, man_made=tower). The
// resulting main span (1280.5 m) matches the official 4,200 ft (1280.2 m) to 0.03 %.
export const GOLDEN_GATE = {
  towerSouth: ll(37.814014, -122.477891),
  towerNorth: ll(37.825502, -122.479234),
  mainSpan: 1280.2,
  sideSpan: 343.0, // tower -> pylon S2 / pylon N1 (1,125 ft)
  // Stations along the bridge axis, metres from mid-span (+ = north / Marin). From the Overture
  // bridge_support lines (pylons S1, S2, N1).
  pylonS1: -1093.4,
  pylonS2: -986.8,
  pylonN1: 986.8,
  towerHeight: 227.4, // 746 ft above mean higher high water
  cableSpacing: 27.43, // 90 ft centre to centre (legs are centred on the cable planes)
  cableDiameter: 0.924, // 36 3/8 in
  cableSag: 143.3, // 470 ft
  suspenderSpacing: 15.24, // 50 ft
  trussDepth: 7.62, // 25 ft
  clearance: 67.1, // 220 ft at mid-span, mean higher high water
  roadwayWidth: 18.9, // 62 ft between curbs
  sidewalkWidth: 3.05, // 10 ft
  // Tower leg cross-sections per height band, from the OSM tower parts (heights in m above
  // water; `s` = half-extent along the bridge, `t` = half-extent across; each leg is a stepped
  // cruciform: three stacked rectangles). Legs are centred at ±13.78 m from the axis.
  legBands: [
    { y0: 13, y1: 21, rects: [[7.82, 2.7], [4.87, 3.77], [2.8, 4.82]] },
    { y0: 21, y1: 74, rects: [[6.91, 1.61], [3.73, 2.7], [1.86, 3.77]] },
    { y0: 74, y1: 123, rects: [[5.84, 1.61], [3.73, 2.7], [1.86, 3.77]] },
    { y0: 123, y1: 162, rects: [[4.9, 1.61], [2.79, 2.7], [1.86, 3.77]] },
    { y0: 162, y1: 195, rects: [[4.9, 1.61], [1.86, 2.7]] },
    { y0: 195, y1: 225, rects: [[3.75, 1.61]] },
  ],
  legOffset: 13.78,
  // Horizontal portal struts (OSM parts): [y0, y1]; they span between the inner leg faces and
  // are 3.8 m thick along the bridge.
  strutsAbove: [
    [111, 121],
    [151, 161],
    [185, 193],
    [215, 223],
  ],
  strutsBelow: [
    [24, 26],
    [50, 52],
  ],
  pierTop: 13, // concrete pier / pedestal (20.3 m along x 42.2 m across)
  // Deck centreline for the two carriageways (Overture segments, simplified to 1.5 m).
  northbound: [
    ll(37.808007, -122.476323), ll(37.808352, -122.476684), ll(37.808797, -122.47702), ll(37.809151, -122.477199),
    ll(37.809574, -122.477318), ll(37.830764, -122.479808), ll(37.831155, -122.479913), ll(37.831539, -122.480084),
    ll(37.832017, -122.480419), ll(37.83235, -122.480744),
  ],
  southbound: [
    ll(37.832322, -122.480869), ll(37.831969, -122.480514), ll(37.83161, -122.480249), ll(37.831237, -122.480058),
    ll(37.830715, -122.479903), ll(37.809631, -122.477429), ll(37.809206, -122.477331), ll(37.808863, -122.477179),
    ll(37.808527, -122.476964), ll(37.808061, -122.476575),
  ],
  // Road-surface elevation control points along the axis (station m -> y m). The main span
  // follows a parabolic crest (road ≈ 75.4 m at mid-span: 220 ft clearance + 25 ft truss); the
  // approach ends are re-seated on the terrain at runtime when it is available.
  profile: [
    [-1460, 63.0],
    [-1300, 64.2],
    [-1093.4, 66.0],
    [-986.8, 67.2],
    [-640.1, 71.4],
    [0, 75.4],
    [640.1, 71.4],
    [986.8, 67.2],
    [1180, 65.0],
    [1440, 62.5],
  ],
};

// ---------------------------------------------------------------------------------------------
// San Francisco–Oakland Bay Bridge
// ---------------------------------------------------------------------------------------------
export const BAY_BRIDGE = {
  // West crossing (1936): two suspension bridges sharing the central anchorage W4. Main spans
  // 2,310 ft (704 m), side spans 1,160 ft (354 m); tower tops 526 ft (160 m); 220 ft clearance.
  anchorageSF: ll(37.786357, -122.390535), // Rincon Hill cable anchorage (OSM ref "W1")
  bentW1: ll(37.788303, -122.388451), // cable bent at the Embarcadero shoreline
  towers: {
    W2: ll(37.790753, -122.385823),
    W3: ll(37.795588, -122.380648),
    W5: ll(37.800787, -122.37508),
    W6: ll(37.805622, -122.3699),
  },
  centerAnchorage: ll(37.79819, -122.37786), // W4 "Moran's Island", 300 ft above water
  anchorageYBI: ll(37.808202, -122.367135), // cable bent / anchorage at Yerba Buena Island
  towerTop: 160,
  anchorageTop: 91,
  clearance: 67,
  // Double-deck centreline (average of the two Overture decks), SF anchorage -> YBI.
  westCenter: [
    ll(37.785973, -122.391103), ll(37.786393, -122.390542), ll(37.786775, -122.390085), ll(37.78704, -122.389795),
    ll(37.808068, -122.367276),
  ],
  // Rincon Hill approach west of the anchorage (to 2nd St).
  rinconApproach: [ll(37.781814, -122.397086), ll(37.784308, -122.393895), ll(37.784814, -122.393092), ll(37.785461, -122.391849)],
  tunnelWest: ll(37.808928, -122.366335), // Yerba Buena Island tunnel portals (Overture is_tunnel)
  tunnelEast: ll(37.810137, -122.365042),
  // East span (2013): self-anchored suspension span (single 525 ft tower) + skyway.
  sasTower: ll(37.815265, -122.358506),
  sasTowerHeight: 160,
  eastbound: [
    ll(37.813295, -122.361426), ll(37.813932, -122.360432), ll(37.817371, -122.354394), ll(37.817648, -122.353832),
    ll(37.818019, -122.352944), ll(37.81828, -122.352187), ll(37.818498, -122.351408), ll(37.818643, -122.350773),
    ll(37.818781, -122.34999), ll(37.821272, -122.332932), ll(37.821561, -122.330629), ll(37.821839, -122.327606),
  ],
  westbound: [
    ll(37.822196, -122.327672), ll(37.821948, -122.330473), ll(37.821635, -122.33308), ll(37.819146, -122.350118),
    ll(37.819035, -122.350764), ll(37.818857, -122.351558), ll(37.818639, -122.352337), ll(37.818384, -122.353088),
    ll(37.818081, -122.353834), ll(37.817746, -122.354544), ll(37.814428, -122.360378), ll(37.813815, -122.361317),
  ],
};

// ---------------------------------------------------------------------------------------------
// Other bridges (Overture deck centrelines)
// ---------------------------------------------------------------------------------------------
export const SAN_MATEO_BRIDGE = {
  // West (San Mateo) end first. The orthotropic high-rise (135 ft clearance) is the first ~2.3 km,
  // the rest is the 1967/2002 low-level trestle.
  eastbound: [
    ll(37.573007, -122.263012), ll(37.589423, -122.244999), ll(37.590155, -122.243974), ll(37.590755, -122.242774),
    ll(37.591048, -122.241941), ll(37.593834, -122.232653), ll(37.616834, -122.155254),
  ],
  westbound: [
    ll(37.616873, -122.155756), ll(37.594034, -122.232604), ll(37.592906, -122.236124), ll(37.591186, -122.241894),
    ll(37.590843, -122.242874), ll(37.590196, -122.244142), ll(37.589504, -122.245104), ll(37.573058, -122.263153),
  ],
  clearance: 41,
};

export const RICHMOND_BRIDGE = {
  // Marin (San Quentin) end first. Double deck: upper = westbound, lower = eastbound.
  center: [
    ll(37.942559, -122.477752), ll(37.9416, -122.472443), ll(37.94089, -122.469044), ll(37.939961, -122.46573),
    ll(37.936437, -122.45431), ll(37.936042, -122.452803), ll(37.935761, -122.451488), ll(37.935547, -122.450154),
    ll(37.935448, -122.449371), ll(37.935333, -122.448018), ll(37.93307, -122.414341), ll(37.932415, -122.40531),
  ],
  // Main piers of the two 1,070 ft cantilever spans (Overture building footprints on the deck line).
  westCantilever: [ll(37.935231, -122.446531), ll(37.934963, -122.442836)], // main channel, 185 ft
  eastCantilever: [ll(37.934057, -122.428899), ll(37.933797, -122.425222)], // secondary channel, 135 ft
};

export const DUMBARTON_BRIDGE = {
  // East (Newark) end first; single deck carrying both directions, high-rise over the channel.
  center: [
    ll(37.51431, -122.108226), ll(37.513031, -122.109284), ll(37.512039, -122.110262), ll(37.510554, -122.111911),
    ll(37.509595, -122.113108), ll(37.508809, -122.114199), ll(37.499558, -122.127943), ll(37.498075, -122.129921),
  ],
  clearance: 26,
};

// ---------------------------------------------------------------------------------------------
// Towers and buildings. `rotDeg`: rotation about +Y (three.js convention) of the footprint's
// major axis from +X (east); L x W: footprint rectangle (m). Heights above the ground at the base.
// ---------------------------------------------------------------------------------------------
export const BUILDINGS = {
  salesforce: { pos: ll(37.789775, -122.396931), height: 326, size: 54.4, rotDeg: -49.85, ground: 8 },
  transamerica: { pos: ll(37.795166, -122.402786), height: 260, size: 53.3, rotDeg: 8.97, ground: 12 },
  coit: { pos: ll(37.802373, -122.405834), height: 64, rotDeg: 14.4, ground: 83 },
  sutro: { pos: ll(37.755241, -122.452852), height: 298, ground: 254 }, // centre of the 3 legs
  cityHall: { pos: ll(37.779274, -122.419256), L: 127.1, W: 98.2, rotDeg: -81.02, domeTop: 93, ground: 20 },
  ferryBuilding: { pos: ll(37.795514, -122.39347), L: 201.7, W: 56.3, rotDeg: -53.63, towerTop: 75, ground: 3 },
  // Clock tower centre (OSM parts, offset from the building centre).
  ferryTower: ll(37.795442, -122.393605),
  palaceOfFineArts: { pos: ll(37.802919, -122.4484), domeTop: 49, ground: 4 },
  fortPoint: { pos: ll(37.810548, -122.477057), L: 92.1, W: 60.3, rotDeg: 21.68, height: 15, ground: 4 },
  chaseCenter: { pos: ll(37.767883, -122.387433), size: 155, rotDeg: 10.08, height: 38.1, ground: 3 },
  oraclePark: { pos: ll(37.778242, -122.38953), L: 270.9, W: 206.2, rotDeg: 45.3, height: 30, ground: 3 },
  mtDavidsonCross: { pos: ll(37.738345, -122.454767), height: 31.4, ground: 280 },
  alcatraz: { pos: ll(37.8267, -122.423), ground: 30 },
};

// Footprints (lat/lon rings) used for the city exclusions and some models.
export const FOOTPRINTS = {
  salesforce: [
    ll(37.789781, -122.397295), ll(37.789757, -122.39729), ll(37.789703, -122.397251), ll(37.789598, -122.39714),
    ll(37.789501, -122.396985), ll(37.789487, -122.396934), ll(37.789494, -122.396895), ll(37.789527, -122.396825),
    ll(37.789607, -122.396706), ll(37.789697, -122.396613), ll(37.789681, -122.396592), ll(37.789729, -122.396534),
    ll(37.789762, -122.396574), ll(37.789797, -122.396572), ll(37.789827, -122.39659), ll(37.789951, -122.396715),
    ll(37.790019, -122.396811), ll(37.790063, -122.396922), ll(37.790055, -122.396978), ll(37.789947, -122.39715),
    ll(37.789822, -122.397279),
  ],
  transamerica: [ll(37.795447, -122.402529), ll(37.79537, -122.40314), ll(37.794885, -122.403042), ll(37.794962, -122.402432)],
  cityHall: [
    ll(37.779796, -122.419588), ll(37.779734, -122.419833), ll(37.779094, -122.419783), ll(37.778655, -122.419565),
    ll(37.778768, -122.41867), ll(37.778918, -122.418651), ll(37.779863, -122.418844), ll(37.779897, -122.418906),
  ],
  ferryBuilding: [
    ll(37.795261, -122.393506), ll(37.794682, -122.39297), ll(37.794933, -122.392536), ll(37.796394, -122.393889),
    ll(37.796143, -122.394323), ll(37.795575, -122.393797), ll(37.795528, -122.393879), ll(37.795214, -122.393588),
  ],
  fortPoint: [
    ll(37.810622, -122.477588), ll(37.810585, -122.477571), ll(37.81054, -122.477461), ll(37.81017, -122.477429),
    ll(37.810152, -122.477386), ll(37.810515, -122.476711), ll(37.810708, -122.476728), ll(37.810762, -122.476628),
    ll(37.810799, -122.47662), ll(37.810856, -122.476671), ll(37.810865, -122.476717), ll(37.810812, -122.476816),
    ll(37.810864, -122.476948), ll(37.810857, -122.477003), ll(37.810652, -122.47739), ll(37.810697, -122.477499),
    ll(37.810685, -122.47755),
  ],
  chaseCenter: [
    ll(37.76844, -122.387852), ll(37.768209, -122.388144), ll(37.767925, -122.388299), ll(37.767682, -122.388279),
    ll(37.767471, -122.388189), ll(37.767309, -122.388016), ll(37.767203, -122.387773), ll(37.767184, -122.387388),
    ll(37.767256, -122.387117), ll(37.767374, -122.386906), ll(37.767279, -122.386721), ll(37.767449, -122.386598),
    ll(37.767651, -122.386527), ll(37.767929, -122.386548), ll(37.768239, -122.386687), ll(37.768342, -122.386776),
    ll(37.768441, -122.386675), ll(37.768546, -122.386897), ll(37.768599, -122.38715), ll(37.768586, -122.387451),
    ll(37.768508, -122.387722),
  ],
  oraclePark: [
    ll(37.778569, -122.387834), ll(37.778619, -122.387828), ll(37.779751, -122.389288), ll(37.778395, -122.390974),
    ll(37.778228, -122.390824), ll(37.777824, -122.391181), ll(37.77752, -122.390795), ll(37.777426, -122.390498),
    ll(37.777344, -122.390193), ll(37.777681, -122.389231), ll(37.778176, -122.387969), ll(37.778487, -122.3879),
  ],
};

// Alcatraz: Overture footprints with estimated heights (m above local ground). `ruin`: roofless shell.
export const ALCATRAZ_BUILDINGS = [
  { name: 'Main Prison', h: 14, roof: 'flat', poly: [ll(37.826928, -122.423072), ll(37.826685, -122.42339), ll(37.826375, -122.423009), ll(37.826444, -122.422918), ll(37.826335, -122.422785), ll(37.826573, -122.422473), ll(37.826883, -122.422852), ll(37.826818, -122.422937)] },
  { name: 'Administration Block', h: 12, poly: [ll(37.826573, -122.422473), ll(37.826355, -122.422758), ll(37.82626, -122.422641), ll(37.826478, -122.422356)] },
  { name: 'Dining Hall', h: 11, poly: [ll(37.82706, -122.423633), ll(37.82677, -122.423279), ll(37.826895, -122.423115), ll(37.827185, -122.423469), ll(37.827165, -122.423497), ll(37.827211, -122.423554), ll(37.827129, -122.423661), ll(37.827083, -122.423603)] },
  { name: 'Building 64', h: 13, poly: [ll(37.826622, -122.421315), ll(37.827021, -122.422006), ll(37.82689, -122.422126), ll(37.826553, -122.421542), ll(37.826439, -122.42157), ll(37.826407, -122.421369)] },
  { name: "Warden's House", h: 8, ruin: true, poly: [ll(37.826415, -122.421924), ll(37.826342, -122.422037), ll(37.826228, -122.421917), ll(37.826257, -122.421872), ll(37.826244, -122.421858), ll(37.82628, -122.421803), ll(37.826366, -122.421893), ll(37.826374, -122.421881)] },
  { name: 'Quartermaster', h: 8, poly: [ll(37.828015, -122.423911), ll(37.828199, -122.424209), ll(37.828113, -122.424294), ll(37.827929, -122.423996)] },
  { name: "Post Exchange & Officers' Club", h: 5, ruin: true, poly: [ll(37.8277, -122.423016), ll(37.827837, -122.423324), ll(37.827745, -122.423389), ll(37.827608, -122.423081)] },
  { name: 'Electric Shop', h: 6, poly: [ll(37.827377, -122.422841), ll(37.827281, -122.422655), ll(37.827331, -122.422612), ll(37.827428, -122.422798)] },
  { name: 'Sally Port', h: 8, poly: [ll(37.827288, -122.422272), ll(37.82735, -122.422389), ll(37.82724, -122.422485), ll(37.827124, -122.422264), ll(37.827197, -122.422197), ll(37.827252, -122.422302)] },
  { name: 'Military Chapel', h: 7, poly: [ll(37.827229, -122.422495), ll(37.82735, -122.422389), ll(37.827394, -122.422471), ll(37.827273, -122.422576)] },
  { name: 'Guard House', h: 6, poly: [ll(37.826294, -122.422515), ll(37.826223, -122.42243), ll(37.826343, -122.422272), ll(37.826413, -122.422357)] },
  { name: 'Powerhouse', h: 9, poly: [ll(37.828108, -122.424681), ll(37.828104, -122.424389), ll(37.82819, -122.424354), ll(37.828236, -122.424355), ll(37.828232, -122.424522), ll(37.828327, -122.424525), ll(37.828325, -122.424606), ll(37.82824, -122.424603), ll(37.828237, -122.424688), ll(37.828218, -122.424687), ll(37.828214, -122.424855), ll(37.828104, -122.42485)] },
  { name: 'New Industries Building', h: 9, poly: [ll(37.827891, -122.42481), ll(37.827803, -122.425011), ll(37.82707, -122.424497), ll(37.827158, -122.424296)] },
  { name: 'Model Industries Building', h: 8, poly: [ll(37.828082, -122.425267), ll(37.828183, -122.425436), ll(37.828047, -122.425566), ll(37.827996, -122.42548), ll(37.827928, -122.425545), ll(37.827827, -122.425375), ll(37.827862, -122.425342), ll(37.827786, -122.425215), ll(37.827854, -122.42515), ll(37.827981, -122.425363)] },
];
export const ALCATRAZ_LIGHTHOUSE = ll(37.826254, -122.422295); // 84 ft (26 m) tower
export const ALCATRAZ_WATER_TOWER = ll(37.827572, -122.423933);
export const ALCATRAZ_CHIMNEY = ll(37.82817, -122.42478); // powerhouse smokestack

// ---------------------------------------------------------------------------------------------
// Port of Oakland: ship-to-shore container crane berths. Wharf edges (lat/lon, water on the
// `waterSide` of the a->b direction: +1 = left, -1 = right) derived from the Overture terminal
// land-use polygons and base/water; crane counts follow the current terminal operators
// (OICT, TraPac, Everport, Matson) — approximate.
// ---------------------------------------------------------------------------------------------
export const CRANE_BERTHS = [
  // Middle Harbor, north side (Oakland International Container Terminal, berths 55-59)
  { a: [4739.7, -19700.7], b: [6135.4, -19249.8], count: 11, local: true },
  { a: [6135.4, -19249.8], b: [7321.0, -19100.4], count: 6, local: true },
  // Outer Harbor, south side (TraPac berths 30-32)
  { a: [4055.0, -21058.0], b: [4919.5, -20954.5], count: 7, local: true },
  // Outer Harbor, Everport (berths 35-38, Ben E. Nutter)
  { a: [3495.0, -20670.3], b: [3753.6, -20847.9], count: 3, local: true },
  { a: [3766.6, -20828.7], b: [4040.7, -21011.1], count: 2, local: true },
  // Outer Harbor, north (berths 22-26)
  { a: [5225.7, -21284.1], b: [5617.4, -21752.2], count: 4, local: true },
];

// ---------------------------------------------------------------------------------------------
// Localised names (English is also the label used for obstacle hits).
// ---------------------------------------------------------------------------------------------
export const NAMES = {
  goldenGate: { tr: 'Golden Gate Köprüsü', en: 'Golden Gate Bridge' },
  bayBridge: { tr: 'Bay Köprüsü (San Francisco–Oakland)', en: 'San Francisco–Oakland Bay Bridge' },
  bayBridgeEast: { tr: 'Bay Köprüsü Doğu Açıklığı', en: 'Bay Bridge East Span' },
  sanMateo: { tr: 'San Mateo–Hayward Köprüsü', en: 'San Mateo–Hayward Bridge' },
  richmond: { tr: 'Richmond–San Rafael Köprüsü', en: 'Richmond–San Rafael Bridge' },
  dumbarton: { tr: 'Dumbarton Köprüsü', en: 'Dumbarton Bridge' },
  salesforce: { tr: 'Salesforce Kulesi', en: 'Salesforce Tower' },
  transamerica: { tr: 'Transamerica Piramidi', en: 'Transamerica Pyramid' },
  coit: { tr: 'Coit Kulesi', en: 'Coit Tower' },
  sutro: { tr: 'Sutro Kulesi', en: 'Sutro Tower' },
  cityHall: { tr: 'San Francisco Belediye Binası', en: 'San Francisco City Hall' },
  ferryBuilding: { tr: 'Ferry Building (İskele Binası)', en: 'Ferry Building' },
  palaceOfFineArts: { tr: 'Güzel Sanatlar Sarayı', en: 'Palace of Fine Arts' },
  alcatraz: { tr: 'Alcatraz Adası', en: 'Alcatraz Island' },
  oraclePark: { tr: 'Oracle Park Stadyumu', en: 'Oracle Park' },
  chaseCenter: { tr: 'Chase Center Arenası', en: 'Chase Center' },
  mtDavidsonCross: { tr: 'Mount Davidson Haçı', en: 'Mount Davidson Cross' },
  oaklandCranes: { tr: 'Oakland Limanı Vinçleri', en: 'Port of Oakland cranes' },
  fortPoint: { tr: 'Fort Point Kalesi', en: 'Fort Point' },
};
