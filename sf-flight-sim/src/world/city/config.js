// City module constants: LOD / streaming parameters per quality, facade style ids, shared enums.
// NOTE: the geometry builders (geom/*.js) run inside Web Workers created from stringified factory
// functions, so they cannot import this file — values they need are passed in via `CITY_CONST`
// (plain JSON) at worker init.

/** Node sizes (m). Chunks carry full/simple detail near the camera; tiles carry far LODs. */
export const CHUNK = 1000;
export const TILE = 4000;            // = 4×4 chunks
export const REGION = { minX: -18000, minZ: -18000, maxX: 18000, maxZ: 18000 };

/** Buildings at least this tall (above their base) live in the always-visible skyline meshes. */
export const SKYLINE_MIN_H = 48;

/** Int16 position quantisation (units per metre) of chunk / tile meshes. */
export const CHUNK_QUANT = 32;       // ±1024 m around the chunk centre, 3 cm steps
export const TILE_QUANT = 12;        // ±2730 m around the tile centre, 8 cm steps

/**
 * Per-quality LOD radii (3-D distance camera → node AABB, metres).
 * near: chunk full detail (parapets, rooftop clutter, unsimplified footprints)
 * cityRadius/cityFarRadius come from engine.settings.
 * tileBig: beyond this fraction of cityFarRadius tiles only keep big/tall buildings.
 */
export const LOD_BY_QUALITY = {
  low: { near: 550, tileBigFrac: 0.35, treeNear: 220, treeFar: 3000, workers: 1 },
  medium: { near: 850, tileBigFrac: 0.45, treeNear: 300, treeFar: 4500, workers: 2 },
  high: { near: 1100, tileBigFrac: 0.42, treeNear: 380, treeFar: 6000, workers: 2 },
  ultra: { near: 1600, tileBigFrac: 0.6, treeNear: 480, treeFar: 8000, workers: 3 },
};

/** Constants shared with the worker-side builders (JSON-serialisable). */
export const CITY_CONST = {
  SKYLINE_MIN_H,
  CHUNK, TILE,
  // facade styles (vertex attribute `kind`, < 32 = wall styles)
  S: {
    HOUSE: 0, HOUSE_SUB: 1, APT: 2, OFFICE_GLASS: 3, OFFICE_STONE: 4, RETAIL: 5, INDUSTRIAL: 6,
    CIVIC: 7, PARKING: 8, PLAIN: 9, TOWER_RES: 10, BRICK: 11, RIBBON: 12, CONCRETE: 13, TRANSPORT: 14,
  },
  // non-wall surface kinds
  K: { ROOF_FLAT: 32, ROOF_PITCH: 33, ROOF_TILE: 34, CAP: 35, HVAC: 40, TANK: 41, BULKHEAD: 42, DECK: 44, BRIDGE_SIDE: 45 },
};

/** Road classes (fixed by the data contract) and their rendering priority (depth pull order). */
export const ROAD_PRIORITY = [9, 8, 7, 6, 5, 4, 3, 4, 2, 1, 2, 3, 2, 2];
