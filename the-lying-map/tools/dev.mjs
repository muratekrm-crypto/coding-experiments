// Serves a readable build and makes it again when a file changes. Reload the page to see it.
import { watch } from 'node:fs';
import { dirname, join } from 'node:path';
import { build, root } from './build.mjs';
import { serve } from './lib/browser.mjs';

let busy = false;
let again = false;

async function rebuild() {
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  do {
    again = false;
    const start = performance.now();
    // A mistake in the source must not end the server; esbuild has printed it already.
    await build({ debug: true }).then(
      () => console.log(`built in ${Math.round(performance.now() - start)} ms`),
      (e) => e.errors || console.error(e),
    );
  } while (again);
  busy = false;
}

/** @type {NodeJS.Timeout | undefined} */
let timer;
const soon = () => {
  clearTimeout(timer);
  timer = setTimeout(rebuild, 60);
};

await rebuild();
watch(join(root, 'src'), { recursive: true }, soon);
// The folder, not the file: editors replace a file when saving, and a watch on the old one goes deaf.
watch(dirname(join(root, 'index.html')), (_, name) => name === 'index.html' && soon());
const { url } = await serve(join(root, 'dist-debug'));
console.log(url);
