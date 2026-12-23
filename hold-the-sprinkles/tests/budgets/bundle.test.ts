// Layer 8, budgets (docs/SPEC.md, "Budgets"): the build is "Under 1.5 MB of JavaScript after gzip". A production build is made
// for this test (a second or two), so that the figure is never an old build's, into a folder of its own, so that nobody's dist/ is
// touched. All of its JavaScript counts, the workers' too, and the page itself, which has a few lines in it. MB here is a
// million bytes, the smaller reading. (The other half of the brief's row, "playable within 3 s of opening the page on
// localhost", is measured on the production build in tests/e2e/budgets.spec.ts.)

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { record, shown } from '../../tools/budgets.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = join(ROOT, 'artifacts/budgets/build');

describe('budget: the build', () => {
  it('has under 1.5 MB of JavaScript after gzip', () => {
    // as a build is made by hand: the test runner's own NODE_ENV would make another
    const { NODE_ENV: _, ...env } = process.env;
    execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', OUT, '--emptyOutDir'], { cwd: ROOT, env, stdio: 'pipe' });
    const files = readdirSync(OUT, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(m?js|html)$/.test(f));
    const sizes = files.map((f) => {
      const bytes = readFileSync(join(OUT, f));
      return { f, bytes: bytes.length, gzip: gzipSync(bytes).length };
    });
    rmSync(OUT, { recursive: true, force: true });
    const m = record('bundle', [sizes.reduce((n, x) => n + x.gzip, 0)], { note: `${sizes.reduce((n, x) => n + x.bytes, 0).toLocaleString('en-US')} before it` });
    console.log(`${shown(m)}\n${sizes.map((x) => `  ${x.f}: ${x.bytes} bytes, ${x.gzip} after gzip`).join('\n')}`);
    // the game's own script with three.js in it, and the page
    expect(files.some((f) => f.endsWith('index.html'))).toBe(true);
    expect(Math.max(...sizes.map((x) => x.bytes))).toBeGreaterThan(500_000);
    expect(m.figure).toBeLessThan(m.fails);
  });
});
