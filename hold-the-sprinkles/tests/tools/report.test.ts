// The sections of docs/BALANCE.md that no run measures (docs/SPEC.md, "Deliverables"): what is assumed about the
// player's speed, what was changed while tuning, and the bands that tests hold because no run can. The report is written
// by a run of sixteen minutes, so what goes into it is checked here, and that the report on file holds it.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HELD_BY_TESTS, READINGS, TUNING, assumptions, heldByTests, thenAndNow, tuning } from '../../tools/balance/assumptions.ts';
import { MODELS } from '../../tools/balance/models.ts';

const file = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf-8');
const read = (path: string): string => file(`docs/${path}`);

describe('the balance report says what it rests on', () => {
  it('what the model players assume: the brief\'s table, from the players the runs use', () => {
    const text = assumptions().join('\n');
    expect(text).toContain('| Idle | 5%: 3 s of every minute, in one go | never | 15%: 9 s of every minute, in one go |');
    expect(text).toContain('| Width lost to overlap between lanes and strokes | 15% | 5% | 25% |');
    expect(text).toContain('| A visit to the catalog | 5 s and 3 s a purchase | 2 s and 1 s a purchase | 10 s and 5 s a purchase |');
    for (const m of [MODELS.steady, MODELS.expert, MODELS.casual]) expect(text).toContain(m.label);
    // a find whose place is known: as far as each player's own habit goes (knownFind in bot.ts)
    expect(text).toContain('| Finds | as they turn up, and with the fork, within 60 m | as they turn up, and with the fork, within 60 m | as they turn up, within 30 m |');
    expect(text).not.toMatch(/undefined|NaN|\[object/);
  });

  it('what was changed while tuning: every row names decisions that are on file', () => {
    const decisions = read('DECISIONS.md');
    const named = [...TUNING.map(([d]) => d), ...READINGS.map(([d]) => d)].flatMap((d) => d.split(', '));
    expect(named.length).toBeGreaterThan(30);
    for (const d of named) expect(decisions, d).toContain(`- **${d}. `);
    expect(tuning().join('\n')).not.toMatch(/undefined|NaN|\[object/);
  });

  it("the brief's starting values that tuning moved, as the brief has them and as the tables do", () => {
    // the first column is by hand: each figure of it is in the brief
    const brief = read('SPEC.md');
    for (const words of [
      '| 6 | Pearl District | 5% | Sugar pearls | $0.30 |',
      '| 7 | The Crunch | 10% | Crushed nuts | $0.60 |',
      '| 8 | Coconut Flats | 20% | Toasted coconut curls | $1.25 |',
      '| 9 | Rock Candy Ridge | 30% | Rock-candy crystals | $2.50 |',
      '| 10 | The Gilded End | 30% | Gold-leaf flakes | $5.00 |',
      'the whole donut is worth about $81 million before multipliers',
      '| Crumb Vac | Hold to pull sprinkles through the air in a cone | 70 to 80 min | 500 to 1,500 |',
      'A deck about 2.5 m wide at 4.5 m/s to start',
      'Ride-on: unlock, deck width (6), top speed (5). Fan: unlock, gust length (4), gust width (4), cooldown (5)',
      'Busbots: unlock, fleet (7), sweep width (5), speed (5), route planner (1). Suction posts: unlock, posts (7), radius (5), pull (5)',
      'Raises: value per sprinkle (8)',
      'about 240 purchases in five branches',
      "a tip worth 30 to 60 seconds of the player's income",
    ]) {
      expect(brief, words).toContain(words);
    }
    const now = thenAndNow().join('\n');
    expect(now).not.toMatch(/undefined|NaN|\[object/);
    // the second is read from the tables; the two it adds up, worked out here another way
    expect(now).toContain('| $0.28, $0.56, $1.04, $1.85, $4.00 |');
    expect(now).toContain('| about $81 million | $64.0 million |');
    expect(now).toContain('| about 240 | 231 |');
  });

  it('the bands no run measures: each is held by a test that is there, under that name', () => {
    expect(HELD_BY_TESTS.length).toBe(4);
    for (const [band, tests] of HELD_BY_TESTS) {
      expect(tests.length, band).toBeGreaterThan(0);
      for (const [path, title] of tests) expect(file(path).replaceAll("\\'", "'"), `${path}: ${title}`).toContain(title);
    }
    expect(heldByTests().join('\n')).not.toMatch(/undefined|NaN|\[object/);
  });

  it('the report on file has these sections, as they are now (red after a change to them until the matrix has run: node tools/balance/run.ts)', () => {
    const report = read('BALANCE.md');
    expect(report).toContain(assumptions().join('\n'));
    expect(report).toContain(heldByTests().join('\n'));
    expect(report).toContain(tuning().join('\n'));
  });
});
