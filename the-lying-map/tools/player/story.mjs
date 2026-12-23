// The contact sheet of a whole session, made from the small pictures kept after every input.
import fs from 'node:fs';
import path from 'node:path';
import { contactSheet } from './picture.mjs';

// Splits words into plain ones and --options. Options that take no value are listed in flags.
export function options(words, known, flags = []) {
  const found = { _: [] };
  for (let i = 0; i < words.length; i++) {
    const name = /^--([a-z]+)$/.exec(words[i])?.[1];
    if (!name) found._.push(words[i]);
    else if (flags.includes(name)) found[name] = true;
    else if (known.includes(name) && i + 1 < words.length) found[name] = words[++i];
    else throw new Error(`unknown or unfinished option ${words[i]}`);
  }
  return found;
}

export function count(text, what, low = 1, high = 1000) {
  const n = Number(text);
  if (text === '' || !Number.isInteger(n) || n < low || n > high) throw new Error(`${what} must be a whole number from ${low} to ${high}`);
  return n;
}

export async function story(dir, words, cwd) {
  const opt = options(words, ['last', 'cols', 'tile'], ['all']);
  if (opt._.length !== 1) throw new Error('usage: story out.png [--last 30] [--all]');
  const out = path.resolve(cwd, opt._[0]);
  let entries = fs.readFileSync(path.join(dir, 'frames.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  if (!opt.all) entries = entries.filter((e) => e.run === entries.at(-1).run);
  entries = entries.filter((e) => fs.existsSync(path.join(dir, e.file)));
  if (!opt.all || opt.last) entries = entries.slice(-count(opt.last ?? '30', '--last'));
  if (!entries.length) throw new Error('nothing has happened yet');
  const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
  const tiles = entries.map((e) => ({
    file: path.join(dir, e.file),
    label: `${e.n}  ${clock(e.at)}  ${e.command}`,
    view: e.view,
    path: e.path,
    pointer: e.pointer && { ...e.pointer, file: path.join(dir, e.pointer.file) },
  }));
  const wide = tiles.length > 12 ? { cols: 6, tile: 320 } : {};
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await contactSheet(out, tiles, {
    cols: opt.cols ? count(opt.cols, '--cols', 1, 40) : wide.cols,
    tile: opt.tile ? count(opt.tile, '--tile', 60, 4000) : wide.tile,
  });
  return out;
}
