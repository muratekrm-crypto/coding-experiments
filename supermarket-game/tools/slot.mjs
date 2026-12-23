/**
 * Runs a command in one of the two render slots of this machine, waiting until one is free:
 *
 *   node tools/slot.mjs -- <command> [arguments]
 *
 * For everything that draws 3D and does not take a slot by itself, such as Blender with Cycles.
 * Ends with the exit code of the command.
 */
import { spawn } from 'node:child_process';
import { constants } from 'node:os';
import { INSIDE, takeSlot } from './lib/slot.mjs';

const [separator, command, ...args] = process.argv.slice(2);
if (separator !== '--' || !command) {
  console.error('Usage: node tools/slot.mjs -- <command> [arguments]');
  process.exit(2);
}

const slot = await takeSlot([command, ...args].join(' '));
// The child keeps the lock open too: if only this process is killed, the slot stays taken until the child is done.
const child = spawn(command, args, { stdio: ['inherit', 'inherit', 'inherit', slot.fd ?? 'ignore'], env: { ...process.env, [INSIDE]: '1' } });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));

child.on('error', (error) => {
  console.error(`Cannot start ${command}: ${error.message}`);
  process.exit(127);
});
child.on('exit', (code, signal) => process.exit(signal ? 128 + constants.signals[signal] : code));
