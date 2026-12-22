// VER-022: "A row for a system that is not built yet may be marked planned and skipped; the run at the last
// milestone fails if any row is still planned" (SPEC, verification layers, content). The project is at its
// last milestone, so this test is always on: it runs in `npm run check` and in `npm run verify`.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../src/content/catalog.ts';
import { CREW } from '../../src/content/crew.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { MOMENTS } from '../../src/content/moments.ts';
import { PERKS } from '../../src/content/perks.ts';

/** Every content table whose rows can carry `planned`, by source file name. */
type Row = { id?: string; kind?: string; n?: number; planned?: boolean };
const TABLES: Record<string, readonly Row[]> = {
  'catalog.ts': CATALOG,
  'crew.ts': CREW,
  'milestones.ts': MILESTONES,
  'moments.ts': MOMENTS,
  'perks.ts': PERKS,
};

describe('no row is still planned (VER-022)', () => {
  it('lists every content file whose row type declares a planned flag', () => {
    const dir = new URL('../../src/content/', import.meta.url);
    const withFlag = readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && /\bplanned\??\s*:\s*boolean/.test(readFileSync(new URL(f, dir), 'utf8')))
      .sort();
    expect(withFlag, 'a content table gained (or lost) the planned flag: add it to TABLES above').toEqual(Object.keys(TABLES).sort());
  });

  for (const [file, rows] of Object.entries(TABLES)) {
    it(`${file}: no row is marked planned`, () => {
      expect(rows.length).toBeGreaterThan(0);
      // a milestone has no id: name it by kind and number
      const left = rows.filter((r) => r.planned).map((r) => r.id ?? `${r.kind} ${r.n}`);
      expect(left, `${file} still has planned rows: ${left.join(', ')}`).toEqual([]);
    });
  }
});
