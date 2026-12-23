/** Folders the tools work in, wherever they are started from. */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** under-the-wallpaper/ */
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** A folder below .cache, which git ignores; made if it is missing. */
export function cacheFolder(name) {
  const folder = join(ROOT, '.cache', name);
  mkdirSync(folder, { recursive: true });
  return folder;
}

/** A folder in the .git folder that all worktrees of the repository share; made if it is missing. */
export function sharedFolder(name) {
  const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const folder = join(resolve(ROOT, common), name);
  mkdirSync(folder, { recursive: true });
  return folder;
}
