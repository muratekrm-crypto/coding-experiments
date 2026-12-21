// The line under the counter for a busbot done with its block (src/ui/botline.ts; job M6-25b). docs/SPEC.md,
// "Attention": "No information is carried by sound alone or by voice" (CMF-038): the botDone beep is heard wherever
// the player is, so the heads-up display says it too. The line is news, not the answer to the player's own press:
// it waits its turn behind what is on the line, names the busbot as the map does (or says how many), counts the
// busbots done while it waits or is up into the one line, lets go of a busbot given a block meanwhile, comes back
// when it is covered, and says itself again in the other language. And time away sends no botDone at all, so a
// return brings no burst of these lines.

import { afterEach, describe, expect, it } from 'vitest';
import { BOT_TUNING } from '../../src/content/crew.ts';
import { FEEDBACK } from '../../src/content/feedback.ts';
import { setLocale, t } from '../../src/i18n/index.ts';
import { TU_SHIFT } from '../../src/sim/geom.ts';
import { CREW_SRC } from '../../src/sim/away.ts';
import { BLOCKS_U, BLOCK_CELLS, SRC_BOTS, SRC_TWEEZERS, applyCommand, nextBlock, playerBlock, step, sweepTile, syncBots } from '../../src/sim/index.ts';
import { BOT_LINE, BOT_LINE_SECONDS, BotLine } from '../../src/ui/botline.ts';
import { HintLine } from '../../src/ui/hintqueue.ts';
import { eventsOf, newSim, own } from './helpers.ts';

/** The line's words for one busbot, by its number on the map (index + 1), and for `n` of them. */
const one = (n: number): string => t('hint.botDone', { n });
const many = (n: number): string => t('hint.botsDone', { n });

/**
 * Run the line on in frames of a tenth of a second for `secs`: each stretch of what it says ('' while it is clear)
 * and how many tenths it lasted.
 */
function run(line: HintLine, secs: number): [string, number][] {
  const out: [string, number][] = [];
  for (let i = 0; i < Math.round(secs * 10); i++) {
    line.frame(0.1);
    const now = line.on ? line.text : '';
    const last = out[out.length - 1];
    if (last && last[0] === now) last[1]++;
    else out.push([now, 1]);
  }
  return out;
}

const words = (st: [string, number][]): string[] => st.map(([w]) => w);

/** A stretch's length in tenths, to within a frame (the seconds count down in floating point). */
function lasted(st: [string, number][], w: string, tenths: number): void {
  const found = st.find(([x]) => x === w);
  expect(found, w).toBeDefined();
  expect(Math.abs(found![1] - tenths), `${w}: ${found![1]} tenths, not ${tenths}`).toBeLessThanOrEqual(1);
}

describe('the hint line: what a hint that counts something needs of it', () => {
  it('knows whether a hint is on the line or waiting for it, to show or to come back', () => {
    const line = new HintLine();
    expect(line.has('a')).toBe(false);
    line.wait({ id: 'a', secs: 5, kind: 'lasting', low: false, make: () => 'A' });
    expect(line.has('a')).toBe(true);
    line.frame(0.1);
    expect([line.text, line.has('a')]).toEqual(['A', true]);
    // covered: it waits to come back
    line.show('B', 3, 'b');
    expect([line.has('a'), line.has('b')]).toEqual([true, true]);
    run(line, 8.5);
    expect([line.on, line.has('a'), line.has('b')]).toEqual([false, false, false]);
  });

  it('says the hint on the line again, by the maker it showed with, keeping its time or giving it more', () => {
    let n = 1;
    const line = new HintLine();
    line.wait({ id: 'count', secs: 5, kind: 'lasting', low: false, make: () => () => `count ${n}` });
    run(line, 2);
    n = 2;
    expect(line.restate('count')).toBe(true);
    expect(line.text).toBe('count 2');
    expect(line.left).toBeCloseTo(3.1, 9);
    expect(line.restate('count', 5)).toBe(true);
    expect(line.left).toBe(5);
    // not on the line, or words given as they are: nothing to say again
    expect(line.restate('other', 5)).toBe(false);
    line.show('plain', 3, 'plain');
    expect(line.restate('plain', 9)).toBe(false);
    expect([line.text, line.left]).toEqual(['plain', 3]);
  });
});

