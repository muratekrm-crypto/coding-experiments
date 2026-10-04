import v8 from 'node:v8';
import * as THREE from 'three';
import { makeProbeCtx } from './allocProbe.mjs';
import { init } from '../index.js';
import { loadWaterQuery } from './planRoutes.mjs';
const { terrain } = await loadWaterQuery();
const ctx = await makeProbeCtx({ time: 21.5, terrain });
ctx.aircraft = { state: { position: new THREE.Vector3(1890, 6, 841), velocity: new THREE.Vector3(), altitudeAGL: 0, heading: 297.8 } };
const sys = await init(ctx);
for (let i = 0; i < 6000 && !ctx.ambient.roads?.state.built; i++) sys.update(0, ctx);
const dt = 1 / 60;
const A = ctx.ambient;
const F = A.frame;
const step = () => { F.T += dt; A.boatsSystem.update(F, A.boats); };
for (let i = 0; i < 20000; i++) step();
const spaces = () => Object.fromEntries(v8.getHeapSpaceStatistics().map((s) => [s.space_name, s.space_used_size]));
for (let pass = 0; pass < 4; pass++) {
  const a = spaces();
  for (let i = 0; i < 1000; i++) step();
  const b = spaces();
  console.log(Object.keys(a).map((k) => `${k}:${((b[k] - a[k]) / 1000).toFixed(1)}`).join('  '));
}
