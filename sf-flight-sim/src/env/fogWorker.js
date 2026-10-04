// Web Worker: computes Karl the Fog fields (fogField.js) off the main thread.
//   in : { type: 'grid', grid }                 terrain samples on the fog grid (once)
//        { type: 'field', id, level }           compute one level
//   out: { type: 'field', id, level, top, density, maxTop, box, sigma }
import { computeFogField } from './fogField.js';

let grid = null;

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'grid') {
    grid = msg.grid;
    return;
  }
  if (msg.type === 'field') {
    if (!grid) {
      self.postMessage({ type: 'error', id: msg.id, message: 'no grid' });
      return;
    }
    const f = computeFogField(grid, msg.level);
    self.postMessage(
      { type: 'field', id: msg.id, level: msg.level, top: f.top, density: f.density, maxTop: f.maxTop, box: f.box, sigma: f.sigma },
      [f.top.buffer, f.density.buffer],
    );
  }
};