describe('the line for a busbot done with its block (CMF-038)', () => {
  afterEach(() => setLocale('en'));

  it('waits its turn: the answer to a press on the line is not covered; then it names the busbot as the map does, for its time', () => {
    const line = new HintLine();
    let shown = 0;
    const bots = new BotLine(line, () => shown++);
    line.show('Lane lock on', 3, 'hud.laneLock.on', 'passing');
    run(line, 1);
    expect(bots.done(1)).toBe(false);
    expect(line.text).toBe('Lane lock on');
    expect(shown).toBe(0);
    const st = run(line, 12);
    expect(words(st)).toEqual(['Lane lock on', one(2), '']);
    lasted(st, one(2), BOT_LINE_SECONDS * 10);
    expect(one(2)).toBe('Busbot 2 finished its block. It is waiting for another.');
    // its sight is recorded once, when it shows
    expect(shown).toBe(1);
  });

  it('on a clear line it shows at the end of the frame', () => {
    const line = new HintLine();
    const bots = new BotLine(line);
    bots.done(0);
    expect(line.on).toBe(false);
    line.frame(1 / 60);
    expect(line.text).toBe(one(1));
  });

  it('counts busbots done together into one line: in the same frame, while it waits, and while it is up, its time renewed', () => {
    const line = new HintLine();
    let shown = 0;
    const bots = new BotLine(line, () => shown++);
    // three in one frame: one line for the three
    bots.done(0);
    bots.done(3);
    bots.done(5);
    expect(line.queue.filter((q) => q.id === BOT_LINE)).toHaveLength(1);
    line.frame(0.1);
    expect(line.text).toBe(many(3));
    expect(shown).toBe(1);
    // one more while it is up: the same line, said again with the count, for its whole time again
    run(line, 4);
    expect(bots.done(1)).toBe(true);
    expect([line.text, line.left]).toEqual([many(4), BOT_LINE_SECONDS]);
    expect(line.queue).toEqual([]);
    expect(shown).toBe(2);
    const st = run(line, 10);
    expect(words(st)).toEqual([many(4), '']);
    lasted(st, many(4), BOT_LINE_SECONDS * 10);
    // gone, it starts again from the next one
    bots.done(2);
    line.frame(0.1);
    expect(line.text).toBe(one(3));
    // while it waits behind another hint, the busbots done meanwhile are counted in
    const busy = new HintLine();
    const late = new BotLine(busy);
    busy.show('news', 4, 'hud.reported');
    late.done(4);
    run(busy, 1);
    late.done(6);
    expect(busy.queue.filter((q) => q.id === BOT_LINE)).toHaveLength(1);
    expect(words(run(busy, 12))).toEqual(['news', many(2), '']);
  });

  it('lets go of a busbot given a block, on the map or by the planner: the line says the others, or goes', () => {
    const line = new HintLine();
    const bots = new BotLine(line);
    bots.done(0);
    bots.done(2);
    line.frame(0.1);
    expect(line.text).toBe(many(2));
    run(line, 2);
    // one given a block: the other is left, said by its number; the time is not renewed
    expect(bots.given(0)).toBe(true);
    expect(line.text).toBe(one(3));
    expect(line.left).toBeCloseTo(BOT_LINE_SECONDS - 2, 9);
    // a busbot the line does not speak for changes nothing
    expect(bots.given(7)).toBe(false);
    expect(line.text).toBe(one(3));
    // the last one given a block: the line goes at once
    expect(bots.given(2)).toBe(true);
    expect(line.on).toBe(false);
    expect(line.has(BOT_LINE)).toBe(false);
    // and one waiting its turn is passed over when its busbot was given a block before it showed
    const busy = new HintLine();
    const late = new BotLine(busy);
    busy.show('news', 3, 'hud.reported');
    late.done(1);
    late.given(1);
    expect(busy.has(BOT_LINE)).toBe(false);
    expect(words(run(busy, 10))).toEqual(['news', '']);
  });

  it('goes at the last one, up or waiting: the crew has stopped, and the next busbot done starts a line of its own', () => {
    const line = new HintLine();
    const bots = new BotLine(line);
    bots.done(0);
    bots.done(1);
    line.frame(0.1);
    expect(line.text).toBe(many(2));
    expect(bots.clear()).toBe(true);
    expect(bots.bots).toEqual([]);
    expect(line.has(BOT_LINE)).toBe(false);
    expect(words(run(line, 1))).toEqual(['']);
    // nothing there: nothing to take away
    expect(bots.clear()).toBe(false);
    // one waiting behind another hint goes too, and what it covers is not cut short
    const busy = new HintLine();
    const late = new BotLine(busy);
    busy.show('One left. Everything else has stopped.', 3, 'test.lastOne');
    late.done(4);
    expect(late.clear()).toBe(true);
    expect(words(run(busy, 10))).toEqual(['One left. Everything else has stopped.', '']);
    // after that, the next one done is a line of its own
    late.done(2);
    busy.frame(0.1);
    expect(busy.text).toBe(one(3));
  });

  it('covered by a hint shown at once, it comes back after it; a busbot done meanwhile is counted in when it does', () => {
    const line = new HintLine();
    const bots = new BotLine(line);
    bots.done(0);
    line.frame(0.1);
    run(line, 1);
    line.show('Pinned. It is marked on the map.', 4, 'hud.pinned', 'passing');
    const st = run(line, 12);
    expect(words(st)).toEqual(['Pinned. It is marked on the map.', one(1), '']);
    // it had 5 s left when it was covered
    lasted(st, one(1), 50);
    // covered, and another busbot done while it waits to come back: it comes back once, with both
    const again = new HintLine();
    const both = new BotLine(again);
    both.done(0);
    again.frame(0.1);
    run(again, 1);
    again.show('The crew turned something up. It is marked on the map.', 4, 'hud.reported');
    expect(both.done(6)).toBe(false);
    expect(again.queue.filter((q) => q.id === BOT_LINE)).toHaveLength(1);
    expect(words(run(again, 12))).toEqual(['The crew turned something up. It is marked on the map.', many(2), '']);
  });

  it('says itself again in Turkish when the language changes while it is up, by the busbot\'s name on the map', () => {
    const line = new HintLine();
    const bots = new BotLine(line);
    bots.done(1);
    line.frame(0.1);
    expect(line.text).toBe(one(2));
    setLocale('tr');
    line.relabel();
    expect(line.text).toBe(one(2));
    expect(line.text).toBe('Robot komi 2 bloğunu bitirdi, yeni bir blok bekliyor.');
    expect(line.text.startsWith(t('map.bot.name', { n: 2 }))).toBe(true);
    bots.done(3);
    expect(line.text).toBe('2 robot komi bloklarını bitirdi, her biri yeni bir blok bekliyor.');
  });

  it('is the feedback table\'s row: the line is its sight, and it stays the row\'s time', () => {
    expect(FEEDBACK.botDone.seen).toContain('hint');
    expect(FEEDBACK.botDone.secs).toBe(BOT_LINE_SECONDS);
    expect(BOT_LINE_SECONDS).toBeGreaterThanOrEqual(5);
  });
});

