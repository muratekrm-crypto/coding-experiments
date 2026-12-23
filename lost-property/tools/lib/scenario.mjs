/**
 * Scripted play-throughs as tests. In tests/play/<name>.test.mjs:
 *   import { scenario } from '../../tools/lib/scenario.mjs';
 *   scenario('the bell can be rung', { at: 'd01' }, async game => { await game.click(200, 640); assert.match(await game.text(), /Bell 1/); });
 * Runs with `node tests/play/<name>.test.mjs` or `node --test`. Any error in the game makes it fail. The last pictures of a failure are kept in shots/failed/<name>/.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { open } from '../play.mjs';
import { root } from './files.mjs';

/** Options: those of open() in tools/play.mjs, and seconds (default 120), errors: false to accept errors of the game, failed: folder for the pictures. */
export function scenario(name, options, play) {
  if (typeof options === 'function') [play, options] = [options, {}];
  const { seconds = 120, errors = true, failed = path.join(root, 'shots/failed'), ...how } = options, keep = path.join(failed, name.replace(/[^\w-]+/g, '-').toLowerCase());
  return test(name, { timeout: seconds * 1000 }, async t => {
    fs.rmSync(keep, { recursive: true, force: true }); const game = await open(how);
    try {
      await play(game, t); if (errors) assert.deepEqual(await game.errors(), [], 'the game reported errors');
    } catch (e) {
      fs.mkdirSync(keep, { recursive: true }); await game.look().catch(() => {});
      for (const f of fs.readdirSync(game.pictures).sort().slice(-5)) fs.copyFileSync(path.join(game.pictures, f), path.join(keep, f));
      const text = await game.text().catch(() => ''); fs.writeFileSync(path.join(keep, 'what.txt'), `${e.stack}\n\nOn the screen:\n${text}\n`); console.error(`Pictures of the failure: ${keep}`); throw e;
    } finally { await game.close(); }
  });
}
