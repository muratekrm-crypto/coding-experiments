// The trial shift's end (src/app/trial.ts, job S-1): over once zone 4 is certified, bought or on credit, or further on;
// the card a few seconds of play later, and never across a short scene. And what the shift's keeper does with it
// (src/app/shift.ts finishTrial): saved once, then left alone, and one that came in over is not written to at all.

import { describe, expect, it } from 'vitest';
import { CEREMONY, TRIAL_ZONES, TrialClock, trialOver } from '../../src/app/trial.ts';
import { ShiftManager, type ShiftParts } from '../../src/app/shift.ts';
import { Slots, slotKey } from '../../src/app/slots.ts';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc } from '../../src/content/catalog.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { MemoryLocks } from '../../src/platform/locks.ts';
import { MemoryRecords, type StorageTrouble } from '../../src/platform/storage.ts';
import { applyCommand, checkCredit, hashState, refreshDerived, type Sim } from '../../src/sim/index.ts';
import type { TitleScreen } from '../../src/ui/title.ts';
import { eventsOf, newSim, own, run, worldFor } from './helpers.ts';

const never = (): boolean => false;

/** Zones 1 to 3 certified. */
function threeZones(): Sim {
  const sim = newSim();
  own(sim, { 'paper.cert': 2 });
  sim.ev.length = 0;
  return sim;
}

describe('when a trial shift is over', () => {
  it('not before zone 4 is certified, however much of the first three is done; then at once when it is bought', () => {
    const sim = newSim();
    expect(trialOver(sim)).toBe(false);
    own(sim, { 'paper.cert': 1 });
    expect(trialOver(sim)).toBe(false);
    own(sim, { 'paper.cert': 2 });
    for (let z = 1; z <= TRIAL_ZONES; z++) sim.s.zoneRem[z] = 0;
    expect(trialOver(sim)).toBe(false);
    // bought at the Pass, where a shift begins
    sim.s.money = priceMc(CATALOG[catalogIndex(CERT_ITEM)], 3);
    expect(applyCommand(sim, { t: 'buy', item: 'paper.cert' })).toBe(true);
    expect(eventsOf(sim, 'cert').at(-1)).toMatchObject({ zone: 4, credit: false });
    expect(trialOver(sim)).toBe(true);
  });

  it('when it comes on credit, nothing else being left to do', () => {
    const sim = threeZones();
    for (let z = 1; z <= TRIAL_ZONES; z++) sim.s.zoneRem[z] = 0;
    sim.s.money = 0;
    expect(trialOver(sim)).toBe(false);
    checkCredit(sim);
    expect(eventsOf(sim, 'cert')).toMatchObject([{ zone: 4, credit: true }]);
    expect(trialOver(sim)).toBe(true);
  });

  it('at every certificate past zone 4, to the last', () => {
    const levels = levelCount(CATALOG[catalogIndex(CERT_ITEM)]);
    for (let l = 3; l <= levels; l++) {
      const sim = newSim();
      own(sim, { 'paper.cert': l });
      expect(trialOver(sim), `level ${l}`).toBe(true);
    }
  });
});

describe('when the card comes', () => {
  /** Frames of a tenth of a second until the clock says so; the seconds it took (null: not within a minute). */
  function until(c: TrialClock, sim: Sim, scene: () => boolean = never): number | null {
    for (let i = 1; i <= 600; i++) if (c.update(0.1, sim, scene)) return i / 10;
    return null;
  }

  it('a few seconds after the certificate, a little later on credit (its line is longer), and once', () => {
    for (const [credit, secs] of [
      [false, CEREMONY.bought],
      [true, CEREMONY.credit],
    ] as const) {
      const sim = threeZones();
      const c = new TrialClock();
      expect(c.begin(sim)).toBe(false);
      expect(until(c, sim)).toBeNull();
      own(sim, { 'paper.cert': 3 });
      c.event({ t: 'cert', zone: 4, credit, mc: 1 });
      expect(Math.abs(until(c, sim)! - secs)).toBeLessThan(0.11);
      expect(c.over).toBe(true);
      expect(until(c, sim)).toBeNull();
      expect(secs).toBeGreaterThan(3);
      expect(secs).toBeLessThan(10);
    }
  });

  it('never while a short scene is on: right after it', () => {
    const sim = threeZones();
    const c = new TrialClock();
    c.begin(sim);
    own(sim, { 'paper.cert': 3 });
    let asked = 0;
    const secs = until(c, sim, () => ++asked < 40);
    expect(secs).toBeGreaterThan(CEREMONY.bought + 3.5);
    expect(asked).toBe(40);
  });

  it('at once for a shift that comes in past the trial, and not for the next one', () => {
    const sim = threeZones();
    own(sim, { 'paper.cert': 5 });
    const c = new TrialClock();
    expect(c.begin(sim)).toBe(true);
    expect(c.over).toBe(true);
    c.reset();
    expect(c.over).toBe(false);
    expect(c.begin(newSim())).toBe(false);
  });
});

