/**
 * Slots for the whole machine, shared by all worktrees of the repository: never more than two pictures in 3D are
 * drawn at once, and all tests run only once at a time. Used by tools/slot.mjs for commands, and by lib/browser.mjs
 * for pages that draw 3D.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { lock, tryLock } from './lock.mjs';
import { ROOT } from './paths.mjs';

/** What there is to wait for: its files, and what they are called while waiting. */
const KINDS = {
  render: { queue: 'queue', slots: ['slot-1', 'slot-2'], name: 'a render slot' },
  // Several runs at once take as long together, and then fail by the clock.
  tests: { queue: 'tests-queue', slots: ['tests-1'], name: 'the other run of all tests' },
};

/** Set for everything that runs inside a render slot, so that nobody waits for a second one while holding the first. */
export const INSIDE = 'SC_SLOT';

/** Waits for a slot. `what` tells the others who has it. Returns `{ fd, release }`; fd is missing if we are inside one already. */
export async function takeSlot(what, kind = 'render') {
  if (kind === 'render' && process.env[INSIDE]) return { release() {} };
  const { queue: first, slots, name } = KINDS[kind];
  const files = slots.map((slot) => join(slotFolder(), slot));
  // Only the first in the queue looks for a free slot, so nobody is overtaken.
  const queue = await lock(join(slotFolder(), first));
  try {
    for (let waited = 0; ; waited++) {
      for (const file of files) {
        const taken = tryLock(file);
        if (!taken) continue;
        writeFileSync(file, `${what} (process ${process.pid})\n`);
        return taken;
      }
      if (waited === 25) console.error(`Waiting for ${name}. In use:\n${owners(files)}`);
      await sleep(200);
    }
  } finally {
    queue.release();
  }
}

/** In the .git folder that all worktrees share. */
function slotFolder() {
  const common = () => execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const folder = process.env.SC_SLOT_FOLDER ?? join(resolve(ROOT, common()), 'small-change-slots');
  mkdirSync(folder, { recursive: true });
  return folder;
}

const owners = (files) => files.map((file, i) => `  ${i + 1}: ${readFileSync(file, 'utf8').trim()}`).join('\n');
