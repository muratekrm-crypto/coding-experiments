// The heads-up display's pop-ups merge at their caps (src/ui/hudmerge.ts; docs/SPEC.md, "Feedback": "when a limit
// is reached events are merged rather than dropped"; job M6-21): the money pop says the sum of what was paid while
// it was up, and the stat flash keeps a line for each item bought while it is up, the newest first, folding the
// oldest into "and N more" past its three lines, in both languages.

import { afterEach, describe, expect, it } from 'vitest';
import { FEEDBACK_CAPS } from '../../src/content/feedback.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { mergePop, stackStat, statText, type StatLine } from '../../src/ui/hudmerge.ts';

afterEach(() => setLocale('en'));

describe('the money pop', () => {
  it('adds what is paid while it is up, and keeps its note only while every part had it', () => {
    let p = mergePop(null, 1_500, 'hud.popTip');
    expect(p).toEqual({ mc: 1_500, note: 'hud.popTip' });
    p = mergePop(p, 2_000, 'hud.popTip');
    expect(p).toEqual({ mc: 3_500, note: 'hud.popTip' });
    p = mergePop(p, 10_000, 'hud.popDrip');
    expect(p).toEqual({ mc: 13_500, note: null });
    // gone, the next one starts on its own
    expect(mergePop(null, 700, null)).toEqual({ mc: 700, note: null });
  });
});

describe('the stat flash', () => {
  const line = (item: string, v: string): [string, () => string] => [item, () => `${item}: ${v}`];
  it('updates the same item in place, puts another first, and folds the oldest into one line past its cap', () => {
    expect(FEEDBACK_CAPS.statLines).toBe(3);
    let l: StatLine[] = [];
    l = stackStat(l, ...line('brush', '30 cm'));
    expect(statText(l)).toEqual(['brush: 30 cm']);
    l = stackStat(l, ...line('brush', '34 cm'));
    expect(statText(l)).toEqual(['brush: 34 cm']);
    l = stackStat(l, ...line('apron', '30'));
    l = stackStat(l, ...line('speed', '1.2/s'));
    expect(statText(l)).toEqual(['speed: 1.2/s', 'apron: 30', 'brush: 34 cm']);
    l = stackStat(l, ...line('tub', '60'));
    l = stackStat(l, ...line('scraper', '40 cm'));
    // five items: the two newest, and the three before them in one line; nothing is dropped from the count
    expect(statText(l)).toEqual(['scraper: 40 cm', 'tub: 60', 'and 3 more']);
    expect(l.length).toBe(5);
    // the brush again: first once more, its line the newest value
    l = stackStat(l, ...line('brush', '38 cm'));
    expect(statText(l)).toEqual(['brush: 38 cm', 'scraper: 40 cm', 'and 3 more']);
    setLocale('tr');
    expect(statText(l)[2]).toBe('ve 3 tane daha');
  });
});
