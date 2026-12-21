// The screenshot matrix takes every screen (docs/SPEC.md, verification layer 7: "of every screen and of the fixture
// moments"; job M6-15). tests/e2e/matrixcells.ts lists what tests/e2e/matrix.spec.ts takes; this test holds that list
// against the code: every interface class of src/ui (or a reason it draws nothing of its own), every screen the hooks
// open, every card over play, every settings tab and every fixture the hooks load must be taken by a cell; nothing a
// cell names may be missing from the code; and the browser spec must stage every cell. A screen or card added later
// and not put in the matrix fails here.

import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIXTURES } from '../../tools/balance/fixtures.ts';
import { CELLS, FIXTURE_CELLS, MATRIX_LANGS, NOT_DRAWN } from '../e2e/matrixcells.ts';
import { MATRIX, SCREENS } from '../e2e/layoutkit.ts';

const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

/** The members of a string-literal union type `name` declared in `src`. */
function union(src: string, name: string): string[] {
  const m = new RegExp(`export type ${name} =([^;]+);`).exec(src);
  if (!m) throw new Error(`no type ${name}`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

/** Every exported class of src/ui. */
function uiClasses(): string[] {
  const dir = new URL('../../src/ui/', import.meta.url);
  const out: string[] = [];
  for (const f of readdirSync(dir)) if (f.endsWith('.ts')) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/^export class (\w+)/gm)) out.push(m[1]);
  return out.sort();
}

/** Everything the code has that the matrix must take, as the cells name it. */
function inCode(): string[] {
  return [
    ...uiClasses()
      .filter((c) => !(c in NOT_DRAWN))
      .map((c) => `class:${c}`),
    ...union(read('src/testhooks/index.ts'), 'ScreenName').map((s) => `screen:${s}`),
    ...union(read('src/ui/hud.ts'), 'OverlayMode')
      .filter((o) => o !== 'none')
      .map((o) => `overlay:${o}`),
    ...union(read('src/ui/settings.ts'), 'SettingsTab').map((t) => `tab:${t}`),
    ...Object.keys(FIXTURES).map((f) => `fixture:${f}`),
  ].sort();
}

describe('the screenshot matrix takes every screen and every fixture moment (VER-037)', () => {
  const covered = new Set(CELLS.flatMap((c) => c.covers));

  it('the six window sizes and the three languages of the brief', () => {
    expect(MATRIX.map(([w, h]) => `${w}x${h}`)).toEqual(['1280x720', '1280x800', '1366x768', '1920x1080', '2560x1440', '3440x1440']);
    expect([...MATRIX_LANGS]).toEqual(['en', 'tr', 'pseudo']);
  });

  it('every interface class, screen, card over play, settings tab and fixture in the code is taken by a cell', () => {
    const missing = inCode().filter((x) => !covered.has(x));
    expect(missing, 'in the code, not in tests/e2e/matrixcells.ts').toEqual([]);
    // the list found something: the screens, the cards and the fixtures are all there to be found
    expect(inCode().length).toBeGreaterThan(40);
  });

  it('nothing a cell names is missing from the code, and a class said to draw nothing exists', () => {
    const code = new Set(inCode());
    expect([...covered].filter((x) => !code.has(x)), 'named by a cell, not in the code').toEqual([]);
    const classes = new Set(uiClasses());
    expect(Object.keys(NOT_DRAWN).filter((c) => !classes.has(c))).toEqual([]);
    for (const [c, why] of Object.entries(NOT_DRAWN)) expect(why.length, c).toBeGreaterThan(20);
  });

  it('the fixture moments are every fixture the hooks load', () => {
    expect([...FIXTURE_CELLS].sort()).toEqual(Object.keys(FIXTURES).sort());
  });

  it('every cell has its own name and is staged by the browser spec', () => {
    const names = CELLS.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
    const spec = read('tests/e2e/matrix.spec.ts');
    const atThePass = new Set(SCREENS.map(([n]) => n));
    for (const c of CELLS) {
      // the screens at the Pass are taken by name from SCREENS; the fixtures as `fx-<name>`; every other cell by its name
      const staged = (c.group === 'play' && atThePass.has(c.name)) || (c.group === 'fixture' && spec.includes('`fx-${f}`')) || spec.includes(`'${c.name}'`);
      expect(staged, `${c.name} is not staged in tests/e2e/matrix.spec.ts`).toBe(true);
    }
    for (const [n] of SCREENS) expect(names, `the screen ${n} at the Pass`).toContain(n);
  });
});
