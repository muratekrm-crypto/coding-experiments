/** What a build holds, and what changes at the link when it goes there. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const MB = 1e6;

/** What the place takes in one go, and of one file. */
const MOST = { files: 256, all: 64 * MB, one: 32 * MB };

/** Every file by the name it is served under. */
export function filesOf(folder) {
  const files = {};
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const path = join(entry.parentPath, entry.name);
    const bytes = readFileSync(path);
    files[relative(folder, path).split(sep).join('/')] = { path, size: bytes.length, sum: createHash('sha256').update(bytes).digest('hex').slice(0, 20) };
  }
  return files;
}

export const sizeOf = (files) => Object.values(files).reduce((sum, { size }) => sum + size, 0);

/** `live` is a name and a sum for each file that is there now. */
export function changes(files, live) {
  const names = Object.keys(files).sort();
  return {
    send: names.filter((name) => files[name].sum !== live[name]),
    remove: Object.keys(live).filter((name) => files[name] === undefined).sort(),
  };
}

/** Why the place would refuse it. */
export function refused(files, most = MOST) {
  const count = Object.keys(files).length;
  const all = sizeOf(files);
  return [
    ...(count > most.files ? [`${count} files, and it takes ${most.files}`] : []),
    ...(all > most.all ? [`${(all / MB).toFixed(1)} MB, and it takes ${most.all / MB}`] : []),
    ...Object.entries(files).filter(([, { size }]) => size > most.one).map(([name, { size }]) => `${name} has ${(size / MB).toFixed(1)} MB, and one file may have ${most.one / MB}`),
    ...(files['index.html'] === undefined ? ['There is no index.html'] : []),
  ];
}
