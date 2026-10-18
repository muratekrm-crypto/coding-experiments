// Boat route DEFINITIONS (pure data, Node + browser). The offline planner
// (src/ambient/tools/planRoutes.mjs) turns these lat/lon waypoints into smooth, water-only tracks
// on the real land/water mask and writes src/ambient/data/routes.json, which the runtime uses.
//
// kinds: 'ferry' (fast catamaran), 'tour' (Alcatraz / Angel Island monohull), 'ship' (container
// ship), 'tug', 'sail' (sailboat loops), 'anchored' (ship at anchor, static + slow swing).
//
//   shuttle routes: from → via… → to, sailed forth and back with a dwell at each end
//   loops: closed circuits through the waypoints (sailboats)
//
// Dock points are approximate; the planner snaps them to the nearest water with enough clearance.

/** Hull dimensions (m) per boat model: length, beam, draft-ish freeboard. Used by planner + tests. */
export const HULLS = Object.freeze({
  ferry: { length: 42, beam: 11 },
  tour: { length: 36, beam: 9 },
  ship: { length: 300, beam: 42 },
  tug: { length: 28, beam: 10 },
  sail: { length: 11, beam: 3.6 },
  anchored: { length: 230, beam: 34 },
});

/**
 * Hull of a route ({kind, name}): ships at anchor are bulk carriers / tankers (HULLS.anchored),
 * except a CONTAINER ship at anchor, which is drawn with the full-size container-ship model.
 */
export function hullOf(route) {
  return route.kind === 'anchored' && /container/i.test(route.name ?? '') ? HULLS.ship : HULLS[route.kind];
}

/**
 * Planner clearances (m from the shore): `min` hard limit in open water, `pref` preferred
 * (soft cost), `dock` hard limit right at the docks (relaxed linearly within `relax` m of an end).
 */
export const CLEARANCE = Object.freeze({
  ferry: { min: 60, pref: 260, dock: 24, relax: 900 },
  tour: { min: 50, pref: 200, dock: 22, relax: 700 },
  ship: { min: 190, pref: 600, dock: 60, relax: 4000 },
  tug: { min: 50, pref: 200, dock: 18, relax: 600 },
  sail: { min: 110, pref: 260, dock: 110, relax: 0 },
});

/** Minimum turn radius (m) used to fillet the planned polylines. */
export const TURN_RADIUS = Object.freeze({ ferry: 260, tour: 160, ship: 900, tug: 140, sail: 90 });

// Bridge piers / towers in the water that the mask does not know about (lat, lon, radius m).
// Golden Gate towers (Overture bridge supports); Bay Bridge West span towers W2–W6 + the central
// anchorage, placed along the real I-80 deck centreline at the published span lengths
// (354 m side spans, 704 m main spans, measured from the Yerba Buena anchorage).
export const PIER_OBSTACLES = Object.freeze([
  [37.81401, -122.47789, 95], // Golden Gate south tower + fender ring (open water)
  [37.82550, -122.47923, 60], // Golden Gate north tower
  [37.80528, -122.37023, 60], // W2
  [37.80045, -122.37541, 60], // W3
  [37.79782, -122.37823, 95], // W4 central anchorage
  [37.79519, -122.38105, 60], // W5
  [37.79036, -122.38622, 60], // W6
]);

const D = (lat, lon) => ({ lat, lon });

/**
 * Straight passage through a bridge span: two points `half` m either side of the span centre,
 * perpendicular to the bridge axis (axisDeg), in travel order (`reverse` flips it). Boats then pass
 * the piers straight instead of turning under the deck.
 */
function gate(c, axisDeg, half, reverse = false) {
  const h = ((axisDeg + 90) * Math.PI) / 180;
  const dLat = (Math.cos(h) * half) / 111000;
  const dLon = (Math.sin(h) * half) / (111000 * Math.cos((c.lat * Math.PI) / 180));
  const a = D(c.lat - dLat, c.lon - dLon);
  const b = D(c.lat + dLat, c.lon + dLon);
  return reverse ? [b, a] : [a, b];
}

