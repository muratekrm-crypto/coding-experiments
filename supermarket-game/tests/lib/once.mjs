/**
 * Long tests that read few files run only when one of these files has changed. What has passed is remembered by the
 * content of the files, for all worktrees together, in the .git folder they share.
 *
 *   describeOnce('the kit', ['art/kit', 'tests/art'], () => { it('…', …); });
 *
 * `needs` are files and folders below supermarket-game: name every one the tests read, or a change in it goes unseen.
 * `ALL=1 npm test` runs everything.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe } from 'vitest';
import { ROOT, sharedFolder } from '../../tools/lib/paths.mjs';

/** What every test depends on. */
const ALWAYS = ['package-lock.json', 'vite.config.ts', 'tests/lib'];

/** The rules of the shop and everything they are played with. */
export const SIM = ['src/sim', 'src/data', 'src/shared', 'src/test'];

export function describeOnce(name, needs, define) {
  const mark = markOf(name, needs);
  const hasPassed = !process.env.ALL && mark !== null && existsSync(mark);
  describe.skipIf(hasPassed)(hasPassed ? `${name} (has passed with the same files)` : name, () => {
    define();
    // The runner wants its first argument taken apart, needed or not.
    // oxlint-disable-next-line no-empty-pattern
    afterAll(({}, suite) => {
      if (mark && hasAllPassed(suite)) writeFileSync(mark, `${new Date().toISOString()} ${ROOT} ${name}\n`);
    });
  });
}

const hasAllPassed = ({ tasks, result }) => (tasks ? tasks.every(hasAllPassed) : result?.state === 'pass');

/** The file that says these tests have passed with these files; null outside a git repository. */
function markOf(name, needs) {
  let folder;
  try {
    folder = sharedFolder('small-change-passed');
  } catch {
    return null;
  }
  const hash = createHash('sha256').update(`${name}\n${process.version}\n`);
  for (const need of [...ALWAYS, ...needs]) {
    for (const file of filesOf(join(ROOT, need))) hash.update(`${file.slice(ROOT.length)}\n`).update(readFileSync(file));
  }
  return join(folder, hash.digest('hex').slice(0, 24));
}

function* filesOf(path) {
  if (!statSync(path).isDirectory()) {
    yield path;
    return;
  }
  for (const name of readdirSync(path).toSorted()) {
    if (name !== '__pycache__' && !name.startsWith('.')) yield* filesOf(join(path, name));
  }
}
