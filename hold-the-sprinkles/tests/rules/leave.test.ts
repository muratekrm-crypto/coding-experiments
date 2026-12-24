// Leaving a shift that cannot be saved (src/app/shift.ts, D534): it is not left without asking, whatever kept it from
// being saved; the player is told that saves fail for as long as they do; and nothing is asked when nothing would be
// lost. The desk below is the shift's keeper as src/main.ts puts it together, with the page's side written down.

import { describe, expect, it } from 'vitest';
import { ShiftManager, type ShiftParts } from '../../src/app/shift.ts';
import { Slots } from '../../src/app/slots.ts';
import { MemoryLocks } from '../../src/platform/locks.ts';
import { MemoryRecords, type StorageTrouble } from '../../src/platform/storage.ts';
import type { Sim } from '../../src/sim/index.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { t } from '../../src/i18n/index.ts';
import { shiftTime, type TitleScreen, type TitleState } from '../../src/ui/title.ts';
import { newSim, run, worldFor } from './helpers.ts';

/** A store whose writes fail for as long as `down` says why. */
class Disk extends MemoryRecords {
  down: StorageTrouble | null = null;
  override commit(...args: Parameters<MemoryRecords['commit']>): Promise<void> {
    this.failNext = this.down;
    return super.commit(...args);
  }
}

interface Desk {
  shift: ShiftManager;
  /** What the page was told, in order: 'halt', 'stays', 'ended'. */
  calls: string[];
  /** The questions asked over the break card: their lines. */
  asked: string[][];
  /** What was asked on the title. */
  onTitle: string[][];
  /** What the player was told about saving. */
  told: (StorageTrouble | null)[];
  title: () => TitleState;
  sim: () => Sim;
}

/** `answers`: what the player presses when asked over the break card, one by one. */
async function desk(store: MemoryRecords | null, answers: string[] = []): Promise<Desk> {
  const calls: string[] = [];
  const asked: string[][] = [];
  const onTitle: string[][] = [];
  const told: (StorageTrouble | null)[] = [];
  let sim = newSim();
  let state: TitleState | null = null;
  const title = {
    render: (s: TitleState) => (state = s),
    show: () => undefined,
    ask: (lines: string[]) => (onTitle.push(lines), Promise.resolve('cancel')),
    say: () => Promise.resolve(),
  };
  const parts: ShiftParts = {
    slots: new Slots(store, new MemoryLocks(new Set())),
    title: title as unknown as TitleScreen,
    worldFor,
    newSeed: () => HOUSE_SEED,
    drawSeed: () => HOUSE_SEED,
    newSim: (w) => newSim(w.seed),
    secondsSim: (_prev, w) => newSim(w.seed),
    gesture: () => undefined,
    releasePointer: () => undefined,
    began: (b) => (sim = b.sim),
    halt: () => calls.push('halt'),
    stays: () => calls.push('stays'),
    ended: () => calls.push('ended'),
    ask: (lines) => {
      asked.push([...lines]);
      const a = answers.shift();
      if (a === undefined) throw new Error(`a question nobody expected: ${lines.join(' ')}`);
      return Promise.resolve(a);
    },
    picture: () => undefined,
    extras: () => ({ yaw: 0, pitch: 0, ui: { seenLocker: false, visited: [] } }),
    sim: () => sim,
    trouble: (k) => told.push(k),
  };
  const shift = new ShiftManager(parts);
  await shift.startNow(1);
  await shift.save();
  return { shift, calls, asked, onTitle, told, title: () => state!, sim: () => sim };
}

