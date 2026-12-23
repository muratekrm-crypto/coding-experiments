// The bots of tools/bots, brought into the page: they play the real view with the hand, the cord and the wall.
import { join } from 'node:path';
import * as esbuild from 'esbuild';
import { ROOT } from '../shot.mjs';

let code = null;

/** `name` = one of tools/bots/roster.ts. From now on they play whenever the clock moves. */
export async function bring(h, name = 'average', seed = 1) {
  code ??= (await esbuild.build({
    stdin: {
      contents: "import { Human } from './human.ts'; import { BOTS } from './roster.ts';\nwindow.__bot = (name, seed) => new Human(name, BOTS[name], seed);",
      resolveDir: join(ROOT, 'tools/bots'), loader: 'ts',
    },
    bundle: true, write: false, format: 'iife', target: 'es2022', logLevel: 'warning',
  })).outputFiles[0].text;
  await h.eval(`${code};0`);
  await h.eval(([n, s]) => window.__omp.do('play', window.__bot(n, s)), [name, seed]);
}
