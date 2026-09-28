// Builds SDF anatomy meshes off the main thread.
import * as A from "./anatomy.js";
A.useRawMeshes();
self.onmessage = (e) => {
  const { id, fn, args } = e.data;
  try {
    const d = A.buildRaw(fn, args);
    if (!d || !d.pos) { self.postMessage({ id, data: null }); return; }
    const data = {};
    const transfer = [];
    for (const k in d) if (ArrayBuffer.isView(d[k])) { data[k] = d[k].slice(); transfer.push(data[k].buffer); }
    self.postMessage({ id, data }, transfer);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
