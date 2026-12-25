// The trial shift's build and the release beside it (job S-1; `npm run build:trial`). Both are made here, each in a
// folder of its own, so that nobody's dist/ or dist-trial/ is read or touched. The release holds none of the trial's
// code: no file of its own, no class, style or page flag of it, only its words, which the string tables carry in every
// build, and the name of one empty method. The trial build has the card and the end, no test hooks, and like the
// release it is static: files next to the page, every path relative.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

interface Build {
  dir: string;
  /** Every file, from the build's root, with forward slashes. */
  files: string[];
  /** The scripts, the styles and the page, by file. */
  text: Record<string, string>;
}

function build(mode: string | null): Build {
  const dir = mkdtempSync(join(tmpdir(), 'hts-trial-'));
  // as a build is made by hand: the test runner's own NODE_ENV would make another
  const { NODE_ENV: _, ...env } = process.env;
  // (Vite's lock lets one build of a project run at a time, lest two write to one folder: this one has its own, and
  // offline.test.ts beside it may be at a build of its own)
  execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', ...(mode ? ['--mode', mode] : []), '--outDir', dir, '--emptyOutDir', '--bypass-lock', '--logLevel', 'error'], {
    cwd: ROOT,
    env,
    stdio: 'pipe',
    timeout: 180_000,
  });
  const files = readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => statSync(join(dir, f)).isFile())
    .map((f) => f.split(sep).join('/'))
    .sort();
  const text = Object.fromEntries(files.filter((f) => /\.(js|css|html)$/.test(f)).map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
  return { dir, files, text };
}

/** A file's name without its hash. */
const plain = (f: string): string => f.replace(/-[A-Za-z0-9_-]{8}(?=\.\w+$)/, '');

/** Every mention of the trial in a build's code, but for its words and their keys in the string tables, and one empty method. */
function mentions(b: Build): string[] {
  const keys = Object.keys(EN).filter((k) => k.startsWith('trial.')) as (keyof typeof EN)[];
  const words = keys.flatMap((k) => [k, EN[k], TR[k]]).sort((x, y) => y.length - x.length);
  return Object.entries(b.text).flatMap(([f, text]) => {
    let left = text;
    for (const w of words) left = left.replaceAll(w, '');
    // a method of ShiftManager's, left without its body (a bundler keeps a class's methods, used or not)
    left = left.replace(/async finishTrial\(\w*\)\{\}/, '');
    return [...left.matchAll(/.{0,30}trial.{0,30}/gi)].map((m) => `${f}: ${m[0]}`);
  });
}

describe('the trial build and the release (OOS-021)', () => {
  let release: Build;
  let trial: Build;
  beforeAll(() => {
    release = build(null);
    trial = build('trial');
  }, 120_000);
  afterAll(() => {
    for (const b of [release, trial]) if (b) rmSync(b.dir, { recursive: true, force: true });
  });

  it('the release has none of the trial: no file, no style, no class, no page flag', () => {
    expect(release.files.filter((f) => /trial/i.test(f))).toEqual([]);
    expect(mentions(release)).toEqual([]);
    // (the search finds it where it is: in the trial build)
    expect(mentions(trial).length).toBeGreaterThan(10);
  });

  it('the trial build has the release’s files and a few of its own, and neither has the test hooks', () => {
    const own = trial.files.map(plain).filter((f) => !release.files.map(plain).includes(f));
    expect(own.length).toBeGreaterThan(0);
    expect(own.filter((f) => !/^assets\/trial\.(js|css)$/.test(f))).toEqual([]);
    expect(release.files.map(plain).filter((f) => !trial.files.map(plain).includes(f))).toEqual([]);
    // a page flag is the test build's way in: the trial build is a trial always
    for (const b of [release, trial]) for (const [f, text] of Object.entries(b.text)) expect(/window\.__hts\b|installTestHooks|crewRemove/.test(text), f).toBe(false);
  });

  it('the trial build is static, with relative paths', () => {
    const refs = [...trial.text['index.html'].matchAll(/\b(?:src|href)\s*=\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(2);
    for (const r of refs) {
      expect(r, r).toMatch(/^(?:\.\/)?[^/:][^:]*$/);
      expect(trial.files, r).toContain(r.replace(/^\.\//, ''));
    }
    // what the scripts and styles load lies beside them
    const names = new Set(trial.files);
    for (const [f, text] of Object.entries(trial.text)) {
      if (f.endsWith('.css')) for (const m of text.matchAll(/url\(\s*["']?([^"')]+)/g)) if (!m[1].startsWith('data:')) expect(names.has(`assets/${m[1].replace(/^\.\//, '')}`), `${f}: ${m[1]}`).toBe(true);
      if (f.endsWith('.js')) {
        for (const m of text.matchAll(/\bimport\(\s*["'`]([^"'`]+)/g)) expect(m[1], f).toMatch(/^\.\/[\w-]+\.js$/);
        for (const m of text.matchAll(/["'`](\/?assets\/[\w./-]+)["'`]/g)) expect(names.has(m[1]), `${f}: ${m[1]}`).toBe(true);
      }
    }
  });
});
