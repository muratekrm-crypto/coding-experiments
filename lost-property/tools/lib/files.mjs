import fs from 'node:fs';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '../..');
export const rel = (f, from = root) => path.relative(from, f).split(path.sep).join('/');

/** All files below a folder, sorted, as absolute paths. A missing folder is an empty one. */
export function walk(dir, keep = () => true) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true, recursive: true }).filter(e => e.isFile()).map(e => path.join(e.parentPath, e.name)).filter(keep).sort();
}
export const bytes = n => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`;
/** Is this process still running? One that has ended and only waits to be collected is not. */
export function alive(pid) {
  try { process.kill(pid, 0); } catch { return false; }
  try { return !/\) [ZX] /.test(fs.readFileSync(`/proc/${pid}/stat`, 'latin1')); } catch { return true; }
}
