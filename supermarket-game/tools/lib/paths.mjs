/** Folders the tools work in, wherever they are started from. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** supermarket-game/ */
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** A folder below .cache, which git ignores; made if it is missing. */
export function cacheFolder(name) {
  const folder = join(ROOT, '.cache', name);
  mkdirSync(folder, { recursive: true });
  return folder;
}
