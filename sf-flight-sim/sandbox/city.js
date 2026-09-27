// City sandbox: real (or ?mock=1) buildings on the real terrain (terrain system or fallback decoder).
//   ?view=downtown|overview|sunset|street|peninsula  ?time=day|dusk|night|<hours>  ?mock=1  ?terrain=0
//   ?quality=low|medium|high  ?landmarks=1
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { params, timeFromParams, setupEnv, setupTerrain, addWater, setupOrbit, statsOverlay, ll } from './city-kit.js';

const ctx = createContext();
window.__sim = ctx;
if (params.has('quality')) ctx.settings.set('quality', params.get('quality'));
const hours = timeFromParams(ctx);

const VIEWS = {
  downtown: { from: ll(37.7765, -122.4105, 420), to: ll(37.7915, -122.3985, 60) },
  overview: { from: ll(37.715, -122.47, 2600), to: ll(37.78, -122.425, 0) },
  sunset: { from: ll(37.7555, -122.505, 180), to: ll(37.758, -122.47, 20) },
  street: { from: ll(37.7985, -122.4075, 110), to: ll(37.7925, -122.401, 120) },
  peninsula: { from: ll(37.64, -122.37, 900), to: ll(37.70, -122.42, 0) },
  bay: { from: ll(37.805, -122.345, 250), to: ll(37.79, -122.40, 80) },
};
const view = VIEWS[params.get('view')] ?? VIEWS.downtown;

const systems = [];
systems.push(await setupEnv(ctx, hours));
addWater(ctx);
systems.push(await setupTerrain(ctx));
setupOrbit(ctx, view);
ctx.camera.updateMatrixWorld();

let cityData;
if (params.get('mock') === '1') {
  const { createMockBuildings } = await import('../src/world/city/mockBuildings.js');
  cityData = createMockBuildings({ count: 60000 });
}
const city = await import('../src/world/city/index.js');
const t0 = performance.now();
const citySys = await city.init(ctx, { data: cityData, focus: ctx.camera.position.clone(), warmupMs: 20000 });
console.log('city init ms', Math.round(performance.now() - t0));
window.__city = citySys;
systems.push(citySys);
if (params.get('landmarks') === '1') {
  const lm = await import('../src/world/landmarks/index.js');
  systems.push(await lm.init(ctx, { sync: true }));
}
systems.push(statsOverlay(ctx, () => citySys.stats?.()));
window.__ready = true;
startLoop(ctx, systems);
