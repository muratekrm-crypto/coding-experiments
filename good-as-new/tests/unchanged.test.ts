/** The memory of `npm test` (tools/lib/unchanged.mjs) may only ever let a test rest when nothing it depends on has changed. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { after, test } from 'node:test';
// @ts-expect-error A tool without types.
import { dependsOn, numberOf } from '../tools/lib/unchanged.mjs';

const root = mkdtempSync(join(tmpdir(), 'gan-unchanged-'));
after(() => rmSync(root, { recursive: true, force: true }));

function put(path: string, text: string): string {
  const file = join(root, path);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  return file;
}
const names = (file: string): string[] | null => (dependsOn(file) as string[] | null)?.map((one) => relative(root, one)) ?? null;

test('a test depends on everything it imports, however far down, types and data included', () => {
  put('src/far.ts', 'export const far = 1;');
  put('src/shape.ts', 'export interface Shape { a: number }');
  put('src/words.json', '{}');
  put('src/near.ts', "import type { Shape } from './shape.ts';\nexport { far } from './far.ts';\nexport const s: Shape = { a: 1 };");
  const file = put('tests/a.test.ts', "import { far } from '../src/near.ts';\nimport words from '../src/words.json?raw';\nconst later = await import('../src/late.ts');");
  put('src/late.ts', "import three from 'three';");
  assert.deepEqual(names(file), ['src/far.ts', 'src/late.ts', 'src/near.ts', 'src/shape.ts', 'src/words.json', 'tests/a.test.ts']);
});

test('one letter anywhere below makes it another number, and the same letters the same', () => {
  const file = join(root, 'tests/a.test.ts');
  const before = numberOf(file, root);
  assert.equal(numberOf(file, root), before);
  put('src/far.ts', 'export const far = 2;');
  assert.notEqual(numberOf(file, root), before);
  put('src/far.ts', 'export const far = 1;');
  assert.equal(numberOf(file, root), before);
  assert.notEqual(numberOf(file, root, 'another Node'), before);
});

test('files it names count, a folder with all that is in it', () => {
  put('docs/page.md', 'x');
  put('old/v1.txt', '1');
  put('old/deep/v2.txt', '2');
  const file = put('tests/b.test.ts', "import { readFileSync } from 'node:fs';\nnew URL('../docs/page.md', import.meta.url);\nnew URL(`../old/v${1}.txt`, import.meta.url);");
  assert.deepEqual(names(file), ['docs/page.md', 'old/deep/v2.txt', 'old/v1.txt', 'tests/b.test.ts']);
});

test('nobody can say what these depend on, so they always run', () => {
  assert.equal(names(put('tests/c.test.ts', "import { readFileSync } from 'node:fs';\nreadFileSync(process.argv[2]);")), null, 'opens files without naming them');
  assert.equal(names(put('tests/d.test.ts', "import { spawn } from 'node:child_process';")), null, 'starts programs');
  assert.equal(names(put('tests/e.test.ts', "import { readFileSync } from 'node:fs';\nnew URL(`../${name}`, import.meta.url);")), null, 'reads from anywhere');
  assert.equal(names(put('tests/f.test.ts', "import { gone } from '../src/gone.ts';")), null, 'imports what is not there');
});
