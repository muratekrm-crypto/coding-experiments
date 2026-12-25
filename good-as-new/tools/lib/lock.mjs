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
 *
 * Whoever plays by hand can't wait ten minutes for every step. `borrowSlot` lets one of the two stand
 * still for those seconds, so there are still never more than two at work.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, linkSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holdStill, offspring } from './still.mjs';

export const SLOTS = 2;
const PLACE = process.env.GAN_LOCK_DIR || '/tmp/gan-render-lock';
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

/** A ticket, whose it is, what for, and since when. Written aside and renamed, so nobody ever reads half a one. */
function write(dir, name, what) {
  const draft = join(dir, `${name}.draft`);
  writeFileSync(draft, JSON.stringify({ pid: process.pid, start: startOf(process.pid), what, where: process.cwd(), since: Date.now() }));
  renameSync(draft, join(dir, name));
  return name;
}

/**
 * Draws the next ticket. A ticket counts once it is the highest there is: whoever comes later draws
 * a higher one, so nobody can push in front of a process that already renders. Whoever may go first
 * takes the number of the last one that renders and a letter behind it: after those two, before the rest.
 */
function draw(dir, what, first, slots) {
  const mark = `${process.pid}-${randomBytes(4).toString('hex')}.ticket`;
  const put = (name) => write(dir, name, what);
  const inside = first ? living(dir)[slots - 1] : undefined;
  if (inside !== undefined) return put(`${inside.name.slice(0, 9)}z-${mark}`);
  for (;;) {
    const highest = Number.parseInt(living(dir).at(-1)?.name ?? '0', 10);
    const name = put(`${String(highest + 1).padStart(9, '0')}-${mark}`);
    if (living(dir).at(-1)?.name === name) return name;
    rmSync(join(dir, name), { force: true });
  }
}

/** What has to be put right when the process ends, however it ends. */
const loose = new Set();
let listening = false;

/** Runs `undo` when it is called or when the process ends, once. */
function untilTheEnd(undo) {
  if (!listening) {
    listening = true;
    process.on('exit', () => { for (const one of [...loose].reverse()) one(); });
    // Without a handler these end the process without the `exit` event.
    for (const [signal, number] of [['SIGINT', 2], ['SIGTERM', 15], ['SIGHUP', 1]]) {
      process.once(signal, () => process.exit(128 + number));
    }
  }
  const once = () => {
    if (loose.delete(once)) undo();
  };
  loose.add(once);
  return once;
}

/**
 * Puts this process's name on something only one may do at a time. Returns the function that takes it
 * off again, or null when somebody who still lives has it. Whoever crashed holds nothing.
 */
export function claim(path) {
  const draft = `${path}.${process.pid}-${randomBytes(4).toString('hex')}`;
  writeFileSync(draft, JSON.stringify({ pid: process.pid, start: startOf(process.pid) }));
  try {
    for (;;) {
      try {
        linkSync(draft, path);
        return untilTheEnd(() => rmSync(path, { force: true }));
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }
      try {
        if (alive(JSON.parse(readFileSync(path, 'utf8')))) return null;
        rmSync(path, { force: true });
      } catch (error) {
        if (error.code !== 'ENOENT') throw error; // Taken off between the two calls.
      }
    }
  } finally {
    rmSync(draft, { force: true });
  }
}

/** Waits for a free slot. Returns the function that gives it back; leaving the process does as well. */
export async function takeSlot(what, dir = PLACE, slots = SLOTS, { first = process.env.RENDER_FIRST === '1', sayEvery = SAY_EVERY_MS, called = 'a render slot' } = {}) {
  mkdirSync(dir, { recursive: true });
  const mine = draw(dir, what, first, slots);
  const release = untilTheEnd(() => rmSync(join(dir, mine), { force: true }));

  const began = Date.now();
  let said = sayEvery === Infinity ? Infinity : -Infinity;
  for (;;) {
    const ahead = living(dir).filter(({ name }) => name < mine);
    if (ahead.length < slots) break;
    if (Date.now() - said >= sayEvery) {
      said = Date.now();
      const holders = ahead.slice(0, slots)
        .map(({ pid, what: doing, since }) => `${pid} (${doing}, ${Math.round((Date.now() - since) / 1000)} s)`);
      const queue = ahead.length > slots ? `, ${ahead.length - slots} more before me` : '';
      console.error(`Waiting ${Math.round((Date.now() - began) / 1000)} s for ${called}, taken by ${holders.join(' and ')}${queue}`);
    }
    await sleep(POLL_MS);
  }
  // Whoever waits wants to know for how long somebody has been at work, and not for how long they have waited.
  write(dir, mine, what);
  if (said > 0 && said < Infinity) console.error(`Got ${called} after ${Math.round((Date.now() - began) / 1000)} s`);
  return release;
}

/** Browsers that take no pictures, at a time. Each needs more than a gigabyte with its program, and a machine that has none left ends one of them, whosever it is. */
const BLIND = 4;

/** A place for a play that takes no pictures. They have a queue of their own and never wait for those who draw. */
export const takeBlindPlace = (what) =>
  takeSlot(what, process.env.GAN_BLIND_DIR || '/tmp/gan-blind-lock', BLIND, { called: 'a place among the blind plays' });

/**
 * A slot for a few seconds, at once. If both are taken, everything that whoever got theirs last has
 * started stands still until this one is given back: the browser, or Blender, which do all the work.
 * They themselves go on. A shell takes a command that stands still for one that has ended (exit 147).
 * One at a time borrows, or two of them would lean on the same.
 */
export async function borrowSlot(what, dir = PLACE) {
  const turn = await takeSlot(what, join(dir, 'borrowers'), 1);
  const mine = draw(dir, what, true, SLOTS);
  const release = untilTheEnd(() => rmSync(join(dir, mine), { force: true }));
  const ahead = living(dir).filter(({ name }) => name < mine);
  const goOn = ahead.length < SLOTS ? () => {} : untilTheEnd(holdStill(offspring(ahead[SLOTS - 1].pid)));
  return () => {
    goOn();
    release();
    turn();
  };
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