describe('a shift that cannot be saved', () => {
  for (const why of ['full', 'failed'] as const) {
    it(`is left only when the player says so, and is told why and how much would go (${why})`, async () => {
      const disk = new Disk();
      const d = await desk(disk, ['cancel', 'leave']);
      run(d.sim(), 3 * 60 * 60);
      expect(await d.shift.save()).toBe(true);
      const kept = d.sim().s.tick;
      run(d.sim(), 90 * 60);
      disk.down = why;
      expect(d.shift.unsaved).toBe(false); // (no save has failed yet)
      expect(await d.shift.leave()).toBe(false);
      expect(d.asked).toEqual([[t(why === 'full' ? 'dlg.unsavedFull' : 'dlg.unsavedFailed'), t('dlg.unsavedSince', { time: shiftTime(90 * 60) })]]);
      // it is still open, with all of its work, and holds its slot
      expect(d.calls).toEqual(['halt', 'stays']);
      expect(d.shift.slot).toBe(1);
      expect(d.shift.unsaved).toBe(true);
      expect(d.sim().s.tick).toBe(kept + 90 * 60);
      expect(await d.shift.leave()).toBe(true);
      expect(d.asked).toHaveLength(2);
      expect(d.calls).toEqual(['halt', 'stays', 'halt', 'ended']);
      // the title says what is the matter, and has the shift as it was last saved
      expect(d.title().storage).toBe(why);
      expect(d.title().cards[0].state).toMatchObject({ t: 'ok', info: { tick: kept } });
    });
  }

  it('is saved and left without a word once saving works again', async () => {
    const disk = new Disk();
    const d = await desk(disk, ['cancel']);
    run(d.sim(), 600);
    disk.down = 'full';
    expect(await d.shift.leave()).toBe(false);
    disk.down = null;
    expect(await d.shift.leave()).toBe(true);
    expect(d.asked).toHaveLength(1);
    expect(d.told).toEqual(['full', null]);
    expect(d.title().storage).toBe('ok');
    expect(d.title().cards[0].state).toMatchObject({ t: 'ok', info: { tick: d.sim().s.tick } });
  });

  it('is left without a question when the last save that worked holds all of it', async () => {
    const disk = new Disk();
    const d = await desk(disk);
    run(d.sim(), 600);
    expect(await d.shift.save()).toBe(true);
    disk.down = 'failed';
    expect(await d.shift.leave()).toBe(true);
    expect(d.asked).toEqual([]);
  });

  it('is asked about in a browser that keeps no saves too', async () => {
    const d = await desk(null, ['cancel', 'leave']);
    run(d.sim(), 600);
    expect(d.shift.unsaved).toBe(true);
    expect(await d.shift.leave()).toBe(false);
    expect(d.asked).toEqual([[t('dlg.unsavedOff'), t('dlg.unsavedAll')]]);
    expect(await d.shift.leave()).toBe(true);
    expect(d.title().storage).toBe('off');
  });

  it('says that saves fail when they begin to, every ten minutes of the shift while they do, and when they work again', async () => {
    const disk = new Disk();
    const d = await desk(disk);
    disk.down = 'full';
    for (let m = 0; m < 25; m++) {
      expect(await d.shift.save()).toBe(false);
      run(d.sim(), 60 * 60);
    }
    expect(d.told).toEqual(['full', 'full', 'full']); // at once, after ten minutes and after twenty
    disk.down = null;
    expect(await d.shift.save()).toBe(true);
    expect(await d.shift.save()).toBe(true);
    expect(d.told).toEqual(['full', 'full', 'full', null]);
  });

  it('is not left for a Second Helping either, unless the player says so', async () => {
    const disk = new Disk();
    const d = await desk(disk, ['cancel', 'leave']);
    run(d.sim(), 600);
    d.sim().s.endTick = d.sim().s.tick;
    disk.down = 'failed';
    await d.shift.secondsAfterShift();
    expect(d.asked).toHaveLength(1);
    expect(d.shift.slot).toBe(1);
    expect(d.onTitle).toEqual([]);
    await d.shift.secondsAfterShift();
    expect(d.shift.slot).toBeNull();
    // the finished shift was not saved, but it is what the Second Helping follows
    expect(d.onTitle).toEqual([[t('dlg.seconds'), t('dlg.secondsNoCrew')]]);
  });
});
