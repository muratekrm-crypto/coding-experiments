/** Everything the player reads: strings/<language>/*.json. */
import fs from 'node:fs';
import path from 'node:path';
import { rel, walk } from '../lib/files.mjs';
import { NOT_1926 } from './words.mjs';

const word = w => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}(?![\\p{L}\\p{N}])`, 'iu');
const OLD = Object.entries(NOT_1926).map(([w, better]) => [w, word(w), better]);
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u{FE0F}\u{20E3}]/u, FINE = /[©®™↔]/gu;

/** name, what is wrong, test. The name is what `allow` in the config switches off for a key. */
const RULES = [
  ['empty', 'empty', s => !s.trim()],
  ['space', 'space at the beginning or end', s => s.trim() && s !== s.trim()],
  ['double-space', 'two spaces', s => /\S {2,}\S/.test(s)],
  ['quotes', 'straight quotation mark or apostrophe; use “ ” ‘ ’', s => /["'`]/.test(s)],
  ['dash', 'hyphen used as a dash; use – or —', s => /(^|\s)--?(\s|$)|--|\d-\d/.test(s)],
  ['dots', 'three dots; use …', s => /\.\.\./.test(s)],
  ['emoji', 'emoji', s => EMOJI.test(s.replace(FINE, ''))],
  ['placeholder', 'placeholder', s => /\b(TODO|TBD|FIXME|XXX|lorem ipsum)\b/i.test(s)],
];

/** All texts of a file as [key, text]. */
export function* leaves(v, at = '') {
  if (typeof v === 'string') yield [at, v];
  else if (Array.isArray(v)) { if (!v.length) yield [at, '']; for (let i = 0; i < v.length; i++) yield* leaves(v[i], `${at}.${i}`); }
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) yield* leaves(x, at ? `${at}.${k}` : k);
  else yield [at, null];
}

/** Full keys as src/core/strings.ts makes them: a list is one key. */
const keys = (v, at = '') => Object.entries(v).flatMap(([k, x]) => x && typeof x === 'object' && !Array.isArray(x) ? keys(x, `${at}${k}.`) : [at + k]);

/** Keys that appear twice in one object: JSON silently keeps only the last. */
export function twice(text) {
  const out = [], stack = []; let line = 1;
  for (const m of text.matchAll(/"((?:[^"\\]|\\.)*)"(\s*:)?|[{}[\]]|\n/g)) {
    if (m[0] === '\n') line++; else if (m[0] === '{') stack.push(new Set()); else if (m[0] === '[') stack.push(null); else if (m[0] === '}' || m[0] === ']') stack.pop();
    else if (m[2]) { const s = stack.at(-1); if (s?.has(m[1])) out.push([line, m[1]]); s?.add(m[1]); line += m[2].split('\n').length - 1; }
  }
  return out;
}

export function lintStrings(root, { forbidden = [], allow = {} } = {}) {
  const bad = [], banned = forbidden.map(w => [w, word(w)]), home = path.join(root, 'strings'), seen = new Map(); let count = 0;
  for (const f of walk(home)) {
    const name = rel(f, root), say = (key, text) => bad.push({ file: name, at: key, text }), src = fs.readFileSync(f, 'utf8');
    if (!f.endsWith('.json')) { say('', 'only .json files belong here'); continue; }
    let json; try { json = JSON.parse(src); } catch (e) { say('', `not valid JSON: ${e.message}`); continue; }
    if (!json || typeof json !== 'object' || Array.isArray(json)) { say('', 'the file must be an object of keys'); continue; }
    for (const [line, key] of twice(src)) say(line, `the key "${key}" appears twice; only the last one counts`);
    for (const k of keys(json)) { const id = `${path.dirname(name)} ${k}`; if (seen.has(id)) say(k, `this key is also in ${seen.get(id)}`); else seen.set(id, name); }
    for (const [key, text] of leaves(json)) {
      count++; if (text === null) { say(key, 'not a text'); continue; }
      const free = Object.entries(allow).filter(([k]) => key.startsWith(k)).flatMap(([, v]) => v), excerpt = text.length > 70 ? `${text.slice(0, 67)}…` : text;
      for (const [id, what, test] of RULES) if (!free.includes(id) && test(text)) say(key, `${what}: «${excerpt}»`);
      if (!free.includes('words')) for (const [w, re, better] of OLD) if (re.test(text)) say(key, `"${w}" is not a word of 1926 (${better}): «${excerpt}»`);
      if (!free.includes('forbidden')) for (const [, re] of banned) if (re.test(text)) say(key, `forbidden word "${re.exec(text)[0]}": «${excerpt}»`);
    }
  }
  return { bad, note: `${count} texts` };
}
