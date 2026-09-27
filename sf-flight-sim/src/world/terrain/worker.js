// Terrain worker: builds the heightfield (and decodes landcover.png) off the main thread.
// Messages: { id, type: 'terrain', buffer, meta, zones } | { id, type: 'landcover', bytes } | { id, type: 'detail', size }
import { buildTerrain, terrainTransferables } from './build.js';
import { decodeLandcover } from './landcover.js';
import { generateCanopyTexture, generateGroundTexture } from './detail.js';

self.onmessage = async (e) => {
  const { id, type } = e.data;
  try {
    if (type === 'terrain') {
      const r = await buildTerrain(e.data.buffer, e.data.meta, e.data.zones);
      self.postMessage({ id, ok: true, result: r }, terrainTransferables(r));
    } else if (type === 'landcover') {
      const r = decodeLandcover(e.data.bytes);
      self.postMessage({ id, ok: true, result: r }, [r.data.buffer]);
    } else if (type === 'detail') {
      const canopy = generateCanopyTexture(e.data.size);
      const ground = generateGroundTexture(e.data.size);
      self.postMessage({ id, ok: true, result: { canopy, ground } }, [canopy.buffer, ground.buffer]);
    } else {
      throw new Error(`unknown message type ${type}`);
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err?.stack || err) });
  }
};