describe('time away and the busbots', () => {
  it('busbots that finish their blocks while the player is away send no botDone: the receipt counts their work, and the display gets no burst of lines', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 4, 'crew.bots': 1, 'crew.fleet': 2 });
    syncBots(sim);
    const s = sim.s;
    expect(s.bots.length).toBe(3);
    // each busbot on its own block of open frosting nearest the Pass, as the planner would choose them, every tile
    // of it but one swept already, so that all three finish well within the absence
    for (let i = 0; i < s.bots.length; i++) {
      const b = nextBlock(sim, playerBlock(sim), i);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(applyCommand(sim, { t: 'assign', bot: i, block: b })).toBe(true);
      const open = tilesOfBlock(b).filter((t) => s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[sim.world.tileZone[t]] === 1);
      expect(open.length).toBeGreaterThan(0);
      for (const t of open.slice(1)) sweepTile(sim, t, SRC_TWEEZERS);
    }
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'away', ticks: 30 * 3600 })).toBe(true);
    for (const b of s.bots) expect(b.k).toBe(BLOCK_CELLS);
    expect(eventsOf(sim, 'botDone')).toEqual([]);
    const away = eventsOf(sim, 'away');
    expect(away).toHaveLength(1);
    expect(away[0].removed[CREW_SRC.indexOf(SRC_BOTS)]).toBeGreaterThan(0);
    // without the absence, the same three finishing in play each send one
    const live = newSim();
    own(live, { 'paper.cert': 4, 'crew.bots': 1, 'crew.fleet': 2 });
    syncBots(live);
    for (let i = 0; i < live.s.bots.length; i++) {
      const b = nextBlock(live, playerBlock(live), i);
      applyCommand(live, { t: 'assign', bot: i, block: b });
      const open = tilesOfBlock(b).filter((t) => live.s.tileDone[t] === 0 && live.s.tileRem[t] > 0 && live.s.zoneCert[live.world.tileZone[t]] === 1);
      for (const t of open.slice(1)) sweepTile(live, t, SRC_TWEEZERS);
    }
    live.ev.length = 0;
    const done: number[] = [];
    for (let k = 0; k < 30 * 3600 && done.length < 3; k++) {
      step(live, { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: 0, buttons: 0 });
      for (const e of eventsOf(live, 'botDone')) done.push(e.bot);
      live.ev.length = 0;
    }
    expect(done.sort()).toEqual([0, 1, 2]);
  });
});

/** The tiles of block b. */
function tilesOfBlock(b: number): number[] {
  const side = BOT_TUNING.blockTiles;
  const bi = b % BLOCKS_U;
  const bj = Math.floor(b / BLOCKS_U);
  const out: number[] = [];
  for (let tj = bj * side; tj < (bj + 1) * side; tj++) for (let ti = bi * side; ti < (bi + 1) * side; ti++) out.push((tj << TU_SHIFT) | ti);
  return out;
}
