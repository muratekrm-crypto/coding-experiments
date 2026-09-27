// Landmarks sandbox: water + (real terrain unless ?terrain=0) + landmarks + orbit camera.
//   ?view=gg|ggunder|ggtop|baybridge|sas|downtown|alcatraz|sutro|coit|ferry|palace|oracle|sanmateo
//   ?time=day|dusk|night|<hours>   ?city=1 (also load the city)   ?only=Name,Name
import { createContext, startLoop } from '../src/core/context.js';
import { params, timeFromParams, setupEnv, setupTerrain, addWater, setupOrbit, statsOverlay, ll } from './city-kit.js';

const ctx = createContext();
window.__sim = ctx;
if (params.has('quality')) ctx.settings.set('quality', params.get('quality'));
const hours = timeFromParams(ctx);

const VIEWS = {
  gg: { from: ll(37.8052, -122.4655, 170), to: ll(37.8185, -122.4782, 110) },
  ggunder: { from: ll(37.8175, -122.4745, 40), to: ll(37.8215, -122.4790, 72) },
  ggtop: { from: ll(37.8120, -122.4800, 420), to: ll(37.8200, -122.4785, 80) },
  ggmarin: { from: ll(37.8320, -122.4870, 180), to: ll(37.8230, -122.4790, 120) },
  baybridge: { from: ll(37.7905, -122.3610, 190), to: ll(37.7995, -122.3770, 70) },
  sas: { from: ll(37.8085, -122.3470, 150), to: ll(37.8160, -122.3560, 80) },
  downtown: { from: ll(37.7985, -122.3830, 330), to: ll(37.7915, -122.3990, 140) },
  alcatraz: { from: ll(37.8205, -122.4145, 140), to: ll(37.8265, -122.4228, 30) },
  sutro: { from: ll(37.7480, -122.4420, 380), to: ll(37.7552, -122.4528, 200) },
  coit: { from: ll(37.8000, -122.4000, 190), to: ll(37.8024, -122.4058, 110) },
  ferry: { from: ll(37.7930, -122.3880, 90), to: ll(37.7955, -122.3937, 30) },
  palace: { from: ll(37.8045, -122.4440, 110), to: ll(37.8029, -122.4484, 25) },
  oracle: { from: ll(37.7740, -122.3840, 220), to: ll(37.7786, -122.3893, 10) },
  sanmateo: { from: ll(37.5750, -122.2300, 420), to: ll(37.5900, -122.2450, 30) },
};
const view = VIEWS[params.get('view')] ?? VIEWS.gg;

const systems = [];
systems.push(await setupEnv(ctx, hours));
addWater(ctx);
systems.push(await setupTerrain(ctx, { center: ll(37.80, -122.43), size: 30000, step: 40 }));
setupOrbit(ctx, view);
ctx.camera.updateMatrixWorld();
if (params.get('city') === '1') {
  const city = await import('../src/world/city/index.js');
  systems.push(await city.init(ctx, { focus: ctx.camera.position.clone(), warmupMs: 20000 }));
}
const lm = await import('../src/world/landmarks/index.js');
const t0 = performance.now();
const only = params.get('only')?.split(',');
const lmSys = await lm.init(ctx, { only, sync: true });
console.log('landmarks init ms', Math.round(performance.now() - t0), JSON.stringify(lmSys.info));
window.__lm = lmSys;
systems.push(lmSys);
systems.push(statsOverlay(ctx));
window.__ready = true;
startLoop(ctx, systems);
