#!/usr/bin/env node
/**
 * Plays the game in a real browser, one command per call. The session stays open between the calls.
 *   node tools/play.mjs help
 * As a module: import { open } from '../../tools/play.mjs'; const game = await open({ blind: true }); await game.click(960, 540);
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { buildGame, copyStatic } from './build.mjs';
import { buildDemo } from './lib/demo-page.mjs';
import { COMMANDS } from './lib/commands.mjs';
import { Game } from './lib/game.mjs';
import { alive, root, rel } from './lib/files.mjs';
import { Problem, command, parse, size, started } from './lib/args.mjs';

const HOME = path.join(root, '.play/sessions');
const SPEC = { new: 0, save: 1, at: 1, size: 1, demo: 1, session: 1, blind: 0, framed: 0, fixture: 0, from: 1, minutes: 1, zoom: 4, all: 0 };
const START = { new: 'a new game (this is the default: every session starts with an empty browser)', save: 'file  go on from a saved state', at: 'd03  start at a day or a case', size: 'WxH  size of the window, default 1920x1080', demo: 'name  play demo/<name>.ts instead of the game', blind: 'only what a player can do; developer commands are off', session: 'name  for more than one game at a time; repeat it with every command', from: 'folder  play a finished build, for example dist, instead of building now', framed: 'inside a strict sandboxed frame without storage', fixture: 'the stand-in used to test these tools', minutes: 'n  close by itself after n minutes without a command, default 60' };

/** Puts the page to play into a folder of its own, so that later builds do not disturb a running game. */
async function prepare(site, { demo, from, fixture }) {
  if (from) { if (!fs.existsSync(path.join(from, 'index.html'))) throw new Problem(`There is no index.html in ${from}`); fs.cpSync(from, site, { recursive: true }); return {}; }
  if (demo) { copyStatic(site); await buildDemo(demo, site); return {}; }
  return buildGame({ out: site, fixture });
}

/** Opens a game in this process, for scripted play-throughs. Options: size [w, h], blind, at, save, demo, from, fixture, framed, pictures. */
export async function open(o = {}) {
  const own = path.join(root, '.play/scripts', `${process.pid}-${Math.random().toString(36).slice(2, 8)}`), site = path.join(own, 'site');
  try {
    const all = path.dirname(own); if (fs.existsSync(all)) for (const d of fs.readdirSync(all)) if (!alive(Number(d.split('-')[0]))) fs.rmSync(path.join(all, d), { recursive: true, force: true }); // left by scripts that were killed
    await prepare(site, o);
    const game = await Game.open({ ...o, site, pictures: o.pictures ?? path.join(own, 'pictures') }), close = game.close.bind(game);
    game.close = async () => { await close(); fs.rmSync(own, { recursive: true, force: true }); };
    try { if (o.save) await game.load(o.save); if (o.at) await game.jump(o.at); await game.settle(); } catch (e) { await game.close(); throw e; }
    return game;
  } catch (e) { fs.rmSync(own, { recursive: true, force: true }); throw e; }
}

// ── sessions
const info = name => { try { const i = JSON.parse(fs.readFileSync(path.join(HOME, name, 'session.json'), 'utf8')); return alive(i.pid) ? i : null; } catch { return null; } };
const sessions = () => fs.existsSync(HOME) ? fs.readdirSync(HOME).filter(info) : [];
/** Folders of sessions that ended more than a day ago. */
function tidy() { if (fs.existsSync(HOME)) for (const n of fs.readdirSync(HOME)) { const d = path.join(HOME, n); if (!info(n) && Date.now() - fs.statSync(d).mtimeMs > 864e5) fs.rmSync(d, { recursive: true, force: true }); } }

