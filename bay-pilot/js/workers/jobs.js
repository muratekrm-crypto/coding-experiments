// The jobs that decode packed map data. They normally run in the data worker,
// or on the page itself where workers are not allowed.
import { load } from '../core/net.js';
import { unpackPNG, decodeHeights } from '../core/pack.js';
import { decodeCity } from '../world/citydata.js';
import { scatterTrees } from '../world/treedata.js';
import { decodeRoads } from '../world/roaddata.js';
import { decodeStreets } from '../world/streetdata.js';
import { buildHouses } from '../world/housework.js';
import { decodeSite } from '../world/sitedata.js';
import { decodeRaised } from '../world/raiseddata.js';

const get = async ({ url, data }) => (data || await load(url)).arrayBuffer();   // the address of a file, or the file itself
const dem = {};
const at = (g, x, z) => { const fx = (x - g.x0) / g.s, fz = (z - g.z0) / g.s, ix = Math.floor(fx), iz = Math.floor(fz); if (ix < 0 || iz < 0 || ix >= g.w - 1 || iz >= g.h - 1) return NaN; const i = iz * g.w + ix, d = g.data, u = fx - ix, v = fz - iz; return ((d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + g.w] * (1 - u) + d[i + g.w + 1] * u) * v - 100) * g.q; };
const ground = (x, z) => { for (const k of ['hi', 'core', 'far']) if (dem[k]) { const h = at(dem[k], x, z); if (h === h) return h; } return 0; };

export const jobs = {
  async dem({ g, name, ...a }) { const data = decodeHeights(await unpackPNG(await get(a)), g.w, g.h), copy = data.slice(); dem[name] = { ...g, data: copy }; return [{ data }, [data.buffer]]; },
  async city(a) { const r = decodeCity(await unpackPNG(await get(a)), ground); return [r, r.transfer]; },
  async trees({ fx, fz, ...a }) { const r = scatterTrees(await unpackPNG(await get(a)), fx, fz, ground); return [r, [r.data.buffer, r.blocks.buffer]]; },
  async roads({ share, ...a }) { const r = decodeRoads(await unpackPNG(await get(a)), ground, share); return [r, r.transfer]; },
  async streets({ fx, fz, ...a }) { const r = decodeStreets(await unpackPNG(await get(a)), fx, fz); return [r, r.transfer]; },
  async site(a) { const r = decodeSite(await unpackPNG(await get(a)), ground); return [r, r.transfer]; },
  async raised(a) { const r = decodeRaised(await unpackPNG(await get(a)), ground); return [r, r.transfer]; },
  async houses(a) { const r = buildHouses(a, ground); return [r, [r.P.buffer, r.N.buffer, r.Q.buffer, r.M.buffer]]; },
  async bytes(a) { const b = await unpackPNG(await get(a)); return [{ data: b }, [b.buffer]]; },
};
