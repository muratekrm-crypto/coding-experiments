// Web Worker: builds merged building tile geometry off the main thread.
// Protocol:
//   ← { type: 'init', data }                  building arrays (see buildTileGeometry)
//   ← { type: 'build', id, job }              one tile job
//   → { type: 'built', id, result, ms }       geometry (buffers transferred)
//   → { type: 'error', id, message }
import { buildTileGeometry, transferList } from './buildingMesh.js';

let data = null;

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    data = msg.data;
    return;
  }
  if (msg.type === 'build') {
    try {
      const t0 = performance.now();
      const result = buildTileGeometry(data, msg.job);
      self.postMessage({ type: 'built', id: msg.id, result, ms: performance.now() - t0 }, transferList(result));
    } catch (err) {
      self.postMessage({ type: 'error', id: msg.id, message: String(err?.stack || err) });
    }
  }
};
