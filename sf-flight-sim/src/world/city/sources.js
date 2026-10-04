// Loads the data agent's buildings / roads / landcover through its loaders in src/data/ and
// normalises them (see ./data.js). Every source is optional: missing modules or files degrade to
// "no buildings" / "no roads" / "no trees" without throwing.
import { prepareBuildings } from './data.js';
import { normalizeBuildings, normalizeRoads } from './normalize.js';

export { normalizeBuildings, normalizeRoads };

// Build-time resolution (bundled in production). In a long-running dev server this map can be stale
// when the files appeared after it started → runtime import fallback below.
const GLOB = import.meta.glob?.(['../../data/buildings.js', '../../data/roads.js', '../../data/landcover.js']) ?? {};

async function importModule(path) {
  const g = GLOB[path];
  if (g) {
    try {
      return await g();
    } catch (err) {
      console.warn(`[city] ${path} failed to load`, err);
    }
  }
  if (import.meta.env?.DEV) {
    try {
      return await import(/* @vite-ignore */ new URL(path, import.meta.url).href);
    } catch {
      return null;
    }
  }
  return null;
}

/** Finds the loader function of a data module (named export or default). */
function findLoader(mod, names) {
  if (!mod) return null;
  for (const n of names) if (typeof mod[n] === 'function') return mod[n];
  if (typeof mod.default === 'function') return mod.default;
  return null;
}

/**
 * Loads all city sources. `onProgress(label, f)`.
 * @returns {Promise<{buildings:object|null, roads:object|null, roadsRaw:any, landcover:object|null, landcoverHi:object|null}>}
 */
export async function loadSources(ctx, { onProgress } = {}) {
  const [bm, rm, lm] = await Promise.all([
    importModule('../../data/buildings.js'),
    importModule('../../data/roads.js'),
    importModule('../../data/landcover.js'),
  ]);
  let done = 0;
  const tick = (label) => onProgress?.(label, ++done / 4);
  const safe = async (label, fn) => {
    try {
      const r = await fn();
      tick(label);
      return r;
    } catch (err) {
      console.warn(`[city] ${label} unavailable:`, err?.message ?? err);
      tick(label);
      return null;
    }
  };
  const loadB = findLoader(bm, ['loadBuildings', 'load']);
  const loadR = findLoader(rm, ['loadRoads', 'load']);
  const loadL = findLoader(lm, ['loadLandcover', 'load']);
  // loaders decode an ArrayBuffer synchronously (src/data/*.js); fetch through ctx.data (artifact-safe)
  const bin = (name) => (ctx.data?.binary ? ctx.data.binary(name) : Promise.reject(new Error('no ctx.data')));
  const timings = {};
  // buildings: decode + normalise + prepare in a worker (≈ 0.1–1 s of CPU kept off the main thread);
  // main-thread fallback when workers are unavailable or fail
  const decodeBuildingsOffThread = async (buffer) => {
    if (typeof Worker === 'undefined') return null;
    const copy = buffer.slice(0); // keep the original for the fallback path
    return new Promise((resolve) => {
      let w;
      try {
        w = new Worker(new URL('./sourceWorker.js', import.meta.url), { type: 'module' });
      } catch {
        resolve(null);
        return;
      }
      const done = (v) => {
        w.terminate();
        resolve(v);
      };
      w.onmessage = (e) => done(e.data?.B ?? null);
      w.onerror = (e) => {
        e.preventDefault?.();
        done(null);
      };
      w.postMessage({ buffer: copy }, [copy]);
    });
  };
  let preparedBuildings = null;
  const timed = async (key, fetchFn, decodeFn) => {
    const bytes = await fetchFn();
    const t = performance.now();
    const r = await decodeFn(bytes);
    timings[key] = Math.round(performance.now() - t);
    return r;
  };
  const [bRaw, rRaw, lc, lcHi] = await Promise.all([
    loadB
      ? safe('buildings', async () => {
          const buffer = await bin('buildings.bin');
          const t = performance.now();
          preparedBuildings = await decodeBuildingsOffThread(buffer);
          timings.decodeBuildingsWorker = Math.round(performance.now() - t);
          if (preparedBuildings) return null;
          return timed('decodeBuildings', () => buffer, loadB);
        })
      : null,
    loadR ? safe('roads', () => timed('decodeRoads', () => bin('roads.bin'), loadR)) : null,
    loadL ? safe('landcover', () => loadL('landcover.png')) : null,
    loadL ? safe('landcover-hi', () => loadL('landcover-hi.png')) : null,
  ]);
  let t = performance.now();
  let buildings = preparedBuildings;
  if (!buildings) {
    buildings = normalizeBuildings(bRaw);
    if (buildings) prepareBuildings(buildings);
    timings.prepareBuildings = Math.round(performance.now() - t);
  }
  t = performance.now();
  const roads = normalizeRoads(rRaw);
  timings.prepareRoads = Math.round(performance.now() - t);
  return { buildings, roads, roadsRaw: rRaw, landcover: lc, landcoverHi: lcHi, timings };
}
