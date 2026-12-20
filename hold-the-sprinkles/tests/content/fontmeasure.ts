// Text measured the way a canvas measures it, with the bundled font files (src/ui/fonts.css) opened by
// fontkit: the width of a string in a canvas font such as "italic 500 17px "IBM Plex Mono", monospace".
// Each character is drawn from the file whose unicode-range holds it (most Turkish letters are in the Latin
// Extended file, the rest in the Latin one), runs from one file are laid out together so their kerning
// counts, as the browser's is on by default. tests/e2e/turkish.spec.ts checks the browser's canvas measures
// the same. Used by tests/content/signfit.test.ts (LOC-011).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as fontkit from 'fontkit';

interface FaceFile {
  font: fontkit.Font;
  ranges: [number, number][];
}

function parseRanges(s: string): [number, number][] {
  return s.split(',').map((r) => {
    const [a, b] = r.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
}

let faces: Map<string, FaceFile[]> | null = null;

/** Every face the page bundles, by "family style weight", with its files. */
function bundled(): Map<string, FaceFile[]> {
  if (faces) return faces;
  faces = new Map();
  const css = readFileSync('src/ui/fonts.css', 'utf8');
  for (const m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const get = (prop: string): string => new RegExp(`${prop}\\s*:\\s*([^;]+);`).exec(m[1])?.[1].trim() ?? '';
    const url = /url\('([^']+)'\)/.exec(get('src'));
    if (!url) continue;
    const key = `${get('font-family').replace(/^'|'$/g, '')} ${get('font-style')} ${get('font-weight')}`;
    // The linter resolves fontkit's browser build, which has no openSync; Node
    // loads the node build (package.json "exports"), which does.
    // oxlint-disable-next-line import/namespace
    const font = fontkit.openSync(join('src/ui', url[1])) as fontkit.Font;
    faces.set(key, [...(faces.get(key) ?? []), { font, ranges: parseRanges(get('unicode-range')) }]);
  }
  return faces;
}

/** The width in px of `text` in the canvas font `font` ("[italic] <weight> <size>px <family>, ..."). */
export function measureText(font: string, text: string): number {
  const m = /^(italic )?(\d+) ([\d.]+)px "([^"]+)"/.exec(font);
  if (!m) throw new Error(`a canvas font this test cannot read: ${font}`);
  const key = `${m[4]} ${m[1] ? 'italic' : 'normal'} ${m[2]}`;
  const files = bundled().get(key);
  if (!files) throw new Error(`no bundled face ${key}`);
  const size = Number(m[3]);
  const fileOf = (ch: string): FaceFile => {
    const cp = ch.codePointAt(0)!;
    // where two files' ranges overlap (ı is in both the Latin and the Latin Extended range), the browser takes
    // the face declared last (CSS Fonts: faces are tried in the reverse order of their rules)
    const f = files.findLast((x) => x.ranges.some(([a, b]) => cp >= a && cp <= b));
    if (!f) throw new Error(`no bundled file of ${key} holds ${ch}`);
    return f;
  };
  let width = 0;
  let run = '';
  let runFile: FaceFile | null = null;
  const flush = (): void => {
    if (!runFile || !run) return;
    const r = runFile.font.layout(run);
    // fontkit has unitsPerEm on every font; its type declarations leave it out
    const em = (runFile.font as unknown as { unitsPerEm: number }).unitsPerEm;
    width += (r.positions.reduce((s, p) => s + p.xAdvance, 0) * size) / em;
  };
  for (const ch of text) {
    const f = fileOf(ch);
    if (f !== runFile) {
      flush();
      run = '';
      runFile = f;
    }
    run += ch;
  }
  flush();
  return width;
}
