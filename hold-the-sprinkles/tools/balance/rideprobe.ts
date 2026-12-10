// Scratch tuning aid (not part of the pipeline): where the Glazier's time goes.
//   node tools/balance/rideprobe.ts [model] [from minute] [length in minutes]   (HTS_SEED=n for another seed)
import './override.ts';
import './unplan.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { createSim, refreshDerived, step } from '../../src/sim/index.ts';
import { TOOL_RIDE, TOOL_VAC } from '../../src/content/tools.ts';
import { Bot } from './bot.ts';
import { MODELS, type PolicyId } from './models.ts';
import { worldOf } from './sim-run.ts';

const model = (process.argv[2] ?? 'steady') as PolicyId;
const from = Number(process.argv[3] ?? 116) * 3600;
const len = Number(process.argv[4] ?? 6) * 3600;
const seed = Number(process.env.HTS_SEED ?? HOUSE_SEED);
const sim = createSim({ seed, world: worldOf(seed) });
refreshDerived(sim);
const bot = new Bot(sim, MODELS[model], seed);
const B = bot as unknown as { goal: { k: string }; dwell: number; lanes: null | { phase: string; n: number; lanes: number[]; lane: number; tool: number }; allow: number; done: number };
const ticks: Record<string, number> = {};
const take: Record<string, number> = {};
const speed: Record<string, number> = {};
let plans = 0;
let lastPlan: unknown = null;
const planN: number[] = [];
const planL: number[] = [];
let throttled = 0;
const SRC_RIDE = TOOL_RIDE;
const SRC_VAC = TOOL_VAC;
let r0 = 0;
let app: { t0: number; d: number; kind: string } | null = null;
const apps: Record<string, { n: number; secs: number; dist: number }> = {};
let v0 = 0;
let stand0: Record<string, number> = {};
for (let i = 0; i < from + len; i++) {
  const inp = bot.tick();
  const before = sim.s.removedBy[SRC_RIDE] + sim.s.removedBy[SRC_VAC];
  step(sim, inp);
  if (i === from) {
    stand0 = { ...bot.standSecs };
    r0 = sim.s.removedBy[SRC_RIDE];
    v0 = sim.s.removedBy[SRC_VAC];
  }
  if (i >= from) {
    const got = sim.s.removedBy[SRC_RIDE] + sim.s.removedBy[SRC_VAC] - before;
    let k: string;
    if (B.dwell > 0) k = 'dwell';
    else if (B.goal.k !== 'work') k = B.goal.k;
    else if (B.lanes) k = `${B.lanes.tool === TOOL_RIDE ? 'ride' : 'vac'}:${B.lanes.phase}`;
    else k = `work:tool${sim.s.p.tool}`;
    ticks[k] = (ticks[k] ?? 0) + 1;
    take[k] = (take[k] ?? 0) + got;
    speed[k] = (speed[k] ?? 0) + Math.abs(sim.s.p.rideV);
    if (B.lanes && B.lanes !== lastPlan) {
      plans++;
      lastPlan = B.lanes;
      planN.push(B.lanes.n);
      planL.push(B.lanes.lanes.length);
      const L = B.lanes as unknown as { ti0: number; n: number; lanes: number[]; tool: number };
      const T = (B as unknown as { tile: number }).tile;
      const tz = sim.world.tileZone[T];
      const f = sim.s.tileRem[T] / sim.world.tileStart[T];
      const tj = T >>> 9;
      // the band's freshness along the run, by column
      const cols: string[] = [];
      for (let c = -14; c <= 14; c++) {
        const col = (((T & 511) + c) % 512 + 512) % 512;
        const t2 = (tj << 9) | col;
        const ok = sim.s.tileDone[t2] === 0 && sim.s.zoneCert[sim.world.tileZone[t2]] === 1;
        cols.push(ok ? String(Math.min(9, Math.floor((10 * sim.s.tileRem[t2]) / sim.world.tileStart[t2]))) : sim.s.tileDone[t2] ? '.' : 'x');
      }
      if (plans <= 14) console.log(`plan t${T} z${tz} f${f.toFixed(2)} tool${L.tool} n${L.n} lanes${L.lanes.length} row ${cols.join('')} at ${(i / 3600).toFixed(2)}m`);
    }
    if (B.lanes && B.lanes.phase === 'go' && inp.mf === 0) throttled++;
    // approach episodes: how long, how far, new plan or a resume
    const inApp = B.dwell <= 0 && B.goal.k === 'work' && B.lanes !== null && B.lanes.phase === 'approach';
    if (inApp && !app) {
      const L = B.lanes as unknown as { x0: number; lane: number; ti0: number; lanes: number[]; tool: number };
      const pt = [0, 0];
      (bot as unknown as { lanePoint(o: number[]): boolean }).lanePoint(pt);
      const du = Math.abs(((pt[0] - sim.s.p.u + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * (170 + 57 * Math.cos(sim.s.p.v));
      const dv = Math.abs(pt[1] - sim.s.p.v) * 57;
      app = { t0: i, d: Math.hypot(du, dv), kind: L.x0 === L.x0 ? 'resume' : L.lane > 0 ? 'lane' : 'plan' };
    } else if (!inApp && app) {
      const k = app.kind;
      apps[k] = apps[k] ?? { n: 0, secs: 0, dist: 0 };
      apps[k].n++;
      apps[k].secs += (i - app.t0) / 60;
      apps[k].dist += app.d;
      app = null;
    }
  }
  bot.observe(sim.ev);
  sim.ev.length = 0;
  sim.fx.n = 0;
  sim.dirty.n = 0;
  sim.dirty.flag.fill(0);
}
const secs = len / 60;
console.log(`window ${from / 3600}..${(from + len) / 3600} min; deck ${sim.d.deckWidth} speed ${sim.d.rideSpeed} hopper ${sim.d.hopperCap} hookup ${sim.d.hookupRange}`);
console.log(`ride ${((sim.s.removedBy[SRC_RIDE] - r0) / secs).toFixed(0)}/s vac ${((sim.s.removedBy[SRC_VAC] - v0) / secs).toFixed(0)}/s`);
for (const k of Object.keys(ticks).sort()) {
  console.log(`${k.padEnd(16)} ${((ticks[k] / len) * 100).toFixed(1).padStart(5)}%  take ${(take[k] / (ticks[k] / 60)).toFixed(0).padStart(6)}/s  speed ${(speed[k] / ticks[k]).toFixed(2)}`);
}
const avg = (a: number[]): string => (a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(1);
console.log(`plans ${plans}, tiles a run ${avg(planN)}, lanes ${avg(planL)}; throttled in go ${((throttled / len) * 100).toFixed(1)}%`);
console.log('stand in the window', Object.fromEntries(Object.entries(bot.standSecs).map(([k, v]) => [k, Math.round(v - (stand0[k] ?? 0))])));
for (const [k, a] of Object.entries(apps)) console.log(`approach ${k}: ${a.n} times, ${(a.secs / a.n).toFixed(1)} s each, ${(a.dist / a.n).toFixed(1)} m each`);
