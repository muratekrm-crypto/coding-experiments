// Node smoke test of I's road traffic (no browser): node tools/I/smoke.mjs
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
globalThis.document = { baseURI: 'file://' + ROOT + '/', querySelector: () => null };
globalThis.fetch = async (url) => {
  const p = new URL(url).pathname; const buf = fs.readFileSync(p);
  return { ok: true, headers: { get: () => String(buf.length) }, body: null, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), json: async () => JSON.parse(buf.toString()), text: async () => buf.toString() };
};
const THREE = await import('three');
const { loadCityData } = await import(ROOT + '/src/data/city.js');
const { buildRoutes, RoadTraffic } = await import(ROOT + '/src/world/traffic/roads.js');
const city = await loadCityData(null, null);
const g = await city.loadRoadGraph();
// fake E lanes: a straight "bridge" lane
const lanes = [{ name: 'test', dir: 'E', speed: 22, lanes: [[[0, 60, 0], [20, 60, 0], [40, 60, 0], [400, 60, 0]]] }];
let t0 = performance.now();
const routes = buildRoutes(g, lanes, () => 5, (m) => console.log(m));
console.log('buildRoutes ms', Math.round(performance.now() - t0), 'routes', routes.length);
const engine = { world: { getTerrainHeight: () => 5 }, sharedUniforms: { uNight: { value: 0 }, uTime: { value: 0 }, uResolution: { value: new THREE.Vector2(960, 540) } } };
t0 = performance.now();
const rt = new RoadTraffic(engine, routes, { maxCars: 3400, maxHeavy: 440 });
console.log('pack ms', Math.round(performance.now() - t0), JSON.stringify(rt.stats));
const cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 100000);
for (const [name, pos, look] of [['downtown 450m', [-1500, 450, -8200], [800, 0, -9500]], ['baybridge', [1500, 500, -6500], [3500, 20, -8000]], ['sfo', [2500, 600, 14000], [0, 0, 11000]]]) {
  cam.position.set(...pos); cam.lookAt(new THREE.Vector3(...look)); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  let ms = 0; const N = 30;
  for (let i = 0; i < N; i++) { const a = performance.now(); rt.update(1000 + i / 60, cam.position, cam, 0.85, 0); ms += performance.now() - a; }
  const e = rt.cars.instanceMatrix.array; let bad = 0; for (let i = 0; i < rt.nCar * 16; i++) if (!Number.isFinite(e[i])) bad++;
  console.log(name, 'cars', rt.nCar, 'heavy', rt.nHeavy, 'ms/frame', (ms / N).toFixed(3), 'NaN', bad, 'first', Array.from(e.slice(12, 15)).map(Math.round).join(','));
}
