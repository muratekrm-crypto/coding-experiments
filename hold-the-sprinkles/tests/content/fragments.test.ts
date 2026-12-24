// No player-facing text is built by joining fragments (the brief, "Writing and
// localisation": "Every string goes through a key-based table; no text is built
// by joining fragments"). This reads the code that puts text on screen and the
// two tables, and fails on the patterns found and removed in M6-12: two keys or a
// key and a value glued together in code, a list joined with words or
// punctuation of the code's own, a suffix written straight after a placeholder,
// and a mouse button named outside the table. Layout that sets whole strings
// side by side (a label and its value in their own elements, a ticket's lines)
// is not joining.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';

/** Where player-facing text is put together: the screens, the app, the world's signs, input labels. */
const DIRS = ['src/ui', 'src/app', 'src/render', 'src/platform', 'src/audio'];
const FILES = ['src/main.ts'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sourceFiles(p) : p.endsWith('.ts') ? [p] : [];
  });
}

/** The files that can put table text anywhere: those that look strings up (shaders and the like cannot). */
const sources = (): { file: string; lines: string[] }[] =>
  [...DIRS.flatMap(sourceFiles), ...FILES]
    .map((file) => ({ file, text: readFileSync(file, 'utf8') }))
    .filter(({ text }) => /from '(\.\.\/|\.\/)+i18n\/index\.ts'/.test(text))
    .map(({ file, text }) => ({ file, lines: text.split('\n') }));

const code = (raw: string): string => raw.replace(/^\s*(\/\/|\*|\/\*).*$/, '');

/** Lines of code (comments dropped) that match a pattern, as "file:line: text"; allow() sees the line and the two before it. */
function offending(re: RegExp, allow: (near: string) => boolean = () => false): string[] {
  const out: string[] = [];
  for (const { file, lines } of sources()) {
    lines.forEach((raw, i) => {
      const line = code(raw);
      const near = lines.slice(Math.max(0, i - 2), i + 1).map(code).join('\n');
      if (re.test(line) && !allow(near)) out.push(`${file}:${i + 1}: ${raw.trim()}`);
    });
  }
  return out;
}

describe('no text built from fragments', () => {
  it('never puts a looked-up string inside a template literal with other text', () => {
    // `${t('receipt.graphEnd')} ${fmtClock(secs)}`, `${name}: ${t('cat.maxed')}`
    expect(offending(/`[^`]*\$\{\s*(t|tIn)\(/)).toEqual([]);
  });

  it('never glues a looked-up string to anything with +', () => {
    // t('hud.remaining') + ' · ', t('ticket.order.table') + t('ticket.order.stamp')
    expect(offending(/(^|[^\w.])(t|tIn)\((['"`])[^'"`]*\3(,\s*\{[^}]*\})?\)\s*\+|\+\s*(t|tIn)\(/)).toEqual([]);
  });

  it('joins lists only with the separators of keys and caches, not with words or punctuation of its own', () => {
    // names.join(', ') before a table's "and"; info.join(' · ') between facts
    const allowed = (near: string): boolean =>
      // key caps set side by side, and the alternatives of one binding (the handbook's controls page); a binding's
      // cap is a key's or the gamepad's, by its code (codeMark, job M6-24)
      near.includes('keyMark(') ||
      near.includes('codeMark(') ||
      // an SVG polyline's points
      near.includes("'points'");
    expect(offending(/\.join\(\s*(['"`])(?!\||,\1|\\n\1|\1)[^'"`]*\1\s*\)/, allowed)).toEqual([]);
  });

  it('names the mouse buttons and the wheel only through the table', () => {
    expect(offending(/['"`](LMB|RMB|MMB|Wheel|Mouse \d)['"`]/)).toEqual([]);
  });

  it('writes no suffix straight after a placeholder, in either language', () => {
    // Turkish suffixes follow the sound of the word they attach to, so a suffix on a
    // placeholder ("{zone}'da", "{n}'den") is a fragment; so is an English "{n}s".
    for (const table of [EN, TR] as Record<string, string>[]) {
      const glued = Object.entries(table).filter(([, v]) => /\}[\p{L}'’]/u.test(v));
      expect(glued.map(([k, v]) => `${k}: ${v}`)).toEqual([]);
    }
  });

  it('presses a key in Turkish with the case its verb takes: "{key} tuşuna basın", but "{key} basılı tutun"', () => {
    // "basmak" takes the dative. A key cap cannot carry the ending itself (it would follow the sound of the key's
    // name), so "tuşuna" does; "basılı tutmak" takes a bare object, and the cap stands right before it. A footer's
    // "{act} bas" is no sentence: the cap, then what it does.
    const rows = Object.entries(TR as Record<string, string>).filter(([k]) => !k.includes('.help'));
    expect(rows.filter(([, v]) => /\}\s+bas(?!ılı)/u.test(v)).map(([k]) => k)).toEqual([]);
    expect(rows.filter(([, v]) => /\}\s+tuş(?!una bas)/u.test(v)).map(([k]) => k)).toEqual([]);
    expect(rows.filter(([, v]) => /\}\s+tuşuna bas/u.test(v)).length).toBeGreaterThan(5);
  });
});
