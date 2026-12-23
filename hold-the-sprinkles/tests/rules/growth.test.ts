// Nothing the game keeps grows with the time played (docs/SPEC.md, "Drawing tens of millions of sprinkles": "no code
// whose cost grows with lifetime totals"; job M7-10). The whole game, its rules, its picture, its display, its sound
// and its run log, plays on for twenty-four minutes on a stub page (stubpage.ts) with the reference player's hands, and
// every list, map, set, table and long text that can be reached from it is measured every four minutes: one that is
// longer each time is a list that something goes over, copies or saves at a cost that never stops growing. The few
// that do grow have an end, and are named here with it.

import { beforeAll, describe, expect, it } from 'vitest';
import { LOG_CAP, RunLog } from '../../src/app/runlog.ts';
import type { SimEvent } from '../../src/sim/index.ts';
import { PROG_CAP } from '../../src/sim/state.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { buildFixture } from '../../tools/balance/fixtures.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { openGame, openStubPage } from './stubpage.ts';

const LOOKS = 6;
const MINUTES = 4;
const FPS = 10;

/** What may grow, and where it ends. */
const BOUNDED: readonly (readonly [where: string, most: number, why: string])[] = [
  ['sim.s.prog', PROG_CAP * 2, 'the progress record, thinned to every other pair when it is full (sim/history.ts)'],
  ['log.entries', LOG_CAP, 'the run log: about three lines a minute, its older minutes joined two by two when it is full (app/runlog.ts); a save makes text only of the new ones'],
  ['log.text', LOG_CAP * 200, 'its lines as text, made once each'],
  ['heard.played', Infinity, "the stub page's own record of what was played"],
  ['heard.loops', Infinity, "the stub page's own record of what looped"],
];

/** How long everything is that can be reached from `root`, by where it is: lists, maps, sets, tables, and texts of any length worth counting. */
function lengths(root: Record<string, unknown>): Map<string, number> {
  const out = new Map<string, number>();
  const seen = new Set<unknown>();
  // nearest first: a thing kept in two places goes by its shorter name
  const queue: [x: unknown, at: string][] = Object.entries(root).map(([k, x]) => [x, k]);
  for (let q = 0; q < queue.length; q++) {
    const [x, at] = queue[q];
    if (typeof x === 'string' && x.length >= 256) out.set(at, x.length);
    if (typeof x !== 'object' || x === null || seen.has(x)) continue;
    seen.add(x);
    if (ArrayBuffer.isView(x)) out.set(at, x.byteLength);
    else if (x instanceof Map || x instanceof Set) {
      out.set(at, x.size);
      let i = 0;
      for (const [k, v] of x.entries()) queue.push([k, `${at}.key${i}`], [v, `${at}.${i++}`]);
    } else {
      const keys = Object.keys(x);
      out.set(at, keys.length);
      for (const k of keys) queue.push([(x as Record<string, unknown>)[k], `${at}.${k}`]);
    }
  }
  return out;
}

const looks: Map<string, number>[] = [];
let ticks = 0;
let removed = 0;

beforeAll(async () => {
  openStubPage();
  const { sim } = buildFixture('2h');
  const from = { tick: sim.s.tick, remaining: sim.s.remaining };
  const g = await openGame(sim);
  const { heard, game, renderer, hud, sfx, controls } = g;
  const log = new RunLog();
  log.session(sim, new Date(0));
  const bot = new Bot(sim, MODELS.steady, sim.s.seed);
  const unread: SimEvent[] = [];
  game.parts.listeners = [(ev) => void unread.push(ev), (ev) => log.event(ev, sim)];
  game.parts.onFrame = () => log.frame(sim);
  game.autopilot = (out) => {
    bot.observe(unread);
    unread.length = 0;
    const inp = bot.tick();
    Object.assign(out, inp);
    controls.setView(inp.aimYaw, inp.aimPitch);
  };
  for (let k = 0; k < LOOKS; k++) {
    for (let i = MINUTES * 60 * FPS; i > 0; i--) game.frame(1 / FPS);
    log.toJSON();
    looks.push(lengths({ heard, game, renderer, hud, sfx, controls, log, sim }));
  }
  ticks = sim.s.tick - from.tick;
  removed = from.remaining - sim.s.remaining;
}, 300_000);

describe('what the game keeps as it is played', () => {
  it('grows with nothing: no list is longer at every look, but those that have an end', () => {
    // the shift went on all the while
    expect(ticks).toBeGreaterThan(LOOKS * MINUTES * 3000);
    expect(removed).toBeGreaterThan(1_000_000);
    const first = looks[0];
    const growing = [...first.keys()].filter((at) => looks.every((look, k) => k === 0 || (look.get(at) ?? 0) > looks[k - 1].get(at)!));
    const listed = new Map(BOUNDED.map(([at, most]) => [at, most]));
    expect(growing.filter((at) => !listed.has(at)).map((at) => `${at}: ${looks.map((l) => l.get(at)).join(', ')}`), 'longer at every look: give it an end, or make what reads it cost the same however long it is').toEqual([]);
    // the look sees what does grow, and each of those is short of its end
    for (const at of ['sim.s.prog', 'log.entries', 'log.text']) expect(growing, 'seen to grow').toContain(at);
    for (const at of growing) expect(looks[LOOKS - 1].get(at), at).toBeLessThanOrEqual(listed.get(at)!);
  });
});
