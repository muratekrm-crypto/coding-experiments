import { describe, it, expect } from 'vitest';
import { createCalloutTracker, pickAuralWarning, CALLOUT_WORDS, RA_CALLOUTS } from './callouts.js';

describe('radio altitude callouts', () => {
  it('fires each threshold once while descending', () => {
    const c = createCalloutTracker();
    const heard = [];
    for (let ft = 1200; ft >= 0; ft -= 7) {
      const r = c.update(ft);
      if (r !== null) heard.push(r);
    }
    expect(heard).toEqual([1000, 500, 100, 50, 40, 30, 20, 10]);
  });
  it('does not fire while climbing, re-arms after a go-around', () => {
    const c = createCalloutTracker();
    c.update(600);
    expect(c.update(480)).toBe(500);
    expect(c.update(520)).toBeNull(); // bobbing above without much margin
    expect(c.update(490)).toBeNull(); // not re-armed yet
    c.update(800); // climbed well above -> re-arm
    expect(c.update(470)).toBe(500);
  });
  it('reports the lowest threshold when several are crossed in one step', () => {
    const c = createCalloutTracker();
    c.update(60);
    expect(c.update(25)).toBe(30);
  });
  it('tracks but stays silent when inactive', () => {
    const c = createCalloutTracker();
    c.update(1100, false);
    expect(c.update(900, false)).toBeNull();
    expect(c.update(700)).toBeNull(); // 1000 was consumed silently
  });
  it('has words for every callout', () => {
    for (const th of RA_CALLOUTS) expect(CALLOUT_WORDS[th]).toBeTruthy();
  });
});

describe('aural warnings', () => {
  it('picks the highest priority phrase', () => {
    expect(pickAuralWarning([{ id: 'SINK RATE' }, { id: 'PULL UP' }]).text).toBe('pull up');
    expect(pickAuralWarning([{ id: 'STALL' }])).toBeNull();
    expect(pickAuralWarning([])).toBeNull();
  });
});
