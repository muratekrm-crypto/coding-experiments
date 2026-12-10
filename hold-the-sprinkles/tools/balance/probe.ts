// Tuning aid: where does the time go in a window of play? Not part of the pipeline.
//   node tools/balance/probe.ts [model] [from minute] [length in minutes]
import './override.ts';
import './unplan.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { ACT_FULL, ACT_IDLE, ACT_POUR, ACT_WALK, ACT_WORK, createSim, refreshDerived, step } from '../../src/sim/index.ts';
import { Bot } from './bot.ts';
import { MODELS, type PolicyId } from './models.ts';
import { worldOf } from './sim-run.ts';

const model = (process.argv[2] ?? 'steady') as PolicyId;
const from = Number(process.argv[3] ?? 20) * 3600;
const len = Number(process.argv[4] ?? 2) * 3600;
const sim = createSim({ seed: HOUSE_SEED, world: worldOf(HOUSE_SEED) });
refreshDerived(sim);
const bot = new Bot(sim, MODELS[model], HOUSE_SEED);
let strokes = 0;
const hist: Record<string, number> = {};
let strokeN = 0;
let plucks = 0;
let useTicks = 0;
let pours = 0;
let pourN = 0;
const act0 = new Float64Array(5);
let rem0 = 0;
for (let i = 0; i < from + len; i++) {
  const inp = bot.tick();
  if (i === from) {
    act0.set(sim.s.act);
    rem0 = sim.s.remaining;
    for (const k of Object.keys(bot.standSecs)) bot.standSecs[k] = 0;
  }
  step(sim, inp);
  if (i >= from) {
    if (inp.buttons & 1) useTicks++;
    for (const e of sim.ev) {
      if (e.t === 'stroke') {
        strokes++;
        strokeN += e.n;
        const b = bot as unknown as { aimedLattice: number };
        const k = b.aimedLattice >= 0 ? 'lattice' : 'cleanup';
        hist[k] = (hist[k] ?? 0) + 1;
        hist[k + 'N'] = (hist[k + 'N'] ?? 0) + e.n;
        if (e.n === 0) hist.zero = (hist.zero ?? 0) + 1;
        const room = sim.d.pouchCap - sim.s.pouchN;
        if (room === 0) hist.roomLimited = (hist.roomLimited ?? 0) + 1;
      } else if (e.t === 'pluck') plucks++;
      else if (e.t === 'pourEnd') {
        pours++;
        pourN += e.n;
      }
    }
  }
  bot.observe(sim.ev);
  sim.ev.length = 0;
  sim.fx.n = 0;
  sim.dirty.n = 0;
  sim.dirty.flag.fill(0);
}
const secs = len / 60;
const a = Array.from(sim.s.act).map((x, k) => ((x - act0[k]) / 60 / secs) * 100);
console.log(`window ${from / 3600}..${(from + len) / 3600} min, tool ${sim.s.p.tool}, radius ${sim.d.brushRadius} rate ${sim.d.brushRate} cap ${sim.d.pouchCap} pour ${sim.d.pourRate}/${sim.d.inletIntake}`);
console.log(`removed ${rem0 - sim.s.remaining} (${((rem0 - sim.s.remaining) / secs).toFixed(1)}/s); strokes ${strokes} (${(strokes / secs).toFixed(2)}/s, ${(strokeN / Math.max(1, strokes)).toFixed(1)} each); plucks ${plucks}; use held ${((useTicks / len) * 100).toFixed(0)}%`);
console.log(`pours ${pours}, ${(pourN / Math.max(1, pours)).toFixed(0)} each`);
console.log(`activity: work ${a[ACT_WORK].toFixed(0)}% walk ${a[ACT_WALK].toFixed(0)}% pour ${a[ACT_POUR].toFixed(0)}% full ${a[ACT_FULL].toFixed(0)}% idle ${a[ACT_IDLE].toFixed(0)}%`);
console.log('goals', bot.goalTicks);
console.log('stand', bot.standSecs);
console.log('strokes', hist);