async function start(opt) {
  const name = opt.session ?? 'main', dir = path.join(HOME, name), file = path.join(dir, 'session.json');
  if (!/^[\w-]{1,40}$/.test(name)) throw new Problem('A session name has letters, digits, - and _ only.');
  if (info(name)) throw new Problem(`A session "${name}" is already open. If it is yours: node tools/play.mjs stop${opt.session ? ` --session ${name}` : ''}. If not, choose another name: start --session some-name`);
  if (opt.save && !fs.existsSync(opt.save)) throw new Problem(`There is no file ${opt.save}`);
  const minutes = Number(opt.minutes ?? 60); if (!(minutes > 0)) throw new Problem('--minutes needs a number above 0.');
  tidy(); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const site = path.join(dir, 'site'), options = { site, size: size(opt.size), blind: !!opt.blind, framed: !!opt.framed, at: opt.at, save: opt.save && path.resolve(opt.save), minutes };
  try { fs.writeFileSync(file, JSON.stringify({ pid: process.pid, options }), { flag: 'wx' }); } catch { throw new Problem(`Somebody else is just starting a session "${name}". Choose another name with --session.`); }
  try {
    const made = await prepare(site, opt); if (made.standIn && !opt.fixture) console.log('src/main.ts does not exist yet: this is the stand-in from tests/play/fixture, not the game.');
    const log = fs.openSync(path.join(dir, 'session.log'), 'w');
    const child = spawn(process.execPath, [path.join(root, 'tools/lib/session.mjs'), dir], { detached: true, stdio: ['ignore', log, log], cwd: root }); let dead = false; child.once('exit', () => { dead = true; }); child.unref();
    for (let t = 0, i; ; t += 100) {
      i = info(name); if (i?.ready) return greet(name, i, opt);
      const failed = path.join(dir, 'failed.txt'); if (fs.existsSync(failed)) throw new Problem(`The game did not start: ${fs.readFileSync(failed, 'utf8')}`);
      if (dead || t > 100000) { if (!dead) child.kill(); throw new Problem(`The game did not start. See ${path.join(dir, 'session.log')}`); }
      await new Promise(r => setTimeout(r, 100));
    }
  } catch (e) { fs.rmSync(file, { force: true }); fs.rmSync(site, { recursive: true, force: true }); throw e; }
}
function greet(name, i, opt) {
  const [w, h] = i.options.size, s = Math.min(w / 1920, h / 1080), dx = (w - 1920 * s) / 2, dy = (h - 1080 * s) / 2, n = v => +v.toFixed(3);
  console.log(`Session "${name}" is open.${opt.session ? ` Add --session ${name} to every command.` : ''}`);
  if (i.options.blind) console.log(`Blind: only what a player can see and do. Switched off: ${Object.keys(COMMANDS).filter(k => COMMANDS[k].dev).join(', ')}, error messages, readable saves.`);
  if (w === 1920 && h === 1080) console.log('Positions are pixels of the picture: 0 0 top left, 1919 1079 bottom right.');
  else console.log(`Positions are always on a stage of 1920 by 1080. From a position (px, py) in the picture: x = (px${n(dx) ? ` - ${n(dx)}` : ''}) × ${n(1 / s)}, y = (py${n(dy) ? ` - ${n(dy)}` : ''}) × ${n(1 / s)}.`);
  print(i.first);
}
function print(r) { if (r.picture) console.log(`picture: ${r.picture}`); for (const l of r.lines ?? []) console.log(l); }

async function send(session, name, words, opt) {
  const open = sessions();
  if (!session && open.length > 1) throw new Problem(`More than one session is open (${open.join(', ')}). Say which one is yours: --session name`);
  session ??= open[0] ?? 'main'; const i = info(session);
  if (!i) throw new Problem(`No session "${session}" is open${open.length ? ` (open: ${open.join(', ')})` : ''}. Sessions close by themselves after an hour of rest. Start one: node tools/play.mjs start`);
  if (!i.ready) throw new Problem(`Session "${session}" is still starting.`);
  let r; try { r = await (await fetch(`http://127.0.0.1:${i.port}/`, { method: 'POST', headers: { authorization: i.token }, body: JSON.stringify({ name, words, opt: { ...opt, cwd: process.cwd() } }), signal: AbortSignal.timeout(120000) })).json(); }
  catch (e) { throw new Problem(e.name === 'TimeoutError' ? `${name} took longer than two minutes. Stop the session and start again.` : `Session "${session}" does not answer (${e.cause?.code ?? e.message}).`); }
  if (r.problem) throw new Problem(r.problem);
  if (r.stopped) for (let n = 0; n < 100 && alive(i.pid); n++) await new Promise(ok => setTimeout(ok, 30));
  if (r.stopped) return ended(session, i, r.stopped);
  print(r);
}
function ended(session, i, { problems, log }) {
  console.log(`Session "${session}" is closed. Its pictures stay in ${rel(path.join(HOME, session, 'pictures'))} until the next start with this name.`);
  if (problems.length) console.log(i.options.blind ? `${problems.length} technical problem${problems.length > 1 ? 's were' : ' was'} written down for the developers: ${rel(log)}` : ['Errors in this session:', ...problems].join('\n  '));
}
const help = () => {
  const list = f => Object.values(COMMANDS).filter(f).map(c => `  ${c.help.padEnd(30)}${c.about}`).join('\n');
  return `node tools/play.mjs <command>\n\n  ${'start [options]'.padEnd(30)}open the game\n${list(c => !c.dev)}\n  ${'stop [--all]'.padEnd(30)}close the session\n  ${'list'.padEnd(30)}open sessions\n\nOptions of start:\n${Object.entries(START).map(([k, v]) => `  --${k} ${v}`).join('\n')}\n\nFor developers, off in a blind session:\n${list(c => c.dev)}`;
};

if (started(import.meta)) await command(async () => {
  const [name, ...rest] = process.argv.slice(2);
  if (!name || name === 'help' || name === '--help') { console.log(help()); return name ? 0 : 2; }
  // Free text may contain anything, so only --session is an option there.
  const free = name === 'type' || name === 'eval', { words, opt } = free ? freeText(rest) : parse(rest, SPEC);
  if (name === 'start') { if (words.length) throw new Problem(`start does not know "${words[0]}". Try: node tools/play.mjs help`); return start(opt); }
  if (name === 'list') { console.log(sessions().map(s => { const i = info(s); return `${s}${i.options.blind ? '  blind' : ''}  ${i.options.size.join('x')}${i.ready ? '' : '  starting'}`; }).join('\n') || 'No session is open.'); return; }
  if (name !== 'stop' && !COMMANDS[name]) throw new Problem(`There is no command "${name}". Try: node tools/play.mjs help`);
  if (name === 'stop' && opt.all) { for (const s of sessions()) await send(s, 'stop', [], {}); return; }
  await send(opt.session, name, words, opt);
});
function freeText(rest) { const i = rest.indexOf('--session'); return i < 0 ? { words: rest, opt: {} } : { words: rest.toSpliced(i, 2), opt: { session: rest[i + 1] } }; }
