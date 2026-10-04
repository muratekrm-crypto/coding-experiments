// Runs the ambient update for many frames under the inspector's sampling heap profiler and prints
// the top allocation sites (self size) — only allocations made AFTER warm-up are sampled.
import { Session } from 'node:inspector/promises';
import * as THREE from 'three';
import { makeProbeCtx } from '/home/user/coding-experiments/sf-flight-sim/src/ambient/tools/allocProbe.mjs';
import { init } from '/home/user/coding-experiments/sf-flight-sim/src/ambient/index.js';
import { loadWaterQuery } from '/home/user/coding-experiments/sf-flight-sim/src/ambient/tools/planRoutes.mjs';

const which = process.env.PART ?? 'all';
const time = Number(process.env.TIME ?? 21.5);
const { terrain } = await loadWaterQuery();
const ctx = await makeProbeCtx({ time, terrain });
ctx.aircraft = { state: { position: new THREE.Vector3(1890, 6, 841), velocity: new THREE.Vector3(), altitudeAGL: 0, heading: 297.8 } };
const sys = await init(ctx);
for (let i = 0; i < 6000 && !ctx.ambient.roads?.state.built; i++) sys.update(0, ctx);
const dt = 1 / 60;
const A = ctx.ambient;
const F = A.frame;
const step = which === 'boats' ? () => { F.T += dt; A.boatsSystem.update(F, A.boats); } : which === 'air' ? () => sys.update(dt, ctx) : () => sys.update(dt, ctx);
for (let i = 0; i < 20000; i++) step();
const session = new Session();
session.connect();
await session.post('HeapProfiler.startSampling', { samplingInterval: 256 });
const N = 6000;
for (let i = 0; i < N; i++) step();
const { profile } = await session.post('HeapProfiler.stopSampling');
const sites = new Map();
(function walk(node, stack) {
  const cf = node.callFrame;
  const here = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber + 1}:${cf.columnNumber + 1}`;
  const st = [here, ...stack].slice(0, 3);
  if (node.selfSize > 0) {
    const k = st.join(' <- ');
    sites.set(k, (sites.get(k) ?? 0) + node.selfSize);
  }
  for (const c of node.children) walk(c, st);
})(profile.head, []);
const total = [...sites.values()].reduce((a, b) => a + b, 0);
console.log(`PART=${which} time=${time}: sampled ${(total / N).toFixed(1)} B/frame`);
for (const [k, v] of [...sites].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`${(v / N).toFixed(1).padStart(8)} B/f  ${k}`);
