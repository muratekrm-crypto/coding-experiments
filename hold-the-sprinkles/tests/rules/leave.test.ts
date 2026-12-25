// Leaving a shift that cannot be saved (src/app/shift.ts, D534): it is not left without asking, whatever kept it from
// being saved; the player is told that saves fail for as long as they do; and nothing is asked when nothing would be
// lost. The desk (desk.ts) is the shift's keeper as src/main.ts puts it together.

import { describe, expect, it } from 'vitest';
import { t } from '../../src/i18n/index.ts';
import { shiftTime } from '../../src/ui/title.ts';
import { Disk, desk } from './desk.ts';
import { run } from './helpers.ts';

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
    expect(d.onTitle).toEqual([[t('dlg.seconds'), t('dlg.secondsPlate')]]);
  });
});
