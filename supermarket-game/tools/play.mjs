/**
 * Plays the game like a person who sits in front of it, for somebody who can only write: a page stays open, and takes
 * orders in plain words. Real mouse and keyboard events, no commands of the game, nothing told that is not on the
 * screen or to be heard.
 *
 *   node tools/play.mjs start                 opens the page of the present source, with its title, and leaves it open
 *   node tools/play.mjs start --built dist    a finished page instead
 *   node tools/play.mjs start --free          where the browser does not let the game catch the mouse
 *   node tools/play.mjs do "look 30 0; walk ahead 1.5; shot door"
 *   node tools/play.mjs do "film carton 12 0.1 ( click ; wait 1 ); sounds"
 *   node tools/play.mjs help                  all orders
 *   node tools/play.mjs stop
 *
 * Time passes only while an order is carried out. Pictures go to .shots/play/<name>. Several at once with --name.
 * Closes by itself when it has had no orders for an hour. Between pictures it holds no render slot.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { sitDown } from '../tests/game/driver.mjs';
import { ROOT } from './lib/paths.mjs';
import { createPlayer, HELP } from './lib/play.mjs';

const text = { type: 'string' };
const { values, positionals: [what = 'help', ...orders] } = parseArgs({ allowPositionals: true, options: { name: { type: 'string', default: 'play' }, built: text, size: { type: 'string', default: '1280x720' }, seed: { type: 'string', default: '1' }, preset: text, free: { type: 'boolean', default: false } } });
/** Milliseconds without an order until the page closes. */
const IDLE = 3_600_000;
const home = join(ROOT, '.cache/play');
/** Not beside the log: the path of a socket has room for 107 letters, and the folder of a worktree alone takes 90. */
const socketPath = join(tmpdir(), `small-change-${createHash('sha1').update(join(home, values.name)).digest('hex').slice(0, 12)}.sock`);
const log = join(home, `${values.name}.log`);

const ask = (path, body = '') => new Promise((done, failed) => {
  const sent = request({ socketPath, path, method: 'POST' }, async (answer) => {
    let said = '';
    for await (const part of answer) said += part;
    done({ isGood: answer.statusCode === 200, said });
  });
  sent.on('error', failed);
  sent.end(body);
});

if (what === 'help') console.log(HELP);
else if (what === 'serve') await serve();
else if (what === 'start') await start();
else if (what === 'stop') {
  await ask('/stop').catch(() => {});
  console.log('closed');
} else if (what === 'do') {
  const { isGood, said } = await ask('/do', orders.join(' ')).catch(() => ({ isGood: false, said: 'No page is open. First: node tools/play.mjs start' }));
  console.log(said);
  if (!isGood) process.exitCode = 1;
} else throw new Error(`"${what}" is not one of start, do, stop, help`);

async function start() {
  mkdirSync(home, { recursive: true });
  if (await ask('/do', '').then(() => true, () => false)) return void console.log(`"${values.name}" is open already`);
  rmSync(socketPath, { force: true });
  const out = openSync(log, 'w');
  const options = Object.entries(values).flatMap(([name, value]) => (typeof value === 'string' ? [`--${name}`, value] : value ? [`--${name}`] : []));
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), 'serve', ...options], { detached: true, stdio: ['ignore', out, out], cwd: process.cwd() });
  closeSync(out);
  const isOpen = () => existsSync(socketPath) && ask('/do', '').then(() => true, () => false);
  // Opening can take minutes: the page waits for a render slot.
  while (child.exitCode === null && !(await isOpen())) await new Promise((done) => void setTimeout(done, 300));
  if (child.exitCode !== null) throw new Error(`the page did not open:\n${readFileSync(log, 'utf8')}`);
  child.unref();
  console.log(`open: "${values.name}", process ${child.pid}. Now: node tools/play.mjs do "shot"`);
}

async function serve() {
  const [width, height] = values.size.split('x').map(Number);
  const hand = await sitDown({
    lock: values.free ? 'refused' : 'acted', blind: false, width, height, seed: values.seed, click: Boolean(values.preset),
    ...(values.preset ? { preset: values.preset } : { title: true }), ...(values.built && { built: resolve(values.built) }),
  });
  const pictures = join(ROOT, '.shots/play', values.name);
  rmSync(pictures, { recursive: true, force: true });
  const player = createPlayer(hand, pictures);
  await hand.rest();
  let turn = Promise.resolve();
  const close = async () => {
    server.close();
    rmSync(socketPath, { force: true });
    await hand.close();
    process.exit(0);
  };
  let idle = setTimeout(close, IDLE);
  const server = createServer(async (asked, answer) => {
    clearTimeout(idle);
    idle = setTimeout(close, IDLE);
    let body = '';
    for await (const part of asked) body += part;
    if (asked.url === '/stop') {
      answer.end('closed');
      return void close();
    }
    // One after the other, whoever asks.
    turn = turn.then(() => player.play(body)).then((lines) => answer.end(lines.join('\n')), (error) => {
      answer.statusCode = 400;
      answer.end(`did not work: ${error.message}`);
    });
  });
  server.listen(socketPath);
  process.on('SIGTERM', close);
}
