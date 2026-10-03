// City worker: builds merged building geometry for one tile per message.
// in:  { id, job }  (see buildBuildingGeometry)   out: { id, result } with transferable arrays
import { buildBuildingGeometry } from './buildingGeometry.js';

self.onmessage = (e) => {
  const { id, job } = e.data;
  try {
    const r = buildBuildingGeometry(job);
    // copy the sub-arrays into tight buffers so we transfer exactly what is used
    const result = {
      position: r.position.slice(),
      uv: r.uv.slice(),
      color: r.color.slice(),
      bld: r.bld.slice(),
      index: r.index.slice(),
      vertices: r.vertices,
      triangles: r.triangles,
      aviation: r.aviation,
    };
    self.postMessage({ id, result }, [result.position.buffer, result.uv.buffer, result.color.buffer, result.bld.buffer, result.index.buffer, result.aviation.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err?.stack || err) });
  }
};
