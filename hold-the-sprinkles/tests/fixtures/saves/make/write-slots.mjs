// Writes saves with an earlier build's own code (the slot layout, from M2 on).
// Run from make.mjs as: node write-slots.mjs <that build's project dir> <out dir> <plan JSON>
// The plan: { seed, points: [{ name, slot, until }] } where `until` is seconds of game time,
// 'bell' (the bell has rung) or 'last' (one sprinkle left). The build's reference
// player (tools/balance) plays one shift from a fresh game; at each point a new
// slot is written by that build's SlotWriter (three saves, 20 s of play apart, so
// the slot holds its newest save, the one before and the session backup), and the
// newest save is exported with that build's toFile.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [dir, out, planText] = process.argv.slice(2);
const plan = JSON.parse(planText);
const load = (p) => import(pathToFileURL(join(dir, p)).href);
const simIx = await load('src/sim/index.ts');
const { Bot } = await load('tools/balance/bot.ts');
const { MODELS } = await load('tools/balance/models.ts');
const simRun = await load('tools/balance/sim-run.ts');
const { SlotWriter } = await load('src/app/slots.ts');
const { toFile } = await load('src/app/save.ts');
const { RunLog } = await load('src/app/runlog.ts');

// IndexedDB keeps a structured clone of what it is given; so does this store.
const db = new Map();
const store = {
  async get(key) {
    return db.has(key) ? structuredClone(db.get(key)) : null;
  },
  async commit(puts, deletes = []) {
    for (const k of deletes) db.delete(k);
    for (const p of puts) db.set(p.key, structuredClone(p));
  },
  async keys() {
    return [...db.keys()];
  },
};

const sim = simIx.createSim({ seed: plan.seed, world: simIx.generateWorld(plan.seed) });
simIx.refreshDerived(sim);
const bot = new Bot(sim, MODELS.steady, plan.seed);
const s = sim.s;
let input = simIx.neutralInput(s.p.yaw);
const play = (ticks) => {
  for (let i = 0; i < ticks; i++) {
    input = bot.tick();
    simIx.step(sim, input);
    if (simRun.settleTick) simRun.settleTick(sim, bot);
  }
};
const reached = (until) => (until === 'bell' ? s.endTick >= 0 : until === 'last' ? s.remaining <= 1 : s.tick >= until * 60);
const CAP = 7 * 3600 * 60;
// a fixed wall clock: the stamps in the files do not depend on when they were made
let now = Date.UTC(2026, 11, 1, 12, 0, 0);
mkdirSync(out, { recursive: true });
const report = [];
for (const pt of plan.points) {
  while (!reached(pt.until) && s.tick < CAP) play(60);
  if (!reached(pt.until)) throw new Error(`point ${pt.name} not reached by ${s.tick} ticks`);
  const w = new SlotWriter(pt.slot, store, null);
  const extras = () => ({ sim, extras: { yaw: input.yaw, pitch: input.aimPitch, ui: { seenLocker: true, visited: [] } }, log: new RunLog().toJSON() });
  for (let k = 0; k < 3; k++) {
    if (k > 0) play(20 * 60);
    now += 20_000;
    const realNow = Date.now;
    Date.now = () => now;
    try {
      if (!(await w.save(extras))) throw new Error(`save failed at ${pt.name}`);
    } finally {
      Date.now = realNow;
    }
  }
  writeFileSync(join(out, `${pt.name}.file.json`), toFile(w.latest));
  report.push({ name: pt.name, slot: pt.slot, tick: s.tick, remaining: s.remaining, schema: s.schema, endTick: s.endTick ?? null, money: s.money });
  console.log(JSON.stringify(report.at(-1)));
}
// the store as IndexedDB holds it: binary parts tagged, everything else as written
const tagged = JSON.stringify(Object.fromEntries([...db.entries()].sort()), (_k, v) => (v instanceof Uint8Array ? { $bytes: Buffer.from(v).toString('base64') } : v));
writeFileSync(join(out, 'idb.json'), tagged);
writeFileSync(join(out, 'points.json'), JSON.stringify(report, null, 1));
