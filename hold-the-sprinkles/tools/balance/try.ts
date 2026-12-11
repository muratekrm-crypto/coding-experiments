// Tuning aid: one model player on one seed, one line a minute (or every N
// minutes after the first ten). Not part of the check pipeline.
//
//   node tools/balance/try.ts [model] [minutes] [seed|house] [every]
import './override.ts';
import './unplan.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { FIND_TAKEN, TICKET_DONE, isCrewSource, isPlayerSource, starsEarned, starsSpent } from '../../src/sim/index.ts';
import { runModel } from './sim-run.ts';
import type { PolicyId } from './models.ts';

const model = (process.argv[2] ?? 'steady') as PolicyId;
const mins = Number(process.argv[3] ?? 60);
const seedArg = process.argv[4];
const seed = seedArg === undefined || !/^\d+$/.test(seedArg) ? HOUSE_SEED : Number(seedArg);
const every = Number(process.argv[5] ?? 2);
let lastT = 0;
let lastEarned = 0;
let lastPlayer = 0;
let lastCrew = 0;
const lastSrc = new Float64Array(12);
const lastMap: Record<string, number> = {};
const lastGoal: Record<string, number> = {};
const lastStand: Record<string, number> = {};
const r = runModel(seed, model, mins * 60, (sim, bot) => {
  const s = sim.s;
  const m = s.tick / 3600;
  let player = 0;
  let crew = 0;
  for (let src = 0; src < s.removedBy.length; src++) {
    if (isPlayerSource(src)) player += s.removedBy[src];
    else if (isCrewSource(src)) crew += s.removedBy[src];
  }
  if (m % every === 0 || m <= 10) {
    const secs = (s.tick - lastT) / 60;
    const removed = TOTAL_SPRINKLES - s.remaining;
    const g: Record<string, number> = {};
    for (const [k, v] of Object.entries(bot.goalTicks)) g[k] = v - (lastGoal[k] ?? 0);
    Object.assign(lastGoal, bot.goalTicks);
    const tot = Object.values(g).reduce((a, b) => a + b, 0);
    const st: string[] = [];
    for (const [k, v] of Object.entries(bot.standSecs)) {
      st.push(`${k[0]}${((100 * (v - (lastStand[k] ?? 0))) / secs).toFixed(0)}`);
      lastStand[k] = v;
    }
    const pct = (k: string): string => ((100 * (g[k] ?? 0)) / tot).toFixed(0).padStart(2);
    console.log(
      `${String(m).padStart(3)}m ${((removed / TOTAL_SPRINKLES) * 100).toFixed(3).padStart(7)}%` +
        ` you ${((player - lastPlayer) / secs).toFixed(1).padStart(6)}/s crew ${((crew - lastCrew) / secs).toFixed(1).padStart(5)}/s` +
        ` $${((s.earned - lastEarned) / 1e5 / (secs / 60)).toFixed(2).padStart(8)}/min earned $${(s.earned / 1e5).toFixed(2).padStart(9)} bank $${(s.money / 1e5).toFixed(2).padStart(8)}` +
        ` tool ${s.p.tool} cap ${sim.d.pouchCap} z${Array.from(s.zoneCert).join('')} in ${s.inlets.length - 1} col ${s.colonies.length} buys ${bot.purchases.length}` +
        ` work ${pct('work')} pour ${pct('pour')} ret ${pct('return')} err ${pct('errand')} dw ${pct('dwell')} (${st.join(' ')}) wait ${pct('wait')}`,
    );
    // by source (a second): vac, ride, ants, bots, posts; map actions since the last line
    const src = (k: number): string => ((s.removedBy[k] - lastSrc[k]) / secs).toFixed(0);
    const mp = Object.entries(bot.mapActs).map(([k, v]) => `${k[0]}${v - (lastMap[k] ?? 0)}`).join(' ');
    console.log(
      `      sc ${src(2)} vac ${src(3)} ride ${src(4)} fan ${src(5)} flies ${src(6)} ants ${src(7)} bots ${src(8)} posts ${src(9)} flag ${src(10)} | map ${mp} | bots ${s.bots.length} posts ${s.inlets.filter((i) => i.kind === 2).length}` +
        ` | gusts ${bot.habits.gusts} flags ${bot.habits.flags}`,
    );
    const done = s.ticketState.filter((x) => x === TICKET_DONE).length;
    const found = s.finds.filter((x) => x === FIND_TAKEN).length;
    console.log(
      `      tickets ${done} rail ${s.rail.map((r) => r.k).join(',')} finds ${found} stars ${starsEarned(s)}/${starsSpent(s)} perks ${bot.perks.map((x) => x.id).join(',')}` +
        ` | swaps ${bot.habits.swaps} dowses ${bot.habits.dowses} findTrips ${bot.habits.findTrips} flyTrips ${bot.habits.flyTrips} moments ${Array.from(s.momentN).join('/')}`,
    );
    lastSrc.set(s.removedBy);
    Object.assign(lastMap, bot.mapActs);
    lastT = s.tick;
    lastEarned = s.earned;
    lastPlayer = player;
    lastCrew = crew;
  }
});
console.log('firsts', Object.fromEntries(Object.entries(r.firsts).map(([k, v]) => [k, v === null ? null : Number((v / 60).toFixed(2))])), '(minutes)');
console.log('share', r.share);
const hm = (t: number | null): string => (t === null ? '-' : `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`);
console.log(`last call ${hm(r.lastCall)}, last sprinkle alone ${hm(r.lastOne)}, finish ${hm(r.finish)}`);
console.log('beats', r.beats.map((b) => `${(b.t / 60).toFixed(1)}m ${b.what}`).join('; '));
console.log(
  'purchases',
  r.purchases
    .map((p) => `${(p.tick / 3600).toFixed(1)}:${p.item}${p.level}${p.payback !== null && Number.isFinite(p.payback) ? '(' + p.payback.toFixed(0) + 's)' : ''}`)
    .join(' '),
);
console.log('ms', r.ms.toFixed(0));
