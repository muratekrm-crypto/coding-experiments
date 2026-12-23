/**
 * Runs a command in one of the two render slots of this machine, waiting until one is free:
 *
 *   node tools/slot.mjs -- <command> [arguments]
 *
 * For everything that draws 3D and does not take a slot by itself, such as Blender with Cycles.
 * With `tests` before the two dashes it waits until nobody else runs all tests: `npm test` does that.
 * Ends with the exit code of the command.
 */
import { spawn } from 'node:child_process';
import { constants } from 'node:os';
import { INSIDE, takeSlot } from './lib/slot.mjs';

const words = process.argv.slice(2);
const kind = words[0] === 'tests' ? words.shift() : 'render';
const [separator, command, ...args] = words;
if (separator !== '--' || !command) {
  console.error('Usage: node tools/slot.mjs [tests] -- <command> [arguments]');
  process.exit(2);
}

const slot = await takeSlot([kind === 'tests' ? process.cwd() : command, ...args].join(' '), kind);
// The child keeps the lock open too: if only this process is killed, the slot stays taken until the child is done.
const child = spawn(command, args, { stdio: ['inherit', 'inherit', 'inherit', slot.fd ?? 'ignore'], env: { ...process.env, ...(kind === 'render' && { [INSIDE]: '1' }) } });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));

child.on('error', (error) => {
  console.error(`Cannot start ${command}: ${error.message}`);
  process.exit(127);
});
child.on('exit', (code, signal) => process.exit(signal ? 128 + constants.signals[signal] : code));
