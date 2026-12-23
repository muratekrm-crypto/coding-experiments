// The two sections of docs/BALANCE.md that no run measures (docs/SPEC.md, "Deliverables"): what is assumed about the
// player's speed, and what was changed while tuning. The report is written by a run of sixteen minutes, so what goes
// into it is checked here, and that the report on file holds it.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { READINGS, TUNING, assumptions, tuning } from '../../tools/balance/assumptions.ts';
import { MODELS } from '../../tools/balance/models.ts';

const read = (path: string): string => readFileSync(new URL(`../../docs/${path}`, import.meta.url), 'utf-8');

describe('the balance report says what it rests on', () => {
  it('what the model players assume: the brief\'s table, from the players the runs use', () => {
    const text = assumptions().join('\n');
    expect(text).toContain('| Idle | 5%: 3 s of every minute, in one go | never | 15%: 9 s of every minute, in one go |');
    expect(text).toContain('| Width lost to overlap between lanes and strokes | 15% | 5% | 25% |');
    expect(text).toContain('| A visit to the catalog | 5 s and 3 s a purchase | 2 s and 1 s a purchase | 10 s and 5 s a purchase |');
    for (const m of [MODELS.steady, MODELS.expert, MODELS.casual]) expect(text).toContain(m.label);
    expect(text).not.toMatch(/undefined|NaN|\[object/);
  });

  it('what was changed while tuning: every row names decisions that are on file', () => {
    const decisions = read('DECISIONS.md');
    const named = [...TUNING.map(([d]) => d), ...READINGS.map(([d]) => d)].flatMap((d) => d.split(', '));
    expect(named.length).toBeGreaterThan(30);
    for (const d of named) expect(decisions, d).toContain(`- **${d}. `);
    expect(tuning().join('\n')).not.toMatch(/undefined|NaN|\[object/);
  });

  it('the report on file has both sections, as they are now', () => {
    const report = read('BALANCE.md');
    expect(report).toContain(assumptions().join('\n'));
    expect(report).toContain(tuning().join('\n'));
  });
});
