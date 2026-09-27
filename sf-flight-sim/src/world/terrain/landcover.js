// Landcover access for the terrain (isWater + RGBA texture for shading), via the DATA agent's
// canonical loader src/data/landcover.js (R water, G tree cover, B built-up, A grass/scrub/park
// fractions over WORLD_BOUNDS, row 0 = north). The PNG is decoded from its bytes (alpha carries data)
// — in the terrain worker when available.
import { loadLandcover } from '../../data/landcover.js';

/**
 * Decodes landcover.png bytes into transferable pixels.
 * @param {ArrayBuffer|Uint8Array} pngBytes
 * @returns {{width:number, height:number, data:Uint8Array, bounds:object}}
 */
export function decodeLandcover(pngBytes) {
  const lc = loadLandcover(pngBytes);
  return { width: lc.width, height: lc.height, data: lc.data, bounds: { ...lc.bounds } };
}

/**
 * Wraps decoded pixels into the landcover API ({ sample, isWater, bounds, data, … }).
 * @param {{width:number, height:number, data:Uint8Array, bounds:object}} px
 */
export function landcoverFromPixels(px) {
  return loadLandcover({ width: px.width, height: px.height, data: px.data }, { bounds: px.bounds });
}

/** Convenience for tests / main-thread fallback: PNG bytes -> landcover API. */
export function landcoverFromPNG(pngBytes) {
  return loadLandcover(pngBytes);
}
