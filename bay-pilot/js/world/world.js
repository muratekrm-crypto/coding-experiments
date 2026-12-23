import * as THREE from '../../vendor/three.min.js';
import { U } from '../render/uniforms.js';
import { Structures } from './builder.js';
import { buildBridges } from './bridges.js';
import { buildLandmarks, SOLIDS } from './landmarks.js';
import { Lights } from './lights.js';
import { Airports } from './airport.js';
import { Trees } from './trees.js';
import { Scrub } from './scrub.js';
import { Cars, Boats, Jets } from './traffic.js';
import { Parked } from './parked.js';
import { Site } from './site.js';
import { Raised } from './raised.js';
import { Clouds } from '../render/clouds.js';
import { GLOW } from './roaddata.js';
import { abs } from '../core/worker.js';
import { load } from '../core/net.js';

// Everything that stands on the terrain and is not a generic building.
export async function buildWorld(engine, step = () => { }) {
  const e = engine, w = {}, ground = (x, z) => e.terrain.height(x, z), J = async f => (await load(abs(f))).json(); e.world = w; w.ground = ground;
  const [ap, br] = await Promise.all([J('data/airports.json'), J('data/bridges.json')]);
  const S = w.structures = e.add(new Structures(e)), list = []; w.lights = e.add(new Lights(e));
  w.bridges = buildBridges(e, S, list, br, ground); step('Köprüler'); await 0;
  buildLandmarks(S, ground, list); w.lights.add(list); step('Simge yapılar');
  w.airports = e.add(new Airports(e, ap, ground, S, w.lights)); step('Havaalanları'); w.trees = e.add(new Trees(e)); w.scrub = e.add(new Scrub(e, ap)); e.clouds = w.clouds = new Clouds(e); w.cars = e.add(new Cars(e, w)); w.parked = e.add(new Parked(e, w)); w.boats = e.add(new Boats(e, w)); w.jets = e.add(new Jets(e, w)); w.site = e.add(new Site(e, w)); w.raised = e.add(new Raised(e, w)); step('Trafik');
  // surface under a point: bridge deck if above it, else ground or water
  w.surface = (x, z, y = 1e9) => { const g = ground(x, z); let d = w.bridges.deck(x, z); if (d === null || y <= d - 3) d = w.raised.at(x, z, 0, 0, y + 3); return d !== null && y > d - 3 ? Math.max(d, g) : g; };
  w.hit = (x, y, z) => { const g = ground(x, z); for (const [a, b, r0, r1, h] of SOLIDS) { const q = y - ground(a, b); if (q < h && (x - a) ** 2 + (z - b) ** 2 < (r0 + (r1 - r0) * Math.max(0, q) / h) ** 2) return 'bina'; } if (w.bridges.hit(x, y, z) || w.raised.hit(x, y, z)) return 'köprü'; if (w.boats.hit(x, y, z)) return 'gemi'; if (w.jets.hit(x, y, z)) return 'yolcu uçağı'; const s = w.site.hit(x, y, z); if (s) return s; if (y - g < 340 && e.city.topAt(x, z, y) > y) return 'bina'; return null; };
  const roads = e.worker.run('roads', { url: abs('data/roads.png'), share: 1 }).then(r => {
    w.lights.more(r.cells); w.lampCells = r.cells; const t = new THREE.DataTexture(r.glow, GLOW.n, GLOW.n, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; U.tGlow.value = t; w.paths = r.paths; step('Yollar');
  }).catch(err => console.warn('roads', err));   // no street lights or cars then
  w.roadsReady = roads; return w;
}
