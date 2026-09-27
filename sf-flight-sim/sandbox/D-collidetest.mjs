// node sandbox/D-collidetest.mjs — building collider sanity test on the real data
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.document = { baseURI: pathToFileURL(ROOT + '/').href };
globalThis.fetch = async (u) => new Response(fs.readFileSync(new URL(u)));
const THREE = await import('three');
const { loadWorldData } = await import(pathToFileURL(ROOT + '/src/data/index.js').href);
const { createBuildingCollider } = await import(pathToFileURL(ROOT + '/src/world/city/collide.js').href);
console.warn = () => {};
const data = await loadWorldData({ params: {} }, () => {});
let t = performance.now();
const fn = createBuildingCollider({ data }, null);
console.log('grid build ms', (performance.now() - t).toFixed(0));
const B = data.buildings;
let tallest = 0; for (let i = 1; i < B.count; i++) if (B.height[i] > B.height[tallest]) tallest = i;
const top = B.baseY[tallest] + B.height[tallest];
const c = new THREE.Vector3(B.cx[tallest], top * 0.5, B.cz[tallest]);
console.log('tallest', tallest, B.height[tallest].toFixed(0), 'inside mid ->', JSON.stringify(fn(c, 5)));
console.log('above roof ->', fn(new THREE.Vector3(c.x, top + 20, c.z), 5));
console.log('grazing roof ->', JSON.stringify(fn(new THREE.Vector3(c.x, top + 3, c.z), 5)));
console.log('beside (r+30 m) ->', fn(new THREE.Vector3(c.x + B.radius[tallest] + 30, top * 0.5, c.z), 5));
t = performance.now(); let hits = 0;
for (let k = 0; k < 100000; k++) { const x = -3000 + (k % 300) * 7, z = -8000 + Math.floor(k / 300) * 7; if (fn(new THREE.Vector3(x, 30, z), 3)) hits++; }
console.log('100k queries at 30 m over downtown:', (performance.now() - t).toFixed(0), 'ms, hits', hits);
t = performance.now();
for (let k = 0; k < 100000; k++) fn(new THREE.Vector3(-2000 + k * 0.01, 800, -7000), 5);
console.log('100k queries at 800 m:', (performance.now() - t).toFixed(0), 'ms');
