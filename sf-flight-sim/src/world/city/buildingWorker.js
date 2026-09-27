// Web Worker: parses buildings.bin and builds merged building tile geometry off the main thread.
// Protocol:
//   ← { type: 'load', bytes, reply }   parse the file (data agent's loader, fallback parser);
//                                       reply = true → post the arrays the main thread needs
//   → { type: 'loaded', B }            (copies, transferred) | { type: 'loadError', message }
//   ← { type: 'init', data }           building arrays when the main thread parsed them itself
//   ← { type: 'build', id, job }       one tile job
//   → { type: 'built', id, result, ms } geometry (buffers transferred)
//   → { type: 'error', id, message }
import { buildTileGeometry, transferList } from './buildingMesh.js';
import { parseBuildingsV1 } from './buildingsFallback.js';

const LOADERS = import.meta.glob('../../data/buildings.js');
let data = null;
let loading = null; // promise while parsing: build jobs wait for it

async function parse(bytes) {
  const load = LOADERS['../../data/buildings.js'];
  if (load) {
    try {
      const mod = await load();
      if (typeof mod.loadBuildings === 'function') return mod.loadBuildings(bytes);
    } catch (err) {
      console.warn('[city worker] loadBuildings failed, using the fallback parser', err);
    }
  }
  return parseBuildingsV1(bytes);
}

self.onmessage = async (e) => {
  const msg = e.data;
  if (msg.type === 'load') {
    let done;
    loading = new Promise((r) => (done = r));
    try {
      const B = await parse(msg.bytes);
      if (!B) throw new Error('unrecognised buildings.bin');
      data = { xs: B.xs, zs: B.zs, start: B.start, length: B.length, height: B.height, kind: B.kind, roof: B.roof, seed: B.id ?? null };
      if (msg.reply) {
        // send copies to the main thread (obstacles, terrain sampling, fallback builds), keep the originals
        const out = {};
        const transfer = [];
        for (const k of ['height', 'minHeight', 'start', 'length', 'xs', 'zs', 'cx', 'cz', 'kind', 'roof', 'id']) {
          if (!B[k]) continue;
          out[k] = B[k].slice();
          transfer.push(out[k].buffer);
        }
        out.count = B.count;
        out.names = B.names;
        out.bounds = B.bounds;
        self.postMessage({ type: 'loaded', B: out }, transfer);
      }
    } catch (err) {
      self.postMessage({ type: 'loadError', message: String(err?.stack || err) });
    }
    done();
    loading = null;
    return;
  }
  if (msg.type === 'init') {
    data = msg.data;
    return;
  }
  if (msg.type === 'build') {
    if (loading) await loading;
    try {
      const t0 = performance.now();
      const result = buildTileGeometry(data, msg.job);
      self.postMessage({ type: 'built', id: msg.id, result, ms: performance.now() - t0 }, transferList(result));
    } catch (err) {
      self.postMessage({ type: 'error', id: msg.id, message: String(err?.stack || err) });
    }
  }
};
