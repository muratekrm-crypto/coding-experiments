// The type (docs/SPEC.md, "Type": three roles, all bundled open-licence fonts; "check with a script that each
// font covers the Turkish letters ç ğ ı İ ö ş ü in both cases and has tabular numerals for the counters";
// "Do not fall back to system fonts, Inter or Roboto"; D5, D24, D266, D267). The script is this test: it opens every
// bundled file with fontkit. And it reads the source: every face the type table (src/content/type.ts) lists is
// bundled and held back until loaded, the CSS variables and the canvases name the table's stacks, and nothing
// else names a font. That every character of every string has a glyph in every face is checked by
// tests/content/strings.test.ts; that the page shows its text only in these faces, in the browser, by
// tests/e2e/type.spec.ts.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as fontkit from 'fontkit';
import { describe, expect, it } from 'vitest';
import { CREDITS } from '../../src/content/credits.ts';
import { FONT_STACK, TYPE, type TypeRole } from '../../src/content/type.ts';
import { FONT_SAMPLE, faceFonts } from '../../src/ui/fonts.ts';

interface FaceFile {
  family: string;
  weight: number;
  style: string;
  display: string;
  /** The file, from the project's root. */
  file: string;
  subset: string;
  ranges: [number, number][];
}

const ROLES = Object.keys(TYPE) as TypeRole[];
/** The Turkish letters the brief names, in both cases (the dotless ı's capital is I, the dotted İ's small letter is i). */
const TURKISH = 'çÇğĞıIİiöÖşŞüÜ';
const DIGITS = '0123456789';

