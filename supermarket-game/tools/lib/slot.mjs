/**
 * Two render slots for the whole machine: all worktrees of the repository together never draw more than two
 * pictures at once. Used by tools/slot.mjs for commands, and by lib/browser.mjs for pages that draw 3D.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { lock, tryLock } from './lock.mjs';
import { ROOT } from './paths.mjs';

const SLOTS = [1, 2];

/** Set for everything that runs inside a slot, so that nobody waits for a second one while holding the first. */
export const INSIDE = 'SC_SLOT';

/** Waits for a slot. `what` tells the others who has it. Returns `{ fd, release }`; fd is missing if we are inside one already. */
export async function takeSlot(what) {
  if (process.env[INSIDE]) return { release() {} };
  const folder = slotFolder();
  // Only the first in the queue looks for a free slot, so nobody is overtaken.
  const queue = await lock(join(folder, 'queue'));
  try {
    for (let waited = 0; ; waited++) {
      for (const slot of SLOTS) {
        const file = join(folder, `slot-${slot}`);
        const taken = tryLock(file);
        if (!taken) continue;
        writeFileSync(file, `${what} (process ${process.pid})\n`);
        return taken;
      }
      if (waited === 25) console.error(`Waiting for a render slot. In use:\n${owners(folder)}`);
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

function owners(folder) {
  return SLOTS.map((slot) => `  ${slot}: ${readFileSync(join(folder, `slot-${slot}`), 'utf8').trim()}`).join('\n');
}
