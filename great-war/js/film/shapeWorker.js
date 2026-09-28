// Builds SDF anatomy meshes off the main thread.
import * as A from "./anatomy.js";
A.useRawMeshes();
self.onmessage = (e) => {
  const { id, fn, args } = e.data;
  try {
    const d = A.buildRaw(fn, args);
    if (!d || !d.pos) { self.postMessage({ id, data: null }); return; }
    const data = { pos: d.pos.slice(), nor: d.nor.slice(), idx: d.idx.slice() };
    self.postMessage({ id, data }, [data.pos.buffer, data.nor.buffer, data.idx.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
