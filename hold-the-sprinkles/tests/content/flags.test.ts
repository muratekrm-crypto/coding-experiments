// Every flag that is set is read somewhere, and every unlock has a trigger
// (docs/SPEC.md, "Verification", layer 3, content). The tables set stats by
// key (catalog rows, perks, finds); the rules and the interface read them from
// the derived-stats record. A stat a built row sets that no code reads would be
// a purchase that does nothing; an unlock nothing can set would be a tool or a
// system the player can never reach.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATALOG, catalogIndex, levelCount } from '../../src/content/catalog.ts';
import { CREW } from '../../src/content/crew.ts';
import { FINDS } from '../../src/content/finds.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { MOMENTS } from '../../src/content/moments.ts';
import { PERKS } from '../../src/content/perks.ts';
import { STAT_KEYS, type StatKey } from '../../src/content/stats.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { TOOLS } from '../../src/content/tools.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sourceFiles(p) : p.endsWith('.ts') ? [p] : [];
  });
}

/** The code that reads the tables (everything outside them), comments taken out. */
function code(): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of sourceFiles('src')) {
    if (f.startsWith(join('src', 'content'))) continue;
    out.set(f, readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1'));
  }
  return out;
}

/**
 * Stats the rules read through a table rather than by name: the tool table's
 * unlock flags (selecting a tool asks for its flag) and the moments' rates.
 * Each entry names the file and the expression that reads them.
 */
const READ_BY_TABLE: readonly { keys: readonly StatKey[]; file: string; reads: string }[] = [
  { keys: TOOLS.flatMap((t) => (t.unlock === null ? [] : [t.unlock])), file: join('src', 'sim', 'tools.ts'), reads: 'sim.d[unlock]' },
  { keys: MOMENTS.flatMap((m) => (m.rate === undefined ? [] : [m.rate])), file: join('src', 'sim', 'moments.ts'), reads: 'sim.d[m.rate]' },
];

const built = CATALOG.filter((item) => !item.planned);
const isBuilt = (id: string): boolean => built.some((item) => item.id === id);

/** Every stat a built table row sets: catalog rows, perks while held, and the finds' permanent bonuses. */
function statsSet(): Map<StatKey, string[]> {
  const out = new Map<StatKey, string[]>();
  const add = (k: StatKey, by: string): void => {
    if (!out.has(k)) out.set(k, []);
    out.get(k)!.push(by);
  };
  for (const item of built) if (item.stat !== undefined) add(item.stat, item.id);
  for (const perk of PERKS) if (!perk.planned) for (const k of Object.keys(perk.sets ?? {}) as StatKey[]) add(k, `perk ${perk.id}`);
  for (const f of FINDS) add(f.bonus.stat, `find ${f.id}`);
  return out;
}

describe('flags and unlocks', () => {
  it('reads every stat a built row, a perk or a find sets', () => {
    const files = code();
    const all = [...files.values()].join('\n');
    for (const r of READ_BY_TABLE) expect(files.get(r.file), r.reads).toContain(r.reads);
    const byTable = new Set(READ_BY_TABLE.flatMap((r) => r.keys));
    const set = statsSet();
    expect(set.size).toBeGreaterThan(40);
    const unread: string[] = [];
    for (const [k, by] of set) {
      expect(STAT_KEYS).toContain(k);
      // a read: `.stat` that is not being assigned to
      const read = new RegExp(`\\.${k}\\b(?!\\s*(?:=(?!=)|[-+*/%]=|\\+\\+|--))`);
      if (!byTable.has(k) && !read.test(all)) unread.push(`${k} (set by ${by.join(', ')})`);
    }
    expect(unread).toEqual([]);
  });

  it('gives every unlock a trigger: tools, crew, perks and every built row can be reached', () => {
    // each tool's flag is set by a catalog row that unlocks it
    for (const t of TOOLS) {
      if (t.unlock === null) continue;
      const rows = CATALOG.filter((item) => item.stat === t.unlock);
      expect(rows.length, t.id).toBe(1);
      expect(rows[0].kind, t.id).toBe('unlock');
      expect(rows[0].values?.[0], t.id).toBeGreaterThanOrEqual(1);
    }
    // each crew type comes with a catalog row, built unless the crew type is planned
    for (const c of CREW) {
      expect(catalogIndex(c.unlock), c.id).toBeGreaterThanOrEqual(0);
      if (!c.planned) expect(isBuilt(c.unlock), c.id).toBe(true);
      if (c.countItem !== undefined) expect(CATALOG[catalogIndex(c.countItem)].stat, c.id).toBe(c.countStat);
    }
    // a built row asks only for built rows, at levels they have: nothing waits on something that cannot be bought
    for (const item of built) {
      for (const [id, lv] of item.requires ?? []) {
        expect(isBuilt(id), `${item.id} needs ${id}`).toBe(true);
        expect(lv, `${item.id} needs ${id} ${lv}`).toBeLessThanOrEqual(levelCount(CATALOG[catalogIndex(id)]));
      }
      // (what a later level needs says so for a level there is, and not for the first)
      for (const [from, [id, lv]] of item.needsFrom ?? []) {
        expect(from > 1 && from <= levelCount(item), `${item.id} from level ${from}`).toBe(true);
        expect(isBuilt(id), `${item.id} ${from} needs ${id}`).toBe(true);
        expect(lv, `${item.id} ${from} needs ${id} ${lv}`).toBeLessThanOrEqual(levelCount(CATALOG[catalogIndex(id)]));
      }
    }
    // a built perk waits only for a built row
    for (const perk of PERKS) {
      if (perk.planned || perk.needs === undefined) continue;
      const [id, lv] = perk.needs;
      expect(isBuilt(id), `${perk.id} needs ${id}`).toBe(true);
      expect(lv, `${perk.id} needs ${id} ${lv}`).toBeLessThanOrEqual(levelCount(CATALOG[catalogIndex(id)]));
    }
    // what progress deals (tickets, milestones, the moments) starts before the donut runs out
    for (const t of TICKETS) expect(t.at, t.id).toBeLessThan(TOTAL_SPRINKLES);
    for (const m of MILESTONES) {
      // ladder: removed; share: of the donut removed; countdown: left
      expect(m.n, `${m.kind} ${m.n}`).toBeGreaterThan(0);
      expect(m.n, `${m.kind} ${m.n}`).toBeLessThan(m.kind === 'share' ? 1 : TOTAL_SPRINKLES);
    }
    for (const m of MOMENTS) if (!m.planned) expect(m.from, m.id).toBeLessThan(TOTAL_SPRINKLES);
  });
});
