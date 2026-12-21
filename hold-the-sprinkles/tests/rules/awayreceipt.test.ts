// The "while you were away" receipt (ui/away.ts) and the page's measure of an
// absence (platform/away.ts): what the receipt prints must be what happened, a
// second absence while the receipt is up is added to it rather than printed
// over it, and an absence the page held to a day does not read as a day exactly.

import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '../../src/i18n/index.ts';
import { MAX_ABSENCE_TICKS, MIN_ABSENCE_TICKS, absenceTicks } from '../../src/platform/away.ts';
import { RECEIPT_MIN_TICKS, goneText, heldToADay, mergeAway, wantsReceipt, type AwayEvent } from '../../src/ui/away.ts';

const MIN = 3600;
const DAY_MS = 24 * 3600 * 1000;
const YEAR_MS = 365 * DAY_MS;

function absence(over: Partial<AwayEvent>): AwayEvent {
  return { t: 'away', asked: 10 * MIN, ticks: 10 * MIN, end: 'back', removed: [0, 0, 0, 0], mc: [0, 0, 0, 0], repaid: 0, tiles: 0, zones: [], credit: [], ...over };
}

afterEach(() => setLocale('en'));

describe('time away on the page', () => {
  it('measures an absence on the wall clock: nothing for a flicker or a clock that went back, at most a day', () => {
    expect(absenceTicks(0, 90_000)).toBe(90 * 60);
    expect(absenceTicks(0, 500)).toBe(0);
    expect(absenceTicks(0, (MIN_ABSENCE_TICKS / 60) * 1000)).toBe(MIN_ABSENCE_TICKS);
    expect(absenceTicks(5000, 1000)).toBe(0);
    expect(absenceTicks(0, Number.NaN)).toBe(0);
    expect(absenceTicks(0, 3 * DAY_MS)).toBe(MAX_ABSENCE_TICKS);
    // a clock set a year either way between the two readings: no time, or a day at most
    const at = Date.UTC(2026, 11, 10, 9);
    expect(absenceTicks(at, at + YEAR_MS)).toBe(MAX_ABSENCE_TICKS);
    expect(absenceTicks(at, at - YEAR_MS)).toBe(0);
    expect(absenceTicks(at, at - YEAR_MS + 20 * 60_000)).toBe(0);
    expect(absenceTicks(at - YEAR_MS, at + 20 * 60_000)).toBe(MAX_ABSENCE_TICKS);
    expect(absenceTicks(at, Number.POSITIVE_INFINITY)).toBe(0);
    expect(absenceTicks(Number.NEGATIVE_INFINITY, at)).toBe(0);
  });

  it('prints a receipt only when the absence was long enough and the crew did something', () => {
    expect(wantsReceipt(absence({}))).toBe(true);
    expect(wantsReceipt(absence({ asked: RECEIPT_MIN_TICKS - 1, ticks: RECEIPT_MIN_TICKS - 1 }))).toBe(false);
    expect(wantsReceipt(absence({ ticks: 0, end: 'idle' }))).toBe(false);
  });
});

describe('the away receipt', () => {
  it('adds a second absence to the one on the receipt: times and counts add up, the zone lists join', () => {
    const a = absence({ asked: 40 * MIN, ticks: 30 * MIN, end: 'cap', removed: [100, 20, 3, 9], mc: [1000, 200, 30, 90], repaid: 50, tiles: 2, zones: [3], credit: [] });
    const b = absence({ asked: 5 * MIN, ticks: 4 * MIN, end: 'idle', removed: [7, 0, 1, 2], mc: [70, 0, 10, 20], repaid: 5, tiles: 1, zones: [4], credit: [5] });
    expect(mergeAway(a, b)).toEqual({
      t: 'away',
      asked: 45 * MIN,
      ticks: 34 * MIN,
      end: 'cap',
      removed: [107, 20, 4, 11],
      mc: [1070, 200, 40, 110],
      repaid: 55,
      tiles: 3,
      zones: [3, 4],
      credit: [5],
    });
    // neither absence is changed by being added up
    expect(a.removed).toEqual([100, 20, 3, 9]);
    expect(b.zones).toEqual([4]);
  });

  it('says why the clock credited less: the cap if either absence hit it, else the crew running out of work', () => {
    expect(mergeAway(absence({ end: 'back' }), absence({ end: 'back' })).end).toBe('back');
    expect(mergeAway(absence({ end: 'back' }), absence({ end: 'idle' })).end).toBe('idle');
    expect(mergeAway(absence({ end: 'idle' }), absence({ end: 'back' })).end).toBe('idle');
    expect(mergeAway(absence({ end: 'idle' }), absence({ end: 'cap' })).end).toBe('cap');
    expect(mergeAway(absence({ end: 'cap' }), absence({ end: 'back' })).end).toBe('cap');
  });

  it('prints an absence held to a day as at least a day, in English and in Turkish', () => {
    const held = absence({ asked: absenceTicks(0, 3 * DAY_MS), ticks: 30 * MIN, end: 'cap' });
    expect(heldToADay(held)).toBe(true);
    expect(heldToADay(absence({ asked: MAX_ABSENCE_TICKS - 1 }))).toBe(false);
    expect(goneText(held.asked, true)).toBe('at least 24 h 0 min');
    expect(goneText(2 * 3600 * 60 + 5 * MIN, false)).toBe('2 h 5 min');
    setLocale('tr');
    expect(goneText(held.asked, true)).toBe('en az 24 sa 0 dk');
    expect(goneText(2 * 3600 * 60 + 5 * MIN, false)).toBe('2 sa 5 dk');
  });
});
