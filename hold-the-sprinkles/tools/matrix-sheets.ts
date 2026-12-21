// The screenshot matrix's contact sheets (job M6-15; docs/SPEC.md, "Deliverables": "docs/screenshots/: the matrix").
// tests/e2e/matrix.spec.ts writes every cell's picture to artifacts/matrix/<size>/<lang>-<device>/<cell>.jpg; this
// lays each size and language out on one sheet (every cell as a labelled thumbnail, the keyboard's and the pad's side
// by side), so the whole matrix is held in docs/screenshots/m6/matrix/ in a few megabytes instead of hundreds of
// full-size pictures. The sheet is drawn by the browser the tests already use (Playwright's Chromium).
//
//   node tools/matrix-sheets.ts [--in artifacts/matrix] [--out artifacts/matrix/sheets] [--width 360] [--quality 72]

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { MATRIX } from '../tests/e2e/layoutkit.ts';
import { CELLS, MATRIX_LANGS } from '../tests/e2e/matrixcells.ts';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const IN = resolve(arg('in', 'artifacts/matrix'));
const OUT = resolve(arg('out', 'artifacts/matrix/sheets'));
const WIDTH = Number(arg('width', '360'));
const QUALITY = Number(arg('quality', '72'));
const COLUMNS = 6;
const LANG_NAMES: Record<string, string> = { en: 'English', tr: 'Turkish', pseudo: 'pseudo-locale (40% longer)' };

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// what the checks found in each picture, from the matrix's reports
const found = new Map<string, string[]>();
const reports = existsSync(`${IN}/report`) ? readdirSync(`${IN}/report`).filter((f) => f.endsWith('.json')) : [];
for (const f of reports) {
  const r = JSON.parse(readFileSync(`${IN}/report/${f}`, 'utf8')) as { cells: { file: string; problems: string[] }[] };
  for (const c of r.cells) found.set(resolve(c.file), c.problems);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: COLUMNS * (WIDTH + 12) + 24, height: 600 } });
let made = 0;
let missing = 0;
for (const [w, h] of MATRIX) {
  for (const lang of MATRIX_LANGS) {
    const figures: string[] = [];
    let unchecked = 0;
    let faulty = 0;
    for (const c of CELLS)
      for (const device of c.pad ? (['kbm', 'pad'] as const) : (['kbm'] as const)) {
        const file = `${IN}/${w}x${h}/${lang}-${device}/${c.name}.jpg`;
        if (!existsSync(file)) {
          missing++;
          figures.push(`<figure class="gone"><div>missing</div><figcaption>${esc(c.name)}${device === 'pad' ? ' · pad' : ''}</figcaption></figure>`);
          continue;
        }
        const problems = found.get(resolve(file));
        if (problems === undefined) unchecked++;
        else if (problems.length > 0) faulty++;
        const mark = problems === undefined ? ' <i>(no report)</i>' : problems.length > 0 ? ` <i>${problems.length} problem${problems.length > 1 ? 's' : ''}</i>` : '';
        figures.push(`<figure><img src="${pathToFileURL(file).href}"><figcaption>${esc(c.name)}${device === 'pad' ? ' <b>· pad</b>' : ''}${mark}</figcaption></figure>`);
      }
    const html = `<!doctype html><meta charset="utf-8"><style>
      body { margin: 12px; background: #2b1d16; color: #fdf3e4; font: 15px/1.3 sans-serif; }
      h1 { font-size: 20px; margin: 0 0 10px; }
      main { display: grid; grid-template-columns: repeat(${COLUMNS}, ${WIDTH}px); gap: 12px; }
      figure { margin: 0; }
      img { display: block; width: ${WIDTH}px; height: ${Math.round((WIDTH * h) / w)}px; object-fit: contain; background: #000; }
      .gone div { width: ${WIDTH}px; height: ${Math.round((WIDTH * h) / w)}px; background: #a33; display: grid; place-items: center; }
      figcaption { padding: 3px 0 0; font-size: 13px; }
      b { color: #ffd45e; }
      i { color: #ff8a7a; font-style: normal; }
    </style><h1>Hold the Sprinkles · screenshot matrix · ${w} x ${h} · ${esc(LANG_NAMES[lang])} · ${figures.length} pictures, ${faulty === 0 && unchecked === 0 ? 'every one checked clean' : `${faulty} with problems, ${unchecked} without a report`}</h1><main>${figures.join('')}</main>`;
    const htmlFile = `${OUT}/${w}x${h}-${lang}.html`;
    writeFileSync(htmlFile, html);
    await page.goto(pathToFileURL(htmlFile).href);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))));
    await page.screenshot({ path: `${OUT}/${w}x${h}-${lang}.jpg`, type: 'jpeg', quality: QUALITY, fullPage: true });
    made++;
  }
}
await browser.close();
console.log(`${made} sheets in ${OUT}${missing ? `; ${missing} pictures missing` : ''}`);
if (missing) process.exitCode = 1;
