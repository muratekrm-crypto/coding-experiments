// City worker: builds merged building geometry (near + far LOD) for one tile per message.
// in:  { id, job }  (see buildBuildingGeometry / buildTile)   out: { id, result } with transferable arrays
import { buildTile, tileTransferables } from './buildingGeometry.js';

self.onmessage = (e) => {
  const { id, job } = e.data;
  try {
    const result = buildTile(job);
    self.postMessage({ id, result }, tileTransferables(result));
  } catch (err) {
    self.postMessage({ id, error: String(err?.stack || err) });
  }
};
