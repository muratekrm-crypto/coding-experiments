// The policies' perk tastes (tools/balance/policies.ts): the players that take
// perks in their own order name only real perks, each once, and every perk that
// is built, so a perk added later is not silently left untaken by the balance
// runs (PACE-053 reads which perks the matrix takes).

import { describe, expect, it } from 'vitest';
import { PERKS } from '../../src/content/perks.ts';
import { PERK_TASTE } from '../../tools/balance/policies.ts';

describe('perk tastes', () => {
  it('name only perks, each once', () => {
    const ids = new Set(PERKS.map((p) => p.id));
    for (const [who, list] of Object.entries(PERK_TASTE)) {
      for (const id of list) expect(ids.has(id), `${who}: ${id}`).toBe(true);
      expect(new Set(list).size, who).toBe(list.length);
    }
  });

  it('list every built perk, and no planned one, for each player that keeps a list', () => {
    const built = PERKS.filter((p) => !p.planned).map((p) => p.id).sort();
    expect(built.length).toBeGreaterThan(15);
    for (const [who, list] of Object.entries(PERK_TASTE)) expect([...list].sort(), who).toEqual(built);
  });
});
