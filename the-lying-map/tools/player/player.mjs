#!/usr/bin/env node
// A real browser that stays open between shell commands. See README.md, or: node player.mjs help
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.resolve(process.env.PLAYER_DIR || path.join(os.tmpdir(), 'lying-map-player'));
const RESERVED = ['start', 'list', 'stopall', 'help'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const HELP = `Usage: node player.mjs <name> <command> ...      x and y are picture pixels, 0 0 is the top left corner

  shot [file.png]                       take a picture, print its path
  move x y [--ms 300]                   move the mouse (with --ms it glides)
  click x y [left|right|middle]         dbl x y
  down [left|right|middle]              up [left|right|middle]
  drag x1 y1 x2 y2 [x3 y3 ...]          press, move smoothly, let go
       [--ms 500] [--button right] [--hold]   --hold keeps the button pressed: go on with move, end with up
  wheel dy                              positive scrolls down; one notch is 100
  key <Key>                             press and let go: a, 1, Enter, Escape, Space, ArrowUp, Shift+a ...
  hold <Key>[+<Key>] <ms>               keep keys pressed for a time, e.g. hold w 800, hold w+d 800
  keydown <Key>                         keyup <Key>
  type "text"                           wait <ms>
  cursor on|off                         show or hide the drawn mouse pointer
  strip out.png [--frames 8] [--every 100] [--cols n] [--tile width] [--crop x,y,w,h] -- <command>
                                        run a command and put frames of what happens into one picture
  do "<command>; <command>; ..."        several commands in one go`;

const LEAD_HELP = `For the lead:
  node player.mjs start <name> <url-or-file> [--size 1280x720] [--scale 1] [--fresh] [--lead] [--nap 20]
  node player.mjs list | stopall
  node player.mjs <name> stop | reload | resize WxH | console
  node player.mjs <name> story out.png [--last 30] [--all] [--cols n] [--tile width]
  node player.mjs <name> eval "<js>" [--frame n]      only after start --lead`;

function fail(text) {
  process.stderr.write(`error: ${text}\n`);
  process.exit(1);
}

function readState(name) {
  try {
    return JSON.parse(fs.readFileSync(path.join(BASE, name, 'state.json'), 'utf8'));
  } catch {
    return null;
  }
}

// True only when that process is really our background process for this session.
function alive(name, state) {
  if (!state) return false;
  try {
    const words = fs.readFileSync(`/proc/${state.pid}/cmdline`, 'utf8').split('\0');
    return words.some((w) => w.endsWith('daemon.mjs')) && words.includes(path.join(BASE, name));
  } catch {
    return false;
  }
}

function send(state, words) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      { host: '127.0.0.1', port: state.port, method: 'POST', headers: { 'x-token': state.token } },
      (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (d) => { body += d; });
        response.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch {
            reject(new Error('the session ended'));
          }
        });
      },
    );
    request.on('error', reject);
    request.end(JSON.stringify({ words, cwd: process.cwd() }));
  });
}

function sessionNames() {
  try {
    return fs.readdirSync(BASE).filter((n) => fs.existsSync(path.join(BASE, n, 'state.json')));
  } catch {
    return [];
  }
}

// Ends browser processes that a killed session left behind (they may be asleep). Start times rule out a reused pid.
function sweep(state) {
  for (const [pid, started] of state?.browser ?? []) {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      if (stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19] === started) process.kill(pid, 'SIGKILL');
    } catch { /* already gone */ }
  }
}

async function stop(name) {
  const state = readState(name);
  if (alive(name, state)) {
    await Promise.race([send(state, ['stop']).catch(() => {}), sleep(12000)]);
    for (let i = 0; i < 50 && alive(name, state); i++) await sleep(40);
    if (alive(name, state)) process.kill(state.pid, 'SIGKILL');
    await sleep(20);
  }
  sweep(state);
  fs.rmSync(path.join(BASE, name, 'state.json'), { force: true });
}

