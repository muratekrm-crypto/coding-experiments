/** Somebody sits down at the game and plays it by hand, one line at a time. `node tools/sit.mjs --help` */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageOptions, readArgs, UsageError } from './lib/args.mjs';
import { LineError, readLine } from './lib/line.mjs';
import { borrowSlot } from './lib/lock.mjs';
import { main, openPage } from './lib/page.mjs';
import { makePlayer } from './lib/player.mjs';

const USAGE = `node tools/sit.mjs <folder> open [options]    opens the game. Pictures and everything that was said go into the folder
node tools/sit.mjs <folder> "<line>"          does it with a real mouse and a real keyboard, and takes a picture afterwards
node tools/sit.mjs <folder>                   waits for a line that took longer
node tools/sit.mjs <folder> close

A line, its parts divided by ;
  to 640 360                the pointer goes there, in pixels from the upper left corner
  by -120 0                 the mouse moves by so much
  click [640 360] [right]   press [right]   release [right]
  drag 300 200 500 200      with the button held, through as many places as you like
  key w [1.5]               taps a key, or holds it for so long.  hold shift … let shift
  type Hello                wheel 1  (one notch towards you)
  wait 2                    time passes, in seconds
  look [name]               a picture in between.  strip 8 0.25   eight of them on one sheet, 0.25 s apart
  hear                      what there is to hear, in words
  again                     closes the page and opens it again, like somebody who comes back tomorrow
  blind                     no picture at the end of this line
Behind to, by, drag: "in 0.8" is how many seconds it takes. Between two lines the game stands still.

Options: --page --query --dist <folder> --size 1280x720 --scale --lock grant --full --timeout, as in tools/play.mjs`;

/** Whoever forgets to close it doesn't leave a browser behind for ever. */
const FORGOTTEN_MS = 60 * 60_000;
/** Commands that take longer are cut off in many places. The game goes on with the line meanwhile. */
const PATIENCE_MS = 100_000;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const minutes = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

// ---- The game, in a process of its own ----------------------------------------------------------------

async function keepOpen(folder, options) {
  // Nobody can play who waits ten minutes for every step.
  const session = await openPage(options, 'sit', borrowSlot);
  const player = makePlayer(session, { out: folder, options });
  const { helpers } = player;
  const [width, height] = options.size;
  let pictures = readdirSync(folder).filter((name) => /^\d{3}.*\.png$/.test(name)).length;
  let told = 0;

  const called = (name) => `${String(++pictures).padStart(3, '0')}${name === null ? '' : `-${name.replaceAll(/[^\w-]/g, '')}`}`;
  const picture = async (name = null) => {
    const file = join(folder, `${called(name)}.png`);
    await session.picture(file);
    return file;
  };
  const tasks = {
    to: ({ place, seconds }) => helpers.moveTo(place, seconds),
    by: ({ dx, dy, seconds }) => {
      if (options.lock === 'grant') return helpers.moveBy(dx, dy, seconds);
      const { x, y } = player.at();
      return helpers.moveTo([Math.min(width - 1, Math.max(0, x + dx)), Math.min(height - 1, Math.max(0, y + dy))], seconds);
    },
    click: ({ place, button }) => helpers.click(place ?? undefined, { button }),
    press: ({ button }) => helpers.press(button),
    release: ({ button }) => helpers.release(button),
    drag: ({ points, seconds, button }) => helpers.drag(points, seconds, { button }),
    key: ({ key, seconds }) => helpers.key(key, seconds),
    hold: ({ key }) => helpers.press(key),
    let: ({ key }) => helpers.release(key),
    type: ({ text }) => session.page.keyboard.type(text),
    wheel: ({ notches }) => helpers.wheel(notches * 100),
    wait: ({ seconds }) => helpers.step(seconds),
    look: ({ name }) => picture(name),
    strip: async ({ n, every }) => {
      const name = called('strip');
      await helpers.strip(name, n, every);
      return join(folder, `${name}.png`);
    },
    hear: async () => `You hear: ${await helpers.text()}`,
    again: () => helpers.reload(),
    blind: () => {},
  };

  /** Does a line and says what came of it. */
  async function play(line) {
    const said = [];
    try {
      const steps = readLine(line, options.size);
      for (const step of steps) {
        const answer = await tasks[step.what](step);
        if (typeof answer === 'string') said.push(answer);
      }
      if (!steps.some(({ what }) => what === 'blind') && !['look', 'strip'].includes(steps.at(-1)?.what)) said.push(await picture());
    } catch (error) {
      said.push(error instanceof LineError ? `${error.message}. Nothing of this line has been done.` : `That didn't work: ${error.message}`);
    }
    for (const problem of session.problems.slice(told)) said.push(`The page complains: ${problem}`);
    told = session.problems.length;
    const { x, y } = player.at();
    said.push(`[${minutes(player.played())} of play, the pointer is at ${Math.round(x)} ${Math.round(y)}]`);
    return said.join('\n');
  }

  const write = (text) => appendFileSync(join(folder, 'sit.txt'), `${text}\n`);
  await player.begin();
  const first = await play('look');
  write(first);
  session.rest();

  const socket = join(tmpdir(), `gan-sit-${randomUUID()}.sock`);
  await new Promise((closed) => {
    let forgotten = setTimeout(closed, FORGOTTEN_MS);
    let working = Promise.resolve(first);
    const work = async (line) => {
      clearTimeout(forgotten);
      await session.wake();
      const text = await play(line);
      write(`\n> ${line}\n${text}`);
      session.rest();
      forgotten = setTimeout(closed, FORGOTTEN_MS);
      return text;
    };
    createServer((asked, answer) => {
      asked.setEncoding('utf8');
      let line = '';
      asked.on('data', (chunk) => { line += chunk; });
      asked.on('end', () => {
        if (line === 'close') return void working.then(() => answer.end('Closed.', closed));
        if (line !== '') working = working.then(() => work(line));
        void working.then((text) => answer.end(text));
      });
    }).listen(socket, () => writeFileSync(join(folder, 'sit.json'), JSON.stringify({ pid: process.pid, socket })));
  });
  rmSync(join(folder, 'sit.json'), { force: true });
  rmSync(socket, { force: true });
  await session.close();
  return session;
}