/** A store whose writes fail for as long as `down` says why. */
class Disk extends MemoryRecords {
  down: StorageTrouble | null = null;
  override commit(...args: Parameters<MemoryRecords['commit']>): Promise<void> {
    this.failNext = this.down;
    return super.commit(...args);
  }
}

/** The shift's keeper on `disk`, with the page's side answering `answers`. */
function keeper(disk: Disk, answers: string[] = []): { shift: ShiftManager; sim: () => Sim; asked: string[][]; ended: () => number; begun: () => Promise<Sim> } {
  let sim = newSim();
  let ended = 0;
  const asked: string[][] = [];
  let tell: ((s: Sim) => void) | null = null;
  const parts: ShiftParts = {
    slots: new Slots(disk, new MemoryLocks(new Set())),
    title: { render: () => undefined, show: () => undefined } as unknown as TitleScreen,
    worldFor,
    newSeed: () => HOUSE_SEED,
    drawSeed: () => HOUSE_SEED,
    newSim: (w) => newSim(w.seed),
    secondsSim: (_prev, w) => newSim(w.seed),
    gesture: () => undefined,
    releasePointer: () => undefined,
    began: (b) => {
      sim = b.sim;
      refreshDerived(sim);
      tell?.(sim);
    },
    halt: () => undefined,
    stays: () => undefined,
    ended: () => ended++,
    ask: (lines) => {
      asked.push([...lines]);
      return Promise.resolve(answers.shift() ?? 'cancel');
    },
    picture: () => undefined,
    painted: () => Promise.resolve(),
    extras: () => ({ yaw: 0, pitch: 0, ui: { seenLocker: false, visited: [] } }),
    sim: () => sim,
    trouble: () => undefined,
  };
  const shift = new ShiftManager(parts);
  return { shift, sim: () => sim, asked, ended: () => ended, begun: () => new Promise((r) => (tell = r)) };
}

/** Everything a slot holds, as text. */
const held = (disk: Disk): string => JSON.stringify([...disk.data.entries()].sort(([a], [b]) => (a < b ? -1 : 1)), (_k, v: unknown) => (v instanceof Uint8Array ? Buffer.from(v).toString('base64') : v));

describe('the shift is kept, and then left alone', () => {
  it('its end is saved, even behind a save already on its way, and nothing is written after that', async () => {
    const disk = new Disk();
    const k = keeper(disk);
    await k.shift.startNow(1);
    own(k.sim(), { 'paper.cert': 2 });
    const before = k.shift.save();
    run(k.sim(), 60);
    own(k.sim(), { 'paper.cert': 3 });
    const end = hashState(k.sim().s);
    await k.shift.finishTrial(false);
    expect(await before).toBe(true);
    const after = held(disk);
    // hidden, closed, and back to the title: each asks for a save, and is told that all is kept
    expect(await k.shift.save()).toBe(true);
    expect(await k.shift.leave()).toBe(true);
    expect(k.asked).toEqual([]);
    expect(k.ended()).toBe(1);
    expect(held(disk)).toBe(after);
    const back = await new Slots(disk, new MemoryLocks(new Set())).load(1, worldFor);
    if (back.t !== 'ok') throw new Error(back.t);
    expect(hashState(back.restored.sim.s)).toBe(end);
  });

  it('one that cannot be saved is asked about on the way out, and saved there once it can be', async () => {
    const disk = new Disk();
    const k = keeper(disk, ['cancel']);
    await k.shift.startNow(1);
    await k.shift.save();
    run(k.sim(), 600);
    own(k.sim(), { 'paper.cert': 3 });
    disk.down = 'full';
    await k.shift.finishTrial(false);
    expect(k.shift.unsaved).toBe(true);
    expect(await k.shift.leave()).toBe(false);
    expect(k.asked).toHaveLength(1);
    disk.down = null;
    expect(await k.shift.leave()).toBe(true);
    const back = await new Slots(disk, new MemoryLocks(new Set())).load(1, worldFor);
    expect(back.t === 'ok' && back.restored.sim.s.tick).toBe(600);
  });

  it('one that came in over is not written to, whatever asks', async () => {
    const disk = new Disk();
    const first = keeper(disk);
    await first.shift.startNow(1);
    own(first.sim(), { 'paper.cert': 6 });
    expect(await first.shift.leave()).toBe(true);
    const was = held(disk);
    const k = keeper(disk);
    k.shift.preparing = false;
    await k.shift.refresh();
    const begun = k.begun();
    k.shift.open(1);
    await begun;
    await k.shift.finishTrial(true);
    expect(await k.shift.save()).toBe(true);
    expect(await k.shift.leave()).toBe(true);
    expect(held(disk)).toBe(was);
    expect(disk.data.has(slotKey(1, 'meta'))).toBe(true);
  });
});
