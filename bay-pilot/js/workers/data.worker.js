// Decodes packed map data off the main thread.
import { unpackPNG, decodeHeights } from '../core/pack.js';
import { decodeCity } from '../world/citydata.js';
import { scatterTrees } from '../world/treedata.js';
import { decodeRoads } from '../world/roaddata.js';

const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); };
const dem = {};
const at = (g, x, z) => { const fx = (x - g.x0) / g.s, fz = (z - g.z0) / g.s, ix = Math.floor(fx), iz = Math.floor(fz); if (ix < 0 || iz < 0 || ix >= g.w - 1 || iz >= g.h - 1) return NaN; const i = iz * g.w + ix, d = g.data, u = fx - ix, v = fz - iz; return ((d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + g.w] * (1 - u) + d[i + g.w + 1] * u) * v - 100) * g.q; };
const ground = (x, z) => { for (const k of ['hi', 'core', 'far']) if (dem[k]) { const h = at(dem[k], x, z); if (h === h) return h; } return 0; };

const jobs = {
  async dem({ url, g, name }) { const data = decodeHeights(await unpackPNG(await get(url)), g.w, g.h), copy = data.slice(); dem[name] = { ...g, data: copy }; return [{ data }, [data.buffer]]; },
  async city({ url }) { const r = decodeCity(await unpackPNG(await get(url))); return [r, r.transfer]; },
  async trees({ url, fx, fz }) { const r = scatterTrees(await unpackPNG(await get(url)), fx, fz, ground); return [r, [r.data.buffer, r.blocks.buffer]]; },
  async roads({ url, share }) { const r = decodeRoads(await unpackPNG(await get(url)), ground, share); return [r, r.transfer]; },
  async bytes({ url }) { const b = await unpackPNG(await get(url)); return [{ data: b }, [b.buffer]]; },
};
self.onmessage = async e => {
  const { id, job, args } = e.data;
  try { const [r, t] = await jobs[job](args); delete r.transfer; self.postMessage({ id, r }, t); }
  catch (err) { self.postMessage({ id, err: String(err?.message || err) }); }
};
