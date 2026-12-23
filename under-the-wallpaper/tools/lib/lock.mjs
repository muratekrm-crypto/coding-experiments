/**
 * Locks between processes. The kernel keeps them (`flock` from util-linux), tied to an open file: when the owner
 * ends, however it ends, the lock is free again. Nothing has to be cleaned up.
 */
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';

/** A command that locks the file we have open as number 3 and leaves. The lock stays, because our file stays open. */
const COMMAND = 'flock';
const stdioWith = (fd) => ['ignore', 'ignore', 'inherit', fd];

/** The lock as `{ fd, release }`, or null if somebody else has it. A child that inherits `fd` keeps the lock as well. */
export function tryLock(file) {
  const fd = openSync(file, 'a+');
  const { status, error } = spawnSync(COMMAND, ['--nonblock', '3'], { stdio: stdioWith(fd) });
  if (status === 0) return { fd, release: () => closeSync(fd) };
  closeSync(fd);
  if (error) throw new Error(`Cannot lock without the program "${COMMAND}" (package util-linux)`, { cause: error });
  return null;
}

/** Waits for the lock. Those who wait get it in the order in which they came. */
export async function lock(file) {
  const fd = openSync(file, 'a+');
  await new Promise((resolve, reject) => {
    spawn(COMMAND, ['3'], { stdio: stdioWith(fd) })
      .on('error', reject)
      .on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${COMMAND} ended with ${code}`))));
  });
  return { fd, release: () => closeSync(fd) };
}
