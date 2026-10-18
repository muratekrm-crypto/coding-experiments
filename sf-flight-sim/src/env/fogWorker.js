// Web Worker: computes Karl the Fog fields (fogField.js) off the main thread.
//   in : { type: 'grid', grid }                 terrain samples on the fog grid (once)
//        { type: 'field', id, level }           compute one level
//   out: { type: 'seabed', data }               RGBA half seabed texture data (after 'grid')
//   out: { type: 'field', id, level, top, density, packed, maxTop, box, sigma }
//        (packed = interleaved half floats (top, density): ready for the GPU texture)
import { computeFogField, packField, buildSeabedData } from './fogField.js';

let grid = null;

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'grid') {
    grid = msg.grid;
    // the water's coarse seabed texture (open-ocean mask, shore distance): ~70 ms, off the main thread
    const data = buildSeabedData(grid);
    self.postMessage({ type: 'seabed', data }, [data.buffer]);
    return;
  }
  if (msg.type === 'field') {
    if (!grid) {
      self.postMessage({ type: 'error', id: msg.id, message: 'no grid' });
      return;
    }
    const f = computeFogField(grid, msg.level);
    const packed = packField(f.top, f.density);
    self.postMessage(
      { type: 'field', id: msg.id, level: msg.level, top: f.top, density: f.density, packed, maxTop: f.maxTop, box: f.box, sigma: f.sigma },
      [f.top.buffer, f.density.buffer, packed.buffer],
    );
  }
};