// Mid-span passages: ships and ferries thread these.
const GG_SPAN = D(37.81976, -122.47856); // Golden Gate main span (centre)
const BB_WEST_EAST_SPAN = D(37.80287, -122.37282); // West span, YBI-side main span (between W2 and W3)
// Ferry Building gates, north → south (one per route so docked ferries never overlap)
const FB_GATE = [D(37.7968, -122.3916), D(37.7962, -122.3911), D(37.7956, -122.3906), D(37.7950, -122.3901), D(37.7944, -122.3896)];
const ESTUARY_MOUTH = D(37.7995, -122.3330); // Oakland Inner Harbor (estuary) entrance
const BB_WEST_WEST_SPAN = D(37.79277, -122.38363); // West span, SF-side main span (between W5 and W6)
const GG_AXIS = 354.7; // Golden Gate deck axis (true heading)
const BB_AXIS = 40.4; // Bay Bridge West span axis (SF → Yerba Buena)
// westbound-to-eastbound order: gate(..., false) goes from the west/north-west side to the east/south-east side
const GG_IN = gate(GG_SPAN, GG_AXIS, 450); // Pacific → Bay
const BB_E_IN = gate(BB_WEST_EAST_SPAN, BB_AXIS, 380); // north-west → south-east under the YBI-side span
const BB_W_OUT = gate(BB_WEST_WEST_SPAN, BB_AXIS, 330); // north-west → south-east under the SF-side span

/**
 * @typedef {object} RouteDef
 * @property {string} id
 * @property {string} kind      'ferry' | 'tour' | 'ship' | 'tug' | 'sail' | 'anchored'
 * @property {string} name      display name (fictional operators)
 * @property {{lat:number,lon:number}[]} points  from, via…, to (loops: circuit waypoints)
 * @property {boolean} [loop]
 * @property {number} speed     cruise speed, m/s
 * @property {number} [dwell]   s at each end (shuttles)
 * @property {number} [boats]   number of boats sailing this route
 * @property {number} [hdg]     anchored: mean heading (deg)
 */