function parseRanges(s: string): [number, number][] {
  return s.split(',').map((r) => {
    const [a, b] = r.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
}

/** Every @font-face rule in src/ui/fonts.css. */
function faceFiles(): FaceFile[] {
  const css = readFileSync('src/ui/fonts.css', 'utf8');
  const out: FaceFile[] = [];
  for (const m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const body = m[1];
    const get = (prop: string): string => {
      const v = new RegExp(`${prop}\\s*:\\s*([^;]+);`).exec(body);
      if (!v) throw new Error(`an @font-face rule without ${prop}: ${body}`);
      return v[1].trim();
    };
    const url = /url\('([^']+)'\)/.exec(get('src'));
    if (!url) throw new Error(`an @font-face rule without a url: ${body}`);
    const subset = /-(latin-ext|latin)-\d+-(?:normal|italic)\.woff2$/.exec(url[1]);
    out.push({
      family: get('font-family').replace(/^'|'$/g, ''),
      weight: Number(get('font-weight')),
      style: get('font-style'),
      display: get('font-display'),
      file: join('src/ui', url[1]),
      subset: subset ? subset[1] : '?',
      ranges: parseRanges(get('unicode-range')),
    });
  }
  return out;
}

/** The files of each face (family and weight), opened. */
function openFaces(): Map<string, { file: FaceFile; font: fontkit.Font }[]> {
  const faces = new Map<string, { file: FaceFile; font: fontkit.Font }[]>();
  for (const f of faceFiles()) {
    const key = `${f.family} ${f.style === 'italic' ? 'italic ' : ''}${f.weight}`;
    // The linter resolves fontkit's browser build, which has no openSync; Node
    // loads the node build (package.json "exports"), which does.
    // oxlint-disable-next-line import/namespace
    const font = fontkit.openSync(f.file) as fontkit.Font;
    faces.set(key, [...(faces.get(key) ?? []), { file: f, font }]);
  }
  return faces;
}

/** Source files under a directory, by extension. */
function sources(dir: string, ext: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}

/** A source file's code without its comments (a `//` after a colon, as in a URL, is kept). */
function code(path: string): string {
  return readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/** A font-family list as written, with its quotes made the same. */
const stack = (s: string): string => s.replace(/'/g, '"').replace(/\s*,\s*/g, ', ').trim();

describe('bundled type', () => {
  it('bundles the three roles of the brief, open-licence, in every weight the table lists, a Latin and a Latin Extended file each, held back until loaded', () => {
    const files = faceFiles();
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies: Record<string, string> };
    expect(ROLES).toEqual(['display', 'body', 'mono']);
    for (const role of ROLES) {
      const { family, weights } = TYPE[role];
      const mine = files.filter((f) => f.family === family);
      expect(
        [...new Set(mine.map((f) => f.weight))].sort((a, b) => a - b),
        family,
      ).toEqual([...weights].sort((a, b) => a - b));
      const italics = TYPE[role].italics ?? [];
      // the italic weights are the table's own: only what the interface asks in italic
      expect(
        [...new Set(mine.filter((f) => f.style === 'italic').map((f) => f.weight))].sort((a, b) => a - b),
        `${family} italic`,
      ).toEqual([...italics].sort((a, b) => a - b));
      for (const [style, list] of [['normal', weights], ['italic', italics]] as const) {
        for (const w of list) {
          expect(
            mine
              .filter((f) => f.weight === w && f.style === style)
              .map((f) => f.subset)
              .sort(),
            `${family} ${style} ${w}`,
          ).toEqual(['latin', 'latin-ext']);
        }
      }
      // from its own @fontsource package, which the game depends on (it ships with it) and the credits name with its licence
      const credit = CREDITS.find((c) => c.group === 'type' && c.name === family);
      expect(credit, family).toBeDefined();
      expect(credit!.licence).toBe('OFL-1.1');
      for (const f of mine) {
        expect(f.file.startsWith(join('node_modules', credit!.packages[0], 'files')), f.file).toBe(true);
        expect(f.file.endsWith('.woff2'), f.file).toBe(true);
        expect(f.file.endsWith(`-${f.style}.woff2`), f.file).toBe(true);
      }
      expect(Object.keys(pkg.dependencies)).toContain(credit!.packages[0]);
    }
    expect(files.length).toBe(ROLES.reduce((n, r) => n + 2 * (TYPE[r].weights.length + (TYPE[r].italics?.length ?? 0)), 0));
    for (const f of files) {
      expect(['normal', 'italic'], f.file).toContain(f.style);
      // no fallback face drawn while a face loads (D266)
      expect(f.display, f.file).toBe('block');
    }
    expect(CREDITS.filter((c) => c.group === 'type').map((c) => c.name)).toEqual(ROLES.map((r) => TYPE[r].family));
    // the page asks for each face in each weight, with text that needs both of its files
    expect(faceFonts()).toHaveLength(ROLES.reduce((n, r) => n + TYPE[r].weights.length + (TYPE[r].italics?.length ?? 0), 0));
    const asked = [...FONT_SAMPLE].map((ch) => ch.codePointAt(0)!);
    for (const subset of ['latin', 'latin-ext']) {
      for (const f of files.filter((x) => x.subset === subset)) {
        expect(
          asked.some((cp) => f.ranges.some(([a, b]) => cp >= a && cp <= b)),
          f.file,
        ).toBe(true);
      }
    }
  });

  it('covers the Turkish letters ç ğ ı İ ö ş ü in both cases in every face, each from a file whose range takes it', () => {
    const faces = openFaces();
    expect(faces.size).toBe(7 + 3);
    for (const [face, files] of faces) {
      const missing = [...TURKISH].filter((ch) => {
        const cp = ch.codePointAt(0)!;
        return !files.some(({ file, font }) => file.ranges.some(([a, b]) => cp >= a && cp <= b) && font.hasGlyphForCodePoint(cp));
      });
      expect(missing, face).toEqual([]);
    }
  });

  it('has tabular figures for the counters in every face: the ten digits one width, with tnum where they are proportional', () => {
    const faces = openFaces();
    const report: string[] = [];
    for (const [face, files] of faces) {
      // the digits come from the Latin file
      const latin = files.find(({ file }) => file.subset === 'latin')!;
      const cp0 = '0'.codePointAt(0)!;
      expect(latin.file.ranges.some(([a, b]) => cp0 >= a && cp0 <= b)).toBe(true);
      for (const ch of DIGITS) expect(latin.font.hasGlyphForCodePoint(ch.codePointAt(0)!), `${face} ${ch}`).toBe(true);
      const widths = (features: string[]): number[] => latin.font.layout(DIGITS, features).positions.map((p) => p.xAdvance);
      const plain = new Set(widths([]));
      const tabular = new Set(widths(['tnum']));
      expect(tabular.size, `${face}: digit widths with tnum ${[...tabular].join(', ')}`).toBe(1);
      if (plain.size > 1) expect(latin.font.availableFeatures, face).toContain('tnum');
      report.push(`${face}: ${plain.size > 1 ? `proportional figures, tabular with tnum (${[...tabular][0]} units)` : `tabular as they stand (${[...plain][0]} units)`}`);
    }
    console.log(report.join('\n'));
    // the monospace needs no feature; the other two are tabular only where the interface asks (font-variant-numeric:
    // tabular-nums), which the browser test checks on every counter and changing figure it sees
    const mono = faces.get(`${TYPE.mono.family} ${TYPE.mono.weights[0]}`)!.find(({ file }) => file.subset === 'latin')!;
    expect(new Set(mono.font.layout(DIGITS).positions.map((p) => p.xAdvance)).size).toBe(1);
  });

  it('names the table’s stacks in the CSS variables and on the canvases, and no other font anywhere in the source', () => {
    // the three variables, and nothing else in the stylesheets names a family
    const hud = readFileSync('src/ui/hud.css', 'utf8');
    for (const role of ROLES) {
      const v = new RegExp(`--font-${role}:\\s*([^;]+);`).exec(hud);
      expect(v, role).not.toBeNull();
      expect(stack(v![1]), role).toBe(stack(FONT_STACK[role]));
    }
    const allowed = new Set(['var(--font-display)', 'var(--font-body)', 'var(--font-mono)', 'inherit']);
    for (const path of sources('src', '.css')) {
      const css = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      if (path.endsWith(join('ui', 'fonts.css'))) {
        // only the @font-face rules
        expect(css.replace(/@font-face\s*\{[^}]*\}/g, '').trim(), path).toBe('');
        continue;
      }
      for (const m of css.matchAll(/(?<![-\w])font-family\s*:\s*([^;}]+)/g)) expect(allowed.has(m[1].trim()), `${path}: font-family: ${m[1]}`).toBe(true);
      // no shorthand, which would name a family of its own
      expect([...css.matchAll(/(?<![-\w])font\s*:/g)].length, `${path}: the font shorthand`).toBe(0);
      // family names only in the variables
      const named = css.replace(/--font-(display|body|mono):[^;]+;/g, '');
      expect(/\b(sans-serif|monospace|serif|system-ui|cursive|fantasy|Barlow|Atkinson|Plex|Inter|Roboto|Arial|Helvetica|Segoe)\b/.exec(named)?.[0], path).toBeUndefined();
    }
    // the code: canvases draw with the stacks, nothing sets a family on an element, and no family is named outside the table
    for (const path of sources('src', '.ts')) {
      const src = code(path);
      // (a stack named there, or a font built by fontOf in src/render/signs.ts from a family checked below,
      // or a Lettering's font, which fontOf built)
      // (and the measuring function there, which sets the font it is handed)
      for (const m of src.matchAll(/\.font\s*=\s*([^;]+);/g)) {
        const measuring = path.endsWith(join('render', 'signs.ts')) && m[1].trim() === 'font';
        expect(measuring || /FONT_DISPLAY|FONT_MONO|FONT_STACK\.\w+|opts\.font|^fontOf\(|^\w+(\.\w+)?\.font$/.test(m[1].trim()), `${path}: canvas font ${m[1]}`).toBe(true);
      }
      // a font or a family handed on in an object (a sign's type, a check's line): a stack, or one handed on
      // from such an object; a type that declares one is not a font
      for (const m of src.matchAll(/[{,]\s*(?:font|family):\s*([^,}]+)/g)) {
        if (/^string\b/.test(m[1].trim())) continue;
        // (the type table itself names each family)
        if (m[0].includes('family') && path.endsWith(join('content', 'type.ts'))) continue;
        expect(/^(FONT_DISPLAY|FONT_MONO|FONT_STACK\.\w+|o\.font)$/.test(m[1].trim()), `${path}: font: ${m[1]}`).toBe(true);
      }
      // fontOf is the one place a canvas font is put together from a family that is not a stack's name
      if (path.endsWith(join('render', 'signs.ts'))) expect(src).toMatch(/fontOf = \(o: \{ style: string; size: number; family: string \}\): string => `\$\{o\.style\} \$\{o\.size\}px \$\{o\.family\}`/);
      expect(/fontFamily|font-family/.exec(src)?.[0], path).toBeUndefined();
      if (path.endsWith(join('content', 'type.ts')) || path.endsWith(join('content', 'credits.ts'))) continue;
      const quoted = /(['"`])[^'"`\n]*?\b(sans-serif|monospace|serif|system-ui|cursive|fantasy|Barlow|Atkinson|Plex|Inter|Roboto|Arial|Helvetica|Segoe)\b[^'"`\n]*\1/.exec(src);
      expect(quoted?.[0], path).toBeUndefined();
    }
  });
});
