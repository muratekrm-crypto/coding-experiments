// The rules without a picture, for scenarios that want a game to begin at a certain place: `citySave({ at: 'stadium', aboard: 20000 })` and the like.
// The game's own page does not carry these helpers; they are put together here, and what comes out is a save that the page reads as any other.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { ROOT } from '../shot.mjs';

const dir = mkdtempSync(join(tmpdir(), 'omp-core-'));
const outfile = join(dir, 'core.mjs');
await build({
  stdin: { contents: "export * from './src/core/testing.ts'; export { Game, play, SteadyHand } from './src/core/index.ts'; export { DISTRICTS, CITY } from './src/core/data/act4.ts'; export { STAMPS } from './src/core/data/stamps.ts'; export { peopleIn } from './src/core/acts/cityrules.ts';", resolveDir: ROOT, loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'error',
});
export const core = await import(pathToFileURL(outfile).href);
rmSync(dir, { recursive: true, force: true });

/** At the open door of a district, those before it empty. `parts`, `money`, `seed` as in `cityScene`; `change` may still turn something. */
export function citySave({ change, ...o } = {}) {
  const game = core.cityScene(o);
  if (change) game.tamper(change);
  return game.save();
}
