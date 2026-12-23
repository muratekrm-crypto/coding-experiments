// Nothing in the content tables is defined and never used (docs/SPEC.md, "Known failures", "A mechanic left out ...
// Data defined and never used"; VER-056, VER-057, job M7-13). Every value the tables export is named by the code
// outside its own file, and every field of their rows is read by the code; the few that only the tests or the reports
// read say which does. (tests/content/flags.test.ts and moves.test.ts look at the stats the rows set.)

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
/** A file's code, its comments taken out. */
const code = (path: string): string => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

/** The tables (the strings have a test of their own: strings.test.ts). */
const TABLES = readdirSync(join('src', 'content')).filter((f) => f.endsWith('.ts'));
const CODE = new Map([...files('src'), ...files('tools')].map((p) => [p, code(p)]));

/** What only a test reads, and which: a number of the brief it holds the tables to, or a table it is driven by. */
const HELD_BY: Record<string, string> = {
  // values
  COLD_OPEN_CALM: 'tests/rules/coldopen.test.ts',
  INLET_CAP: 'tests/content/systems.test.ts',
  SIGHTS: 'tests/e2e/feedback.spec.ts',
  shakingRows: 'tests/content/feedback.test.ts',
  CONTROLS_UNLISTED: 'tests/content/handbook.test.ts',
  NAMED_RUNGS: 'tests/content/systems.test.ts',
  STAT_LOWER_BETTER: 'tests/content/catalog.test.ts',
  PARTY_STARS: 'tests/content/systems.test.ts',
  // fields of the rows
  packages: 'tests/content/tables.test.ts',
  countItem: 'tests/content/flags.test.ts',
  countStat: 'tests/content/flags.test.ts',
  arrives: 'tests/content/systems.test.ts',
  sight: 'tests/content/feedback.test.ts',
  limit: 'tests/content/feedback.test.ts',
  what: 'tests/e2e/feedback.spec.ts',
  fromRuns: 'tests/content/systems.test.ts',
};

/** Tables looked up by key: their keys are names of something else (an event, a sight, a chord, a stat), read through the expression given. */
const KEYED: Record<string, string> = {
  FEEDBACK: 'FEEDBACK[ev.t]',
  SIGHTS: 'keyof typeof SIGHTS',
  chords: 'this.row.chords[name]',
  openers: 'r.openers[c]',
  moves: 'r.moves[last]',
  TICKETS_REPLACED: 'TICKETS_REPLACED[id]',
  STAT_DEFAULTS: 'STAT_DEFAULTS[k]',
  STAT_UNITS: 'STAT_UNITS[k]',
  sets: 'sets[k]',
};

describe('the content tables hold nothing that is never used', () => {
  it('every value they export is used outside its own file', async () => {
    const unused: string[] = [];
    let seen = 0;
    for (const f of TABLES) {
      const self = join('src', 'content', f);
      const others = [...CODE].filter(([p]) => p !== self).map(([, s]) => s).join('\n');
      for (const name of Object.keys((await import(`../../src/content/${f.slice(0, -3)}.ts`)) as object)) {
        seen++;
        const read = new RegExp(`\\b${name}\\b`);
        if (read.test(others)) continue;
        // used by its own file's other values only: the table is built from it
        const own = CODE.get(self)!.match(new RegExp(`\\b${name}\\b`, 'g'))!.length;
        if (own > 1 && !(name in HELD_BY)) continue;
        if (!(name in HELD_BY) || !read.test(code(HELD_BY[name]))) unused.push(`${f}: ${name}`);
      }
    }
    expect(seen).toBeGreaterThan(100);
    expect(unused).toEqual([]);
  });

  it('every field of their rows is read', async () => {
    const all = [...CODE.values()].join('\n');
    for (const [name, how] of Object.entries(KEYED)) expect(all, `${name} is looked up by key`).toContain(how);
    const unread: string[] = [];
    let seen = 0;
    for (const f of TABLES) {
      const keys = new Map<string, string>();
      const walk = (x: unknown, name: string, path: string): void => {
        if (Array.isArray(x)) for (const y of x) walk(y, name, `${path}[]`);
        else if (x !== null && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype) {
          for (const [k, y] of Object.entries(x)) {
            if (!(name in KEYED) && /^[A-Za-z_]\w*$/.test(k) && !keys.has(k)) keys.set(k, path);
            // (a chord's moves are keyed by chord again)
            walk(y, name === 'moves' ? name : k, `${path}.${k}`);
          }
        }
      };
      for (const [name, v] of Object.entries((await import(`../../src/content/${f.slice(0, -3)}.ts`)) as object)) walk(v, name, name);
      for (const [k, path] of keys) {
        seen++;
        // read as `.field`, by its name in brackets or asked for with `in`, or taken out of a row
        const read = new RegExp(`\\.${k}\\b(?!\\s*=[^=])|\\[['"]${k}['"]\\]|['"]${k}['"] in\\b|[{,]\\s*${k}\\s*[,}:][^;=]*\\}\\s*(?:=|of)\\s`);
        if (read.test(all)) continue;
        if (!(k in HELD_BY) || !new RegExp(`\\b${k}\\b`).test(code(HELD_BY[k]))) unread.push(`${f}: ${path}.${k}`);
      }
    }
    expect(seen).toBeGreaterThan(200);
    expect(unread).toEqual([]);
  });
});
