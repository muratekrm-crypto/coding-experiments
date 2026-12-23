// ground height and height of the big bridges' decks (NaN beside them) at a list of points: node heights.mjs bay-pilot points.f32 out.f32
import fs from 'fs'; import path from 'path'; const [, , P0, src, out] = process.argv, P = path.resolve(P0) + '/';
const { unpackPNG, decodeHeights } = await import(P + 'js/core/pack.js'), { buildBridges } = await import(P + 'js/world/bridges.js');
const ix = JSON.parse(fs.readFileSync(P + 'data/index.json')), ab = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, dem = {};
for (const k of ['hi', 'core']) { const g = ix.dem[k]; dem[k] = { ...g, data: decodeHeights(await unpackPNG(ab(P + `data/dem/${k}.png`)), g.w, g.h) }; }
const at = (g, x, z) => { const fx = (x - g.x0) / g.s, fz = (z - g.z0) / g.s, i0 = Math.floor(fx), j0 = Math.floor(fz); if (i0 < 0 || j0 < 0 || i0 >= g.w - 1 || j0 >= g.h - 1) return NaN; const i = j0 * g.w + i0, d = g.data, u = fx - i0, v = fz - j0; return ((d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + g.w] * (1 - u) + d[i + g.w + 1] * u) * v - 100) * g.q; };
const ground = (x, z) => { for (const k of ['hi', 'core']) { const h = at(dem[k], x, z); if (h === h) return h; } return 0; };
const br = buildBridges(null, { add: () => ({ g: {} }) }, [], JSON.parse(fs.readFileSync(P + 'data/bridges.json')), ground), I = new Float32Array(ab(src)), O = new Float32Array(I.length);
for (let i = 0; i < I.length; i += 2) { O[i] = ground(I[i], I[i + 1]); O[i + 1] = br.deck(I[i], I[i + 1]) ?? NaN; } fs.writeFileSync(out, Buffer.from(O.buffer)); console.log(I.length / 2, 'points');
