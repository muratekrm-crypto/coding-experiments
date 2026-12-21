// Writes saves with an earlier build's own code (the single save of before the
// slots: 'slot1' and 'slot1.backup', M1 and the start of M2).
// Run from make.mjs as: node write-legacy.mjs <that build's project dir> <out dir> <plan JSON>
// The plan: { seed, saves: [seconds of game time, ...] }. The build plays from a
// fresh game: its reference player (tools/balance) where it has one, otherwise
// the tweezers aimed at the nearest piece by its own test helper
// (tests/rules/helpers.ts, aimAtNearest). At each time its SaveManager saves, as
// its autosave did (the first save, and every tenth after it, also writes the
// backup).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [dir, out, planText] = process.argv.slice(2);
const plan = JSON.parse(planText);
const load = (p) => import(pathToFileURL(join(dir, p)).href);
const simIx = await load('src/sim/index.ts');
const { SaveManager } = await load('src/app/save.ts');

const db = new Map();
const store = {
  async put(rec) {
    db.set(rec.key, structuredClone(rec));
  },
  async get(key) {
    return db.has(key) ? structuredClone(db.get(key)) : null;
  },
  async delete(key) {
    db.delete(key);
  },
  async keys() {
    return [...db.keys()];
  },
};

const sim = simIx.createSim({ seed: plan.seed, world: simIx.generateWorld(plan.seed) });
simIx.refreshDerived(sim);
const s = sim.s;
let input = simIx.neutralInput(s.p.yaw);
let next;
if (existsSync(join(dir, 'tools/balance/bot.ts'))) {
  const { Bot } = await load('tools/balance/bot.ts');
  const { MODELS } = await load('tools/balance/models.ts');
  const bot = new Bot(sim, MODELS.steady, plan.seed);
  next = () => bot.tick();
} else {
  // the toy's own test helper aims the tweezers; with a full pouch the player walks to the chute and
  // pours, as the toy's own pour test does (tests/rules/toy.test.ts)
  const { aimAtNearest } = await load('tests/rules/helpers.ts');
  const { passProp } = await load('src/content/pass.ts');
  const geom = await load('src/sim/geom.ts');
  const chute = passProp('chute');
  const cu = chute.x / geom.R_MAJOR;
  const cv = chute.y / geom.R_TUBE;
  const out2 = [0, 0];
  let i = 0;
  let pouring = false;
  let back = null;
  next = () => {
    i++;
    if (s.pouchN >= sim.d.pouchCap) pouring = true;
    if (pouring && s.pouchN === 0) pouring = false;
    if (pouring) {
      geom.aimAngles(s.p.u, s.p.v, geom.EYE_HEIGHT, cu, cv, out2);
      const far = geom.surfDist(s.p.u, s.p.v, cu, cv) > 1.0;
      return { mf: far ? 1 : 0, ms: 0, yaw: out2[0], aimYaw: out2[0], aimPitch: -0.5, buttons: simIx.BTN_POUR };
    }
    const aim = aimAtNearest(sim, i * 0.9, 0.6 + 0.2 * (i % 8));
    if (aim) {
      back = [s.p.u, s.p.v];
      return aim;
    }
    // nothing in reach: back to where the last piece came from, or on along the ring
    if (back && geom.surfDist(s.p.u, s.p.v, back[0], back[1]) > 0.5) {
      geom.aimAngles(s.p.u, s.p.v, geom.EYE_HEIGHT, back[0], back[1], out2);
      return { mf: 1, ms: 0, yaw: out2[0], aimYaw: out2[0], aimPitch: -0.5, buttons: simIx.BTN_POUR };
    }
    back = null;
    return { ...simIx.neutralInput(s.p.yaw), mf: 1 };
  };
}
const saves = new SaveManager(store);
let now = Date.UTC(2026, 11, 1, 12, 0, 0);
mkdirSync(out, { recursive: true });
const report = [];
for (const at of plan.saves) {
  while (s.tick < at * 60) {
    input = next();
    simIx.step(sim, input);
  }
  now += 30_000;
  const realNow = Date.now;
  Date.now = () => now;
  try {
    if (!(await saves.save(sim, { yaw: input.yaw, pitch: input.aimPitch }))) throw new Error(`save failed at ${at}: ${saves.lastError}`);
  } finally {
    Date.now = realNow;
  }
  report.push({ at, tick: s.tick, remaining: s.remaining, money: s.money, format: JSON.parse(db.get('slot1').header).sim.format });
  console.log(JSON.stringify(report.at(-1)));
}
const tagged = JSON.stringify(Object.fromEntries([...db.entries()].sort()), (_k, v) => (v instanceof Uint8Array ? { $bytes: Buffer.from(v).toString('base64') } : v));
writeFileSync(join(out, 'idb.json'), tagged);
writeFileSync(join(out, 'points.json'), JSON.stringify(report, null, 1));
