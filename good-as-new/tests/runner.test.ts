/** `npm test` itself (tools/test.mjs): two people who start it at once share the work, and a failure is heard by both. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const place = mkdtempSync(join(tmpdir(), 'gan-runner-'));
after(() => rmSync(place, { recursive: true, force: true }));
const folder = join(place, 'tests');
const log = join(place, 'log.txt');
mkdirSync(folder);

/** A test that writes down that it ran. It asks for `fs` in a way the runner can't see, or it would run every time. */
function put(name: string, body: string): void {
  writeFileSync(join(folder, `${name}.test.ts`), `import { test } from 'node:test';
process.getBuiltinModule('node:fs').appendFileSync(${JSON.stringify(log)}, '${name}\\n');
test('${name}', async () => { ${body} });
`);
}

function run(...args: string[]): Promise<{ code: number | null; said: string }> {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../tools/test.mjs', import.meta.url)), ...args], {
    env: { ...process.env, TEST_FOLDER: folder, TEST_MEMORY: join(place, 'memory'), TEST_LOCK_DIR: join(place, 'lock'), NODE_TEST_CONTEXT: undefined },
  });
  let said = '';
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (text: string) => { said += text; });
  return new Promise((done) => { child.on('close', (code) => done({ code, said })); });
}
const ran = (): string[] => {
  const names = readFileSync(log, 'utf8').split('\n').filter(Boolean).sort();
  writeFileSync(log, '');
  return names;
};

test('two runs at once share the work, and nobody runs again what has passed', async () => {
  for (const name of ['a', 'b', 'c']) put(name, 'await new Promise((soon) => setTimeout(soon, 400));');
  const both = await Promise.all([run(), run()]);
  for (const { code, said } of both) {
    assert.equal(code, 0, said);
    assert.match(said, /All of 3 test files pass\./);
  }
  assert.deepEqual(ran(), ['a', 'b', 'c'], 'each of them once');
  assert.match((await run()).said, /3 of 3 test files passed before/);
  assert.deepEqual(ran(), []);
  assert.equal((await run('--all')).code, 0);
  assert.deepEqual(ran(), ['a', 'b', 'c']);
});

test('what fails is told with all it said, every time', async () => {
  put('b', "throw new Error('a bolt is missing');");
  const first = await run();
  assert.equal(first.code, 1);
  assert.match(first.said, /✖ [^\n]*b\.test\.ts[^]*a bolt is missing/);
  assert.match(first.said, /✖ 1 of 3 test files fail: [^\n]*b\.test\.ts/);
  assert.deepEqual(ran(), ['b']);
  put('a', '');
  const second = await run();
  assert.equal(second.code, 1);
  assert.deepEqual(ran(), ['a', 'b']);
});