// ---- Whoever plays --------------------------------------------------------------------------------------

/** The game that is open in this folder, or null. */
function open(folder) {
  const file = join(folder, 'sit.json');
  if (!existsSync(file)) return null;
  const { pid, socket } = JSON.parse(readFileSync(file, 'utf8'));
  try {
    process.kill(pid, 0);
    return socket;
  } catch {
    rmSync(file, { force: true });
    return null;
  }
}

function say(socketPath, line) {
  return new Promise((done, failed) => {
    const asking = request({ socketPath, method: 'POST', path: '/' }, (answer) => {
      let text = '';
      answer.setEncoding('utf8');
      answer.on('data', (chunk) => { text += chunk; });
      answer.on('end', () => done(text));
      answer.on('error', failed);
    });
    asking.on('error', failed);
    asking.end(line);
  });
}

/** What it says, or a word that it takes longer than anybody likes to wait. */
async function patiently(folder, promise) {
  const answer = await Promise.race([promise, sleep(PATIENCE_MS).then(() => null)]);
  console.log(answer ?? `Still at it. Ask again for the answer: node tools/sit.mjs ${folder}`);
}

async function start(folder, options) {
  if (open(folder) !== null) throw new UsageError(`A game is open in ${folder} already`);
  mkdirSync(folder, { recursive: true });
  const log = openSync(join(folder, 'sit.log'), 'w');
  const game = spawn(process.execPath, [fileURLToPath(import.meta.url), folder, 'keep-open', ...options], { detached: true, stdio: ['ignore', log, log] });
  let ended = false;
  game.on('exit', () => { ended = true; });
  game.unref();
  while (open(folder) === null) {
    if (ended) throw new Error(`it did not open:\n${readFileSync(join(folder, 'sit.log'), 'utf8').trim()}`);
    await sleep(100);
  }
  return say(open(folder), '');
}

await main(USAGE, async () => {
  const { values, positionals } = readArgs({});
  const [where, line = '', ...more] = positionals;
  if (where === undefined || more.length > 0) throw new UsageError('A folder, and one line in quotation marks');
  const folder = resolve(where);
  if (line === 'keep-open') return keepOpen(folder, { ...pageOptions(values), drawAll: false });
  if (line === 'open') {
    pageOptions(values);
    return void await patiently(where, start(folder, process.argv.slice(2).filter((word) => word !== where && word !== 'open')));
  }
  const socket = open(folder);
  if (socket === null) throw new UsageError(`No game is open in ${where}. First: node tools/sit.mjs ${where} open`);
  await patiently(where, say(socket, line));
});
