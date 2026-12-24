/**
 * At most two rendering processes at a time on this machine, whatever worktree they belong to.
 *
 *   const release = await takeSlot('shot bench/harness.html');
 *   node tools/lib/lock.mjs <command> [arguments…]     run any other renderer inside a slot
 *
 * Everybody puts a numbered ticket into one folder. The lowest two living tickets render, the
 * others wait their turn. Tickets have names nobody uses again, so clearing away the ticket of a
 * crashed process can never hit somebody else's.
 *
 * `RENDER_FIRST=1` stands in front of everybody who only waits. It is for the one job others are
 * waiting for, and the lead says whose that is.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SLOTS = 2;
const POLL_MS = 250;
const SAY_EVERY_MS = 15_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** When a process started, in clock ticks since boot, so a reused process number isn't mistaken for its old owner. */
function startOf(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    // The name of the program may hold spaces and brackets, so count from behind it.
    const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    return fields[0] === 'Z' ? null : fields[19];
  } catch {
    return null;
  }
}

function alive({ pid, start }) {
  if (start !== null) return startOf(pid) === start;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

/** All living tickets, lowest first. Clears away the dead ones. */
function living(dir) {
  const tickets = [];
  for (const name of readdirSync(dir).filter((entry) => entry.endsWith('.ticket')).sort()) {
    try {
      const owner = JSON.parse(readFileSync(join(dir, name), 'utf8'));
      if (alive(owner)) tickets.push({ name, ...owner });
      else rmSync(join(dir, name), { force: true });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error; // Its owner finished between the two calls.
    }
  }
  return tickets;
}

/**
 * Draws the next ticket. A ticket counts once it is the highest there is: whoever comes later draws
 * a higher one, so nobody can push in front of a process that already renders. Whoever may go first
 * takes the number of the last one that renders and a letter behind it: after those two, before the rest.
 */
function draw(dir, what, first) {
  const owner = JSON.stringify({ pid: process.pid, start: startOf(process.pid), what, where: process.cwd(), since: Date.now() });
  const mark = `${process.pid}-${randomBytes(4).toString('hex')}.ticket`;
  const put = (name) => {
    // Written aside and renamed, so nobody ever reads half a ticket.
    const draft = join(dir, `${name}.draft`);
    writeFileSync(draft, owner);
    renameSync(draft, join(dir, name));
    return name;
  };
  const inside = first ? living(dir)[SLOTS - 1] : undefined;
  if (inside !== undefined) return put(`${inside.name.slice(0, 9)}z-${mark}`);
  for (;;) {
    const highest = Number.parseInt(living(dir).at(-1)?.name ?? '0', 10);
    const name = put(`${String(highest + 1).padStart(9, '0')}-${mark}`);
    if (living(dir).at(-1)?.name === name) return name;
    rmSync(join(dir, name), { force: true });
  }
}

/** Waits for a free slot. Returns the function that gives it back; leaving the process does as well. */
export async function takeSlot(what, dir = process.env.GAN_LOCK_DIR || '/tmp/gan-render-lock') {
  mkdirSync(dir, { recursive: true });
  const mine = draw(dir, what, process.env.RENDER_FIRST === '1');
  const release = () => {
    rmSync(join(dir, mine), { force: true });
    process.off('exit', release);
  };
  process.on('exit', release);
  // Without a handler these end the process without the `exit` event.
  for (const [signal, number] of [['SIGINT', 2], ['SIGTERM', 15], ['SIGHUP', 1]]) {
    process.once(signal, () => process.exit(128 + number));
  }

  const began = Date.now();
  let said = -Infinity;
  for (;;) {
    const ahead = living(dir).filter(({ name }) => name < mine);
    if (ahead.length < SLOTS) break;
    if (Date.now() - said >= SAY_EVERY_MS) {
      said = Date.now();
      const holders = ahead.slice(0, SLOTS)
        .map(({ pid, what: doing, since }) => `${pid} (${doing}, ${Math.round((Date.now() - since) / 1000)} s)`);
      const queue = ahead.length > SLOTS ? `, ${ahead.length - SLOTS} more before me` : '';
      console.error(`Waiting ${Math.round((Date.now() - began) / 1000)} s for a render slot, taken by ${holders.join(' and ')}${queue}`);
    }
    await sleep(POLL_MS);
  }
  if (said > 0) console.error(`Got a render slot after ${Math.round((Date.now() - began) / 1000)} s`);
  return release;
}

const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2);
  if (command === undefined) {
    console.error('Usage: node tools/lib/lock.mjs <command> [arguments…]');
    process.exit(2);
  }
  await takeSlot([command, ...args].join(' ').slice(0, 80));
  const child = spawn(command, args, { stdio: 'inherit' });
  process.on('exit', () => child.kill());
  child.on('error', (error) => {
    console.error(error.message);
    process.exit(127);
  });
  child.on('exit', (code) => process.exit(code ?? 1));
}
