// Decodes city sources off the main thread (one job per worker instance):
//   { kind: 'buildings', buffer }            → { B }  data-agent loader → normalised + prepared arrays
//   { kind: 'landcover', pngs: [{name, buffer}] } → { rasters: [{name, width, height, data, bounds, meta}] }
// Typed arrays are transferred back. Errors reply { error }.
import { loadBuildings } from '../../data/buildings.js';
import { loadLandcover } from '../../data/landcover.js';
import { normalizeBuildings } from './normalize.js';
import { prepareBuildings, markSolidStructures } from './data.js';
import { buildBBoxIndex } from './spatial.js';

function transferables(obj) {
  const out = [];
  for (const v of Object.values(obj)) if (ArrayBuffer.isView(v) && !out.includes(v.buffer)) out.push(v.buffer);
  return out;
}

self.onmessage = async (e) => {
  try {
    const msg = e.data;
    const t0 = performance.now();
    if (msg.kind === 'landcover') {
      const rasters = [];
      for (const p of msg.pngs) {
        const L = await loadLandcover(p.buffer);
        rasters.push({ name: p.name, width: L.width, height: L.height, data: L.data, bounds: { ...L.bounds }, meta: L.meta });
      }
      self.postMessage({ rasters, ms: performance.now() - t0 }, rasters.map((r) => r.data.buffer));
      return;
    }
    // 'buildings' (also the default: older callers posted { buffer } only)
    const B = prepareBuildings(normalizeBuildings(loadBuildings(msg.buffer)));
    B.exIndex = buildBBoxIndex(B); // exclusion pass index (≈ 50–90 ms kept off the main thread)
    markSolidStructures(B, B.exIndex); // smokestacks / bell towers: windowless facades
    const transfer = transferables(B);
    transfer.push(B.exIndex.start.buffer, B.exIndex.items.buffer);
    self.postMessage({ B, ms: performance.now() - t0 }, transfer);
  } catch (err) {
    self.postMessage({ error: String(err?.stack || err) });
  }
};
