// A1 — world data loader: ground tile pyramid (heights, masks, imagery), SFO base data, then A2's city data.
// loadWorldData(engine, onProgress) -> { manifest, tiles, airport, city, attributions }
import { fetchJSON, fetchArrayBuffer } from '../core/net.js';
import { GroundTiles } from './tiles.js';
import { loadAirport } from './airport.js';

export async function loadWorldData(engine, onProgress) {
  const prog = (f, label) => { try { onProgress?.(Math.max(0, Math.min(1, f)), label); } catch { /* ignore */ } };
  const t0 = performance.now();
  let manifest = null, tiles = null;
  try {
    manifest = await fetchJSON('data/tiles.json');
  } catch (err) {
    console.warn('[data] data/tiles.json missing — flat ground fallback', err?.message || err);
  }
  if (manifest) {
    const pre = manifest.packs.map((p, i) => ({ ...p, i })).filter((p) => p.preload);
    const total = pre.reduce((a, p) => a + (p.bytes || 0), 0) || 1;
    const loaded = new Float64Array(pre.length);
    const bufs = new Array(manifest.packs.length).fill(null);
    let next = 0;
    const worker = async () => {
      while (next < pre.length) {
        const k = next++, p = pre[k];
        try {
          const ab = await fetchArrayBuffer(p.file, (l) => { loaded[k] = l; prog(0.85 * loaded.reduce((a, b) => a + b, 0) / total, 'terrain'); });
          bufs[p.i] = new Uint8Array(ab); loaded[k] = p.bytes;
        } catch (err) { console.warn('[data] pack failed', p.file, err?.message || err); }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    tiles = new GroundTiles(manifest, bufs);
  }
  prog(0.86, 'terrain');
  const terrain = tiles
    ? { getHeight: (x, z) => tiles.getHeight(x, z), getNormal: (x, z, out) => tiles.getNormal(x, z, out), isWater: (x, z) => tiles.isWater(x, z) }
    : { getHeight: () => 0, getNormal: (x, z, out) => { if (out?.set) out.set(0, 1, 0); else if (out) { out.x = 0; out.y = 1; out.z = 0; } return out; }, isWater: () => false };
  engine.world?.setTerrain?.(terrain);

  let airport = null;
  try { airport = await loadAirport(engine, manifest); } catch (err) { console.warn('[data] airport data failed', err?.message || err); }
  prog(0.9, 'airport');

  const data = { manifest, tiles, airport, city: null, attributions: manifest?.attribution || [], loadTimeMs: 0 };
  engine.data = data;   // A2's loader may query engine.data.tiles for ground heights

  try {
    const mod = await import('./city.js');
    if (mod?.loadCityData) data.city = await mod.loadCityData(engine, (f, l) => prog(0.9 + 0.1 * (f ?? 0), l || 'city'));
  } catch (err) { console.warn('[data] city data unavailable', err?.message || err); }
  if (data.city?.attributions) data.attributions = [...data.attributions, ...data.city.attributions];
  data.loadTimeMs = performance.now() - t0;
  prog(1, 'data');
  return data;
}
