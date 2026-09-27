// Web Worker: builds merged building geometry off the main thread.
//   in : {type:'init', src}  |  {type:'build', gid, ids, ox, oz, roofDetails}
//   out: {type:'built', gid, position, color, info, index, vertexCount, triangles, minY, maxY}
import { buildGroup } from './builder.js';

let src = null;
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') {
    src = m.src;
    return;
  }
  if (m.type === 'build') {
    if (!src) return;
    try {
      const out = buildGroup(src, m.ids, m.ox, m.oz, { roofDetails: m.roofDetails });
      self.postMessage({ type: 'built', gid: m.gid, ...out }, [
        out.position.buffer,
        out.color.buffer,
        out.info.buffer,
        out.index.buffer,
      ]);
    } catch (err) {
      self.postMessage({ type: 'error', gid: m.gid, message: String(err?.stack || err) });
    }
  }
};