/** @type {RouteDef[]} */
export const ROUTE_DEFS = [
  // ---------------------------------------------------------------- ferries (real routes)
  {
    id: 'sf-sausalito', kind: 'ferry', name: 'Golden Gate Ferry — Sausalito', speed: 12.5, dwell: 300, boats: 2,
    points: [FB_GATE[0], D(37.8120, -122.4000), D(37.8200, -122.4380), D(37.8450, -122.4640), D(37.8563, -122.4777)],
  },
  {
    id: 'sf-larkspur', kind: 'ferry', name: 'Golden Gate Ferry — Larkspur', speed: 15, dwell: 360, boats: 2,
    points: [FB_GATE[1], D(37.8160, -122.3990), D(37.8450, -122.4050), D(37.8800, -122.4150), D(37.9110, -122.4580), D(37.9380, -122.4870), D(37.9450, -122.5075)],
  },
  {
    id: 'sf-oakland', kind: 'ferry', name: 'Bay Ferry — Oakland & Alameda', speed: 13, dwell: 300, boats: 2,
    points: [FB_GATE[3], ...BB_W_OUT, D(37.7900, -122.3600), ESTUARY_MOUTH, D(37.7957, -122.3134), D(37.7943, -122.2989), D(37.7950, -122.2805)],
  },
  {
    id: 'sf-tiburon', kind: 'ferry', name: 'Bay Ferry — Tiburon', speed: 12.5, dwell: 300, boats: 1,
    points: [FB_GATE[2], D(37.8150, -122.4020), D(37.8500, -122.4270), D(37.8650, -122.4480), D(37.8728, -122.4558)],
  },
  {
    id: 'ssf-oakland', kind: 'ferry', name: 'Bay Ferry — South San Francisco', speed: 14, dwell: 300, boats: 1,
    points: [D(37.6655, -122.3768), D(37.6800, -122.3600), D(37.7300, -122.3300), D(37.7750, -122.3350), ESTUARY_MOUTH, D(37.7957, -122.3134), D(37.7943, -122.2989), D(37.7942, -122.2852)],
  },
  {
    id: 'harborbay-sf', kind: 'ferry', name: 'Bay Ferry — Harbor Bay', speed: 13.5, dwell: 300, boats: 1,
    points: [D(37.7360, -122.2585), D(37.7280, -122.2800), D(37.7350, -122.3200), D(37.7650, -122.3500), ...[...BB_W_OUT].reverse(), FB_GATE[4]],
  },
  // ---------------------------------------------------------------- tour boats
  {
    id: 'alcatraz', kind: 'tour', name: 'Alcatraz Island Ferry', speed: 6.5, dwell: 420, boats: 2,
    points: [D(37.8078, -122.4035), D(37.8160, -122.4100), D(37.8262, -122.4212)],
  },
  {
    id: 'angel-island', kind: 'tour', name: 'Angel Island Ferry', speed: 7, dwell: 420, boats: 1,
    points: [D(37.8096, -122.4124), D(37.8200, -122.4280), D(37.8450, -122.4380), D(37.8682, -122.4352)],
  },
  {
    id: 'bay-cruise', kind: 'tour', name: 'Bay Cruise', speed: 6, dwell: 600, boats: 1,
    points: [D(37.8102, -122.4165), D(37.8175, -122.4400), D(37.8195, -122.4650), ...[...GG_IN].reverse(), D(37.8280, -122.4700)],
  },
  // ---------------------------------------------------------------- container ships (Port of Oakland)
  {
    id: 'ship-outer-harbor', kind: 'ship', name: 'Container ship — Port of Oakland', speed: 6.5, dwell: 1500, boats: 2,
    points: [D(37.7930, -122.5900), D(37.8070, -122.5150), ...GG_IN, D(37.8185, -122.4550), D(37.8130, -122.4200), ...BB_E_IN, D(37.8149, -122.3422), D(37.8212, -122.3292), D(37.8213, -122.3165)],
  },
  // ---------------------------------------------------------------- tugs
  {
    id: 'tug-rincon', kind: 'tug', name: 'Harbor tug', speed: 5, dwell: 500, boats: 1,
    points: [D(37.7860, -122.3855), D(37.7930, -122.3700), D(37.8060, -122.3500), D(37.8149, -122.3422), D(37.8212, -122.3292), D(37.8213, -122.3200)],
  },
  {
    id: 'tug-anchorage', kind: 'tug', name: 'Harbor tug', speed: 5, dwell: 500, boats: 1,
    points: [D(37.7745, -122.3858), D(37.7700, -122.3780), D(37.7600, -122.3650), D(37.7552, -122.3612)],
  },
  // ---------------------------------------------------------------- sailboats (loops, clear of the powered lanes)
  {
    id: 'sail-alcatraz', kind: 'sail', name: 'Sailboat', loop: true, speed: 3.6, boats: 4,
    points: [D(37.8290, -122.4395), D(37.8335, -122.4365), D(37.8390, -122.4420), D(37.8350, -122.4470)],
  },
  {
    id: 'sail-crissy', kind: 'sail', name: 'Sailboat', loop: true, speed: 3.3, boats: 4,
    points: [D(37.8075, -122.4410), D(37.8085, -122.4560), D(37.8105, -122.4650), D(37.8148, -122.4610), D(37.8142, -122.4460)],
  },
  {
    id: 'sail-sausalito', kind: 'sail', name: 'Sailboat', loop: true, speed: 3.2, boats: 3,
    points: [D(37.8470, -122.4600), D(37.8580, -122.4630), D(37.8600, -122.4560), D(37.8510, -122.4490)],
  },
  {
    id: 'sail-treasure', kind: 'sail', name: 'Sailboat', loop: true, speed: 3.5, boats: 3,
    points: [D(37.8380, -122.3880), D(37.8530, -122.3780), D(37.8500, -122.3600), D(37.8350, -122.3650)],
  },
  {
    id: 'sail-coyote', kind: 'sail', name: 'Sailboat', loop: true, speed: 3.4, boats: 3,
    points: [D(37.5960, -122.3080), D(37.6080, -122.2950), D(37.6000, -122.2780), D(37.5870, -122.2900)],
  },
  // ---------------------------------------------------------------- ships at anchor (Anchorage 9 off Hunters Point)
  { id: 'anchor-1', kind: 'anchored', name: 'Bulk carrier at anchor', speed: 0, hdg: 205, points: [D(37.7430, -122.3480)] },
  { id: 'anchor-2', kind: 'anchored', name: 'Tanker at anchor', speed: 0, hdg: 215, points: [D(37.7520, -122.3560)] },
  { id: 'anchor-3', kind: 'anchored', name: 'Container ship at anchor', speed: 0, hdg: 200, points: [D(37.7050, -122.3180)] },
];
