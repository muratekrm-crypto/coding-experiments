/** The page as a browser gets it, built once for every state of the source. Later calls find it ready. */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { lock } from './lock.mjs';
import { cacheFolder, ROOT } from './paths.mjs';

/** What the result depends on. Files in public/ are served as they are and need no build. */
const SOURCES = ['index.html', 'vite.config.ts', 'tsconfig.json', 'package-lock.json', 'src', 'tools/lib/build.mjs'];
const BUILDS_KEPT = 5;

/** Returns the folder with index.html. */
export async function buildPage() {
  const builds = cacheFolder('builds');
  const folder = join(builds, hashOf(SOURCES));
  // Several tools may start at once: the first one builds, the others wait and find the result.
  const { release } = await lock(join(cacheFolder('.'), 'build.lock'));
  try {
    if (!existsSync(folder)) {
      // The result must not depend on who asks. Tests, for example, have their own idea of this.
      process.env.NODE_ENV = 'production';
      const unfinished = join(builds, `unfinished-${process.pid}`);
      await build({
        root: ROOT,
        logLevel: 'error',
        publicDir: false,
        build: { outDir: unfinished, emptyOutDir: true, minify: false, reportCompressedSize: false, sourcemap: 'inline' },
      });
      renameSync(unfinished, folder);
      removeOld(builds);
    }
    utimesSync(folder, new Date(), new Date());
  } finally {
    release();
  }
  return folder;
}

function hashOf(paths) {
  const hash = createHash('sha256');
  const add = (path) => {
    const full = join(ROOT, path);
    if (statSync(full).isDirectory()) for (const name of readdirSync(full).toSorted()) add(join(path, name));
    else hash.update(`${path}\n`).update(readFileSync(full));
  };
  paths.forEach(add);
  return hash.digest('hex').slice(0, 16);
}

function removeOld(builds) {
  const lastUse = (name) => statSync(join(builds, name)).mtimeMs;
  const old = readdirSync(builds).toSorted((a, b) => lastUse(b) - lastUse(a)).slice(BUILDS_KEPT);
  for (const name of old) rmSync(join(builds, name), { recursive: true, force: true });
}
