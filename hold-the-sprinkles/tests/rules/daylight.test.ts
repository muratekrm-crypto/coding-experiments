// Time of day follows progress (src/render/daylight.ts): the stage from the
// share removed, an ease of a few seconds when a step is crossed, a loaded
// shift in its own stage at once, and no darkness anywhere along the way.

import { describe, expect, it } from 'vitest';
import { DAYLIGHT } from '../../src/content/daylight.ts';
import { DaylightClock, STAGE_EASE, STAGE_LIGHT, hexLinear, lightShare, stageAt, type Light } from '../../src/render/daylight.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { MILESTONE_ORDER } from '../../src/sim/stars.ts';
import type { Sim } from '../../src/sim/state.ts';

const lum = (c: readonly number[]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/** The same measure as tests/content/systems.test.ts: key, fill and sky together, times exposure. */
const light = (l: Light): number => (lum(l.key) + lum(l.fill) + lum(l.sky)) * l.exposure;

describe('time of day', () => {
  it('reads the stage from the share removed: morning to 1%, lunch to 10%, golden hour to 50%, closing time after', () => {
    expect(DAYLIGHT.map((d) => d.id)).toEqual(['morning', 'lunch', 'golden', 'closing']);
    const at = (share: number): string => DAYLIGHT[stageAt(share)].id;
    expect(at(0)).toBe('morning');
    expect(at(0.0099)).toBe('morning');
    expect(at(0.01)).toBe('lunch');
    expect(at(0.0999)).toBe('lunch');
    expect(at(0.1)).toBe('golden');
    expect(at(0.4999)).toBe('golden');
    expect(at(0.5)).toBe('closing');
    expect(at(1)).toBe('closing');
  });

  it('moves on with the milestones: the light follows the share at the last milestone reached, so that every step is crossed at a milestone', () => {
    // the feedback table's milestone row: "the light shifts if a time-of-day step was crossed" (job M6-21)
    const after = (m: number): number => lightShare({ s: { milestone: m } } as unknown as Sim);
    expect(after(0)).toBe(0);
    const steps: { m: number; at: number; stage: string }[] = [];
    for (let m = 1; m <= MILESTONE_ORDER.length; m++) {
      expect(after(m)).toBe(MILESTONE_ORDER[m - 1].at / TOTAL_SPRINKLES);
      if (stageAt(after(m)) !== stageAt(after(m - 1))) steps.push({ m, at: MILESTONE_ORDER[m - 1].at, stage: DAYLIGHT[stageAt(after(m))].id });
    }
    // three steps, each at one milestone: lunch with the first past 1% (500,000), golden hour at 10%, closing time at 50%
    expect(steps).toEqual([
      { m: expect.any(Number), at: 500_000, stage: 'lunch' },
      { m: expect.any(Number), at: Math.ceil(TOTAL_SPRINKLES * 0.1), stage: 'golden' },
      { m: expect.any(Number), at: Math.ceil(TOTAL_SPRINKLES * 0.5), stage: 'closing' },
    ]);
    // between 1% and the 500,000 milestone the light is still the morning's
    const before500k = MILESTONE_ORDER.findIndex((s) => s.at === 500_000);
    expect(MILESTONE_ORDER[before500k - 1].at / TOTAL_SPRINKLES).toBeLessThan(0.01);
    expect(DAYLIGHT[stageAt(after(before500k))].id).toBe('morning');
  });

  it('turns the table\'s colours into linear light as three.js does', () => {
    expect(hexLinear('#FFFFFF')).toEqual([1, 1, 1]);
    expect(hexLinear('#000000')).toEqual([0, 0, 0]);
    const [g] = hexLinear('#808080');
    expect(g).toBeCloseTo(0.2158605, 6);
    const [r] = hexLinear('#FF0000', 0.5);
    expect(r).toBeCloseTo(0.5, 9);
  });

  it('starts a shift in its own stage at once, and eases into a crossed step over a few seconds', () => {
    const c = new DaylightClock();
    expect(c.stage).toBe(0);
    expect(c.now).toEqual(STAGE_LIGHT[0]);
    c.snap(0.3);
    expect(DAYLIGHT[c.stage].id).toBe('golden');
    expect(c.now).toEqual(STAGE_LIGHT[2]);
    // nothing to do while the share stays inside the stage
    expect(c.update(0.45, 1)).toBe(false);
    // the 50% step: the light starts where it was and reaches closing time after STAGE_EASE seconds
    expect(c.update(0.5, 0)).toBe(true);
    expect(c.now).toEqual(STAGE_LIGHT[2]);
    let frames = 0;
    let prev = c.now.neon;
    // true on every frame that changed the light, the one that finishes the ease included (M6-27)
    while (c.update(0.51, 0.25)) {
      frames++;
      expect(c.now.neon).toBeGreaterThanOrEqual(prev);
      prev = c.now.neon;
      expect(frames).toBeLessThan(100);
    }
    // the last step may be owed a rounding's worth of a quarter second
    expect(frames * 0.25).toBeGreaterThanOrEqual(STAGE_EASE - 1e-9);
    expect(frames * 0.25).toBeLessThanOrEqual(STAGE_EASE + 0.25 + 1e-9);
    // false came only after the stage's own light was handed over
    expect(c.now).toEqual(STAGE_LIGHT[3]);
  });

  it('hands over the stage\'s own light on the frame that finishes the ease, even a frame of six seconds or more', () => {
    const c = new DaylightClock();
    c.snap(0.3);
    c.update(0.5, 0);
    expect(c.update(0.5, STAGE_EASE + 1)).toBe(true);
    expect(c.now).toEqual(STAGE_LIGHT[3]);
    expect(c.update(0.5, 1)).toBe(false);
    // a step crossed with a frame that long from the start: the first frame is the last
    c.snap(0.1);
    expect(c.update(0.9, 10)).toBe(true);
    expect(c.now).toEqual(STAGE_LIGHT[c.stage]);
    expect(c.update(0.9, 10)).toBe(false);
  });

  it('eases on from what is drawn when a second step comes during an ease: no jump', () => {
    const c = new DaylightClock();
    c.snap(0);
    c.update(0.02, 0);
    c.update(0.02, STAGE_EASE / 2);
    const mid = structuredClone(c.now);
    expect(mid).not.toEqual(STAGE_LIGHT[0]);
    expect(mid).not.toEqual(STAGE_LIGHT[1]);
    // a big jump (a busy minute) crosses 10% before lunch has fully come in
    c.update(0.12, 0);
    expect(DAYLIGHT[c.stage].id).toBe('golden');
    expect(c.now).toEqual(mid);
    c.update(0.12, STAGE_EASE);
    expect(c.now).toEqual(STAGE_LIGHT[2]);
  });

  it('never dims below nine tenths of the morning on the way from one stage to the next', () => {
    const morning = light(STAGE_LIGHT[0]);
    for (let i = 1; i < DAYLIGHT.length; i++) {
      const c = new DaylightClock();
      c.snap(i === 1 ? 0 : DAYLIGHT[i - 2].until);
      c.update(DAYLIGHT[i - 1].until, 0);
      for (let k = 0; k < 24; k++) {
        c.update(DAYLIGHT[i - 1].until, STAGE_EASE / 24);
        expect(light(c.now) / morning, `${DAYLIGHT[i].id} ${k}`).toBeGreaterThanOrEqual(0.9);
      }
    }
  });
});
