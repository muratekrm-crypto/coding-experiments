// Decodes buildings.bin off the main thread: data-agent loader → normalised + prepared city arrays.
// in: { buffer (ArrayBuffer, transferred) }   out: { B } (typed arrays transferred) | { error }
import { loadBuildings } from '../../data/buildings.js';
import { normalizeBuildings } from './normalize.js';
import { prepareBuildings } from './data.js';

self.onmessage = (e) => {
  try {
    const t0 = performance.now();
    const B = prepareBuildings(normalizeBuildings(loadBuildings(e.data.buffer)));
    const transfer = [];
    for (const v of Object.values(B)) if (ArrayBuffer.isView(v) && !transfer.includes(v.buffer)) transfer.push(v.buffer);
    self.postMessage({ B, ms: performance.now() - t0 }, transfer);
  } catch (err) {
    self.postMessage({ error: String(err?.stack || err) });
  }
};
