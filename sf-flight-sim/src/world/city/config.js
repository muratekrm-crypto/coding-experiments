// City tunables: tiling, LOD radii, budgets. Everything here is plain data (no three.js) so the
// worker, the main thread and the unit tests share it.
import { WORLD_BOUNDS } from '../../core/geo.js';

/** Fine tiles hold the "minor" buildings and minor roads; coarse tiles (COARSE_FACTOR² fine tiles)
 *  hold the "major" buildings (tall or very large), major roads and street lights. */
export const TILE = Object.freeze({
  size: 1000, // fine tile edge (m)
  coarseFactor: 4, // coarse tile = 4 × 4 fine tiles (4 km)
  originX: WORLD_BOUNDS.minX,
  originZ: WORLD_BOUNDS.minZ,
});

/** A building is "major" (kept far away, coarse tiles) when it is tall or has a large footprint. */
export const MAJOR_HEIGHT = 26; // m
export const MAJOR_AREA = 4500; // m²
/** Buildings at least this tall get blinking red aviation obstruction lights. */
export const AVIATION_LIGHT_HEIGHT = 85; // m

/** Per-quality LOD radii (m). Minor buildings sink into the ground over the last `fade` metres. */
export const LOD = Object.freeze({
  low: { nearDetail: 550, minorBuildings: 2600, majorBuildings: 16000, minorRoads: 2200, majorRoads: 9000, lights: 16000, trees: 2200, trees3d: 280, fade: 600, workers: 2 },
  medium: { nearDetail: 750, minorBuildings: 3400, majorBuildings: 22000, minorRoads: 2800, majorRoads: 12000, lights: 22000, trees: 3000, trees3d: 400, fade: 700, workers: 2 },
  high: { nearDetail: 950, minorBuildings: 4200, majorBuildings: 28000, minorRoads: 3400, majorRoads: 15000, lights: 28000, trees: 3600, trees3d: 500, fade: 800, workers: 3 },
});

/** Facade styles (worker picks one per building; the facade shader branches on it). SOLID: slender
 *  free-standing structures (smokestacks, bell towers, spires) — plain masonry, no windows. */
export const STYLE = Object.freeze({ RESIDENTIAL: 0, OFFICE: 1, GLASS: 2, INDUSTRIAL: 3, CIVIC: 4, HIGHRISE_RES: 5, SOLID: 6 });

/** Building kinds after normalisation (data class strings → these codes). */
export const KIND = Object.freeze({ UNKNOWN: 0, RESIDENTIAL: 1, COMMERCIAL: 2, INDUSTRIAL: 3, CIVIC: 4, OTHER: 5 });

/** Road classes after normalisation. */
export const ROAD = Object.freeze({
  MOTORWAY: 0,
  TRUNK: 1,
  PRIMARY: 2,
  SECONDARY: 3,
  TERTIARY: 4,
  RESIDENTIAL: 5,
  SERVICE: 6,
  UNCLASSIFIED: 7,
  LINK: 8, // ramps
  TRACK: 9, // dirt/park roads, drawn narrow
  PATH: 10, // footways/cycleways: not drawn
});
export const ROAD_NAMES = Object.freeze(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'unclassified', 'link', 'track', 'path']);

/** Road flags (bit field). DECK marks bridge-structure vertices (fascia, soffit, piers) in ribbon meshes. */
export const RF = Object.freeze({ BRIDGE: 1, TUNNEL: 2, ONEWAY: 4, LINK: 8, SIDEWALK: 16, DECK: 32 });
/** Sidewalk width (m) per side on urban streets (flag RF.SIDEWALK), by class. */
export const SIDEWALK_WIDTH = Object.freeze([0, 0, 3.2, 3.0, 2.8, 2.6, 0, 2.2, 0, 0, 0]);

/** Default total carriageway width per class (m) when the data has no lane count. */
export const ROAD_WIDTH = Object.freeze([14, 12, 13, 11, 9, 8, 4.5, 7, 7, 3.5, 0]);
/** Lane width per class (m) used with lane counts. */
export const LANE_WIDTH = Object.freeze([3.7, 3.6, 3.4, 3.3, 3.2, 3.6, 3.5, 3.4, 3.7, 3.5, 0]);
/** Major road classes go into coarse tiles (seen far), the rest into fine tiles. */
export const isMajorRoad = (cls) => cls <= 3 || cls === 8;
/** Resampling step for draped ribbons (m) — terrain is 15 m in the core. */
export const ROAD_STEP = 14;
/** Street light spacing per class (m); 0 = unlit. */
export const LIGHT_SPACING = Object.freeze([42, 46, 38, 40, 42, 46, 0, 60, 46, 0, 0]);

/** Road ribbon height above the terrain sample (m) per class (major roads above minor ones). */
export const ROAD_LIFT = Object.freeze([0.55, 0.5, 0.45, 0.42, 0.38, 0.32, 0.28, 0.3, 0.5, 0.25, 0]);

/**
 * Bridges (roadGeometry.bridgeProfile). A bridge polyline is drawn as one deck: straight between the
 * road heights at its two END vertices, never below the ground, at least WATER_DECK m above the
 * water. Only water runs longer than WATER_SPAN_MAX are cut (open-Bay crossings: the landmark
 * models draw the big bridges; the city draws no floating ribbon there) — creek and channel
 * crossings (I-280 over Mission / Islais Creek, 3rd St over Mission Creek …) stay.
 */
export const BRIDGE = Object.freeze({
  WATER_SPAN_MAX: 300, // m of contiguous water under a bridge before that stretch is cut
  WATER_DECK: 1.5, // m MSL: lowest road surface over water
  LEVEL_HEIGHT: 6.5, // m per Overture z-order level (elevated decks, when enabled)
  LEVEL_RAMP: 130, // m over which a deck climbs from a lower neighbour's level to its own
  // structure under decks that stand clear of the ground / water (roadGeometry.appendDeckStructure)
  DECK_CLEAR: 1.0, // m of clearance from which a deck gets parapets, fascia and a soffit
  FASCIA: 1.4, // m: girder depth below the road surface
  PARAPET: 0.35, // m: barrier above the road surface along both edges
  PIER_CLEAR: 3.5, // m of clearance from which piers stand under the deck
  PIER_SPACING: 34, // m of polyline arc length between piers
});

/**
 * Elevated decks by the data's z-order `level` (I-80 skyway, Central Freeway, I-280 viaducts …).
 * OFF by default: ambient road traffic places its cars with the ground-level rule, so raising only
 * the city's decks would leave the cars driving under them. Turn on together with ambient
 * following ctx.city.roadInfo.deckHeightAt / deckHeight (or per run: init(ctx, {elevatedDecks}),
 * URL ?roadDecks=elevated).
 */
export const ELEVATED_DECKS = false;

export function tileKey(tx, tz, coarse = false) {
  return `${coarse ? 'C' : 'F'}${tx},${tz}`;
}
