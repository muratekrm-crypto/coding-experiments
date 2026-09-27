// Node smoke/perf test for the city geometry builders on the real baked data.
//   node sandbox/D-nodetest.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.document = { baseURI: pathToFileURL(ROOT + '/').href };
globalThis.fetch = async (u) => new Response(fs.readFileSync(new URL(u)));
const { loadWorldData } = await import(pathToFileURL(ROOT + '/src/data/index.js').href);
const { makeEarcut } = await import(pathToFileURL(ROOT + '/src/world/city/geom/earcut.js').href);
const { makeCore } = await import(pathToFileURL(ROOT + '/src/world/city/geom/core.js').href);
const { makeBuildings } = await import(pathToFileURL(ROOT + '/src/world/city/geom/buildings.js').href);
const { makeRoads } = await import(pathToFileURL(ROOT + '/src/world/city/geom/roads.js').href);
const { CITY_CONST, ROAD_PRIORITY } = await import(pathToFileURL(ROOT + '/src/world/city/config.js').href);
const { prepareCityData, rasterPatch } = await import(pathToFileURL(ROOT + '/src/world/city/source.js').href);

const origWarn = console.warn; console.warn = () => {};
let t = performance.now();
const data = await loadWorldData({ params: {} }, () => {});
console.warn = origWarn;
console.log('data', ((performance.now() - t) / 1000).toFixed(1), 's', Object.keys(data).join(','));
const engine = { data, world: { exclusions: [], isBuildingExcluded: () => false } };
const { msg, info } = prepareCityData(engine);
console.log('info', JSON.stringify(info));
const C = { ...CITY_CONST, ROAD_PRIORITY };
const core = makeCore(C);
makeBuildings(core, makeEarcut(), C);
makeRoads(core, C);
t = performance.now();
const ir = core.init(msg);
console.log('init ms', (performance.now() - t).toFixed(0), 'sky', ir.sky, 'maxChunkB', Math.max(...ir.bCount), 'maxChunkR', Math.max(...ir.rCount));
const TI = data.terrain.inner, LC = data.landclass?.inner;
function job(type, x0, z0, size, extra) {
  const terr = rasterPatch(TI, x0 - 60, z0 - 60, x0 + size + 60, z0 + size + 60, size > 1000 ? 2 : 1);
  const lc = LC ? rasterPatch(LC, x0, z0, x0 + size, z0 + size, 2) : null;
  const t0 = performance.now();
  const r = core.jobs[type]({ x0, z0, size, terr, lc, ...extra }).result;
  const g = r.geo;
  console.log(type, JSON.stringify(extra), `(${x0},${z0})`, (performance.now() - t0).toFixed(0), 'ms', g ? `v=${g.nv} tri=${g.ni / 3}` : 'empty', r.buildings ?? r.segments ?? '');
  return r;
}
// downtown chunk around Transamerica (-2009,-7789) -> chunk x0=-3000? use -2000..-1000, z -8000..-7000
job('bld', -3000, -8000, 1000, { lod: 0, q: 32 });
job('bld', -3000, -8000, 1000, { lod: 1, q: 32 });
job('bld', -10000, -4000, 1000, { lod: 0, q: 32 }); // Sunset
job('bld', -10000, -4000, 1000, { lod: 1, q: 32 });
job('bld', -10000, -6000, 4000, { lod: 2, q: 12 });
job('bld', -10000, -6000, 4000, { lod: 3, q: 12 });
job('road', -3000, -8000, 1000, { kind: 'chunk', q: 32 });
job('road', -10000, -4000, 1000, { kind: 'chunk', q: 32 });
job('road', -10000, -6000, 4000, { kind: 'tile', q: 12 });
t = performance.now();
const sky = core.jobs.sky({ q: 12 }).result;
console.log('sky ms', (performance.now() - t).toFixed(0), 'groups', sky.groups.length, 'verts', sky.groups.reduce((a, g) => a + g.geo.nv, 0), 'avLights', sky.lights.length / 4);
t = performance.now();
const L = core.jobs.lights({}).result.lights;
console.log('lights ms', (performance.now() - t).toFixed(0), 'count', L.length / 4);
// road width stats per class
const R = data.roads, wsum = new Float64Array(14), wn = new Float64Array(14);
for (let i = 0; i < R.count; i++) { wsum[R.cls[i]] += R.width[i]; wn[R.cls[i]]++; }
console.log('road width avg by class', Array.from(wsum, (s, i) => (wn[i] ? (s / wn[i]).toFixed(1) : '-')).join(' '), 'n', Array.from(wn).join(' '));
