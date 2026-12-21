// The README (DEL-002) kept true: its controls table is the Employee Handbook's Controls page as the defaults bind
// it (src/platform/input.ts DEFAULT_BINDINGS, read across by src/ui/handbookdata.ts controlLines, the rows of
// src/content/handbook.ts CONTROL_ROWS), with every row shown; and its map names every folder of src/, tools/ and
// tests/ and every document in docs/. A binding, a row or a folder changed without the README fails here.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { t } from '../../src/i18n/index.ts';
import { DEFAULT_BINDINGS } from '../../src/platform/input.ts';
import type { Sim } from '../../src/sim/state.ts';
import { controlLines } from '../../src/ui/handbookdata.ts';

const README = readFileSync('README.md', 'utf8');

/** The caps the game draws in English where it knows no keyboard layout (src/platform/input.ts, codeLabel). */
const CAPS: Record<string, string> = {
  'key:Space': t('key.space'),
  'key:ShiftLeft': 'Shift',
  'key:Tab': 'Tab',
  'key:Escape': 'Esc',
  'key:Backquote': '`',
  'key:ArrowUp': '↑',
  'key:ArrowDown': '↓',
  'key:ArrowLeft': '←',
  'key:ArrowRight': '→',
  'mouse:0': t('key.lmb'),
  'mouse:2': t('key.rmb'),
  'wheel:up': t('key.wheel', { dir: '↑' }),
  'wheel:down': t('key.wheel', { dir: '↓' }),
  'pad:b0': 'A',
  'pad:b1': 'B',
  'pad:b2': 'X',
  'pad:b3': 'Y',
  'pad:b4': 'LB',
  'pad:b5': 'RB',
  'pad:b6': 'LT',
  'pad:b7': 'RT',
  'pad:b8': 'View',
  'pad:b9': 'Menu',
  'pad:b10': 'LS',
  'pad:b11': 'RS',
  'pad:b12': 'D↑',
  'pad:b13': 'D↓',
};
const cap = (code: string): string => CAPS[code] ?? (/^key:(?:Key|Digit)./.test(code) ? code.replace(/^key:(?:Key|Digit)/, '') : code);
/** A line of the Controls page without the marks that set each key in its own cap. */
const plain = (s: string): string => ['\u0001', '\u0002', '\u0003'].reduce((out, mark) => out.split(mark).join(''), s);

describe('the README', () => {
  it('lists the controls as the defaults bind them, every row of the Handbook\'s Controls page (DEL-002)', () => {
    // a shift that owns the fork and the fan, so that their rows show too
    const sim = { d: { forkUnlocked: 1, fanUnlocked: 1 } } as unknown as Sim;
    const want = controlLines(sim, DEFAULT_BINDINGS, cap).map((r) => `| ${r.label} | ${plain(r.kbm)} | ${plain(r.pad)} |`);
    const head = `| ${t('hb.ctl.headWhat')} | ${t('hb.ctl.headKbm')} | ${t('hb.ctl.headPad')} |`;
    const at = README.indexOf(head);
    expect(at, 'the table').toBeGreaterThan(-1);
    const lines = README.slice(at).split('\n');
    const end = lines.findIndex((l) => !l.startsWith('|'));
    expect(lines.slice(2, end)).toEqual(want);
  });

  it('names every folder of src/, tools/ and tests/, and every document in docs/ (DEL-002)', () => {
    const missing: string[] = [];
    for (const root of ['src', 'tools', 'tests', 'docs']) {
      for (const f of readdirSync(root)) {
        const dir = statSync(`${root}/${f}`).isDirectory();
        if (!dir && root !== 'docs') continue;
        const name = dir ? `${f}/` : f;
        if (!README.includes(`\`${name}\``) && !README.includes(`\`${root}/${name}\``)) missing.push(`${root}/${name}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