// A path becomes http://localhost/<path>, which the background process answers from disk (see there why).
// It serves the project around the page: the nearest folder with .git, or else the page's own folder.
function toUrl(where) {
  if (/^(https?|file):\/\//i.test(where) || where === 'about:blank') return { url: where };
  const [, file, rest] = /^([^?#]*)(.*)$/s.exec(where);
  let full = path.resolve(file);
  if (!fs.existsSync(full)) fail(`no such file: ${full}`);
  if (fs.statSync(full).isDirectory()) full = path.join(full, 'index.html');
  let root = path.dirname(full);
  for (let up = root; up !== path.dirname(up); up = path.dirname(up)) {
    if (fs.existsSync(path.join(up, '.git'))) {
      root = up;
      break;
    }
  }
  return { url: pathToFileURL(full).href.replace('file://', 'http://localhost') + rest, root };
}

async function start(args) {
  const options = { size: '1280x720', scale: '1', nap: '20' };
  const plain = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--fresh' || args[i] === '--lead') options[args[i].slice(2)] = true;
    else if (['--size', '--scale', '--nap'].includes(args[i])) options[args[i].slice(2)] = args[++i];
    else if (args[i].startsWith('--')) fail(`unknown option ${args[i]}`);
    else plain.push(args[i]);
  }
  const [name, where] = plain;
  if (plain.length !== 2) fail('usage: node player.mjs start <name> <url-or-file> [--size 1280x720] [--scale 1] [--fresh] [--lead]');
  if (!/^[A-Za-z0-9][\w.-]*$/.test(name) || RESERVED.includes(name)) fail('this name cannot be used');
  const size = /^(\d+)x(\d+)$/.exec(options.size ?? '');
  if (!size) fail('--size must look like 1280x720');
  if (!(options.scale > 0 && options.scale <= 4)) fail('--scale must be between 0 and 4');
  if (!(options.nap >= 0)) fail('--nap must be a number of seconds');
  const { url, root } = toUrl(where);
  const old = readState(name);
  if (alive(name, old)) fail(`"${name}" is already running; stop it first`);
  sweep(old);

  const dir = path.join(BASE, name);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.rmSync(path.join(dir, 'state.json'), { force: true });
  if (options.fresh) fs.rmSync(path.join(dir, 'profile'), { recursive: true, force: true });
  const settings = { url, root, width: +size[1], height: +size[2], scale: +options.scale, lead: !!options.lead, nap: +options.nap };
  const logFile = path.join(dir, 'daemon.log');
  const log = fs.openSync(logFile, 'w');
  const child = spawn(process.execPath, [path.join(HERE, 'daemon.mjs'), dir, JSON.stringify(settings)], {
    detached: true, stdio: ['ignore', log, log], cwd: dir,
  });
  let ended = false;
  child.on('exit', () => { ended = true; });
  for (const deadline = Date.now() + 60000; ;) {
    await sleep(25);
    if (readState(name)?.ready) break;
    if (ended) fail(`could not start:\n${fs.readFileSync(logFile, 'utf8').slice(-1500)}`);
    if (Date.now() > deadline) {
      child.kill('SIGKILL');
      fail('the browser did not start within a minute');
    }
  }
  child.unref();
  console.log('ok');
}

async function main() {
  const [first, ...rest] = process.argv.slice(2);
  if (!first || first === 'help' || first === '--help') {
    console.log(HELP + (rest.includes('--lead') ? `\n\n${LEAD_HELP}` : ''));
    return;
  }
  if (first === 'start') return start(rest);
  if (first === 'list') {
    for (const name of sessionNames()) {
      const state = readState(name);
      if (!alive(name, state)) continue;
      const about = await send(state, ['about']).catch(() => null);
      console.log(`${name}  pid ${state.pid}  ${about ? about.out : 'not answering'}`);
    }
    return;
  }
  if (first === 'stopall') {
    await Promise.all(sessionNames().map(stop));
    console.log('ok');
    return;
  }
  if (!rest.length) fail('no command; try: node player.mjs help');
  if (rest[0] === 'stop') {
    await stop(first);
    console.log('ok');
    return;
  }
  const state = readState(first);
  if (!alive(first, state)) {
    // A story can still be made after the session has ended.
    if (rest[0] === 'story' && fs.existsSync(path.join(BASE, first, 'frames.jsonl'))) {
      const { story } = await import('./story.mjs');
      console.log(await story(path.join(BASE, first), rest.slice(1), process.cwd()).catch((e) => fail(e.message)));
      return;
    }
    fail(`no running session "${first}"`);
  }
  const answer = await send(state, rest).catch((e) => ({ err: e.message }));
  if (answer.out) console.log(answer.out);
  if (answer.err) fail(answer.err);
}

await main();
process.exit(0);
