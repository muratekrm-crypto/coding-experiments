/** Rules for the code: time and chance come from src/core, words come from strings/, files stay short. */
import fs from 'node:fs';
import path from 'node:path';
import { rel, walk } from '../lib/files.mjs';
import { scan } from './scan.mjs';

export const LINES = 1500;
const CALLS = [['Date.now', 'time comes from src/core/clock.ts'], ['new Date', 'time comes from src/core/clock.ts'], ['setTimeout', 'time comes from src/core/clock.ts'], ['setInterval', 'time comes from src/core/clock.ts'], ['requestAnimationFrame', 'time comes from src/core/clock.ts'], ['Math.random', 'chance comes from a seed: rng() in src/render/kit.ts'], ['alert', 'dialogs of the browser are not allowed'], ['confirm', 'dialogs of the browser are not allowed'], ['prompt', 'dialogs of the browser are not allowed']]
  .map(([n, why]) => [n, new RegExp(['alert', 'confirm', 'prompt'].includes(n) ? `(?:^|[^\\w.$]|\\bwindow\\.)${n}\\(` : n === 'new Date' ? `\\bnew\\s+Date\\b` : `(?<![\\w$])${n.replace('.', '\\s*\\.\\s*')}(?![\\w$])`), why]);
/** Places whose text ends on the screen: a single word is already a word. */
const SINK = /(\b(textContent|innerText|innerHTML|title|placeholder|ariaLabel|alt|raw)\s*[:=]|\b(fillText|strokeText|measureText|createTextNode)\(|setAttribute\(\s*'(?:title|aria-label|alt)'\s*,)\s*$/;
const QUIET = /(\b\w*Error|\bconsole\.\w+|\bwarn|\blog|\bassert\w*|\bfail|\breport\w*|\bdescribe|\bimport|\bfrom)\s*\(?\s*$/;
const LANGUAGE = /(?:^|[\s“"(])(\p{L}[\p{Ll}’']+[,;:]?\s+){1,}\p{L}[\p{Ll}’']+/u;
const NOT_LANGUAGE = [/^\s*[MmLlHhVvCcSsQqTtAaZz][\d\s.,-]/, /#version|\bvoid main\b|\bprecision\b|\bgl_|\buniform\b|\bvec[234]\b|\bfloat\b/, /\d(px|em|%|pt)\b/, /[{};=<>]|=>/, /^[\w-]+(\s+[\w-]+)?:\s*\S/, /\b(sans-serif|serif|monospace|ease|solid|border-box|high-performance|use strict)\b/, /^(pointer|key|mouse)\w+( (pointer|key|mouse)\w+)*$/];

export function readableText(s, before) {
  const t = s.text.replace(/\\n/g, ' ');
  if (SINK.test(before)) return /\p{L}{3,}/u.test(t) && !/^[a-z0-9]+([.:#-][\w-]+)+$/i.test(t);
  if (QUIET.test(before)) return false;
  return LANGUAGE.test(t) && !NOT_LANGUAGE.some(r => r.test(t));
}

/** Members of a union type, 'too wide' | 'too long', are names for the code and not words for the player. */
const inUnion = (s, t) => /(^|[^|])\|\s*$/.test(s.code.slice(Math.max(0, t.start - 40), t.start - 1)) || /^\s*\|([^|]|$)/.test(s.code.slice(t.end + 1, t.end + 40));
/** Not for the player: tables written by a script (names of fonts and their makers) and checks that talk to builders. */
const TABLE = /\.data\.ts$|\/lint\.ts$/;

export function lintCode(root) {
  const bad = [], texts = [], names = new Set(); let files = 0, excused = 0;
  for (const f of ['src', 'demo', 'tools', 'tests'].flatMap(d => walk(path.join(root, d), f => /\.(ts|js|mjs|css|glsl)$/.test(f)))) {
    const name = rel(f, root), src = fs.readFileSync(f, 'utf8'), lines = src.split('\n'), say = (at, text, line = lines[at - 1] ?? '') => { if (/\/[/*]\s*lint: allowed\b.{4,}/.test(line)) excused++; else bad.push({ file: name, at, text }); };
    files++; if (lines.length > LINES) say(lines.length, `${lines.length} lines; at most ${LINES}`, '');
    if (!name.startsWith('src/') || f.endsWith('.css') || f.endsWith('.glsl')) continue;
    const s = scan(src);
    if (!name.startsWith('src/core/')) s.code.split('\n').forEach((l, i) => { for (const [what, re, why] of CALLS) if (re.test(l)) say(i + 1, `${what}: ${why}`); });
    if (!TABLE.test(name)) for (const t of s.strings) { if (inUnion(s, t)) { names.add(t.text); continue; } const from = s.code.lastIndexOf('\n', t.head - 1) + 1, before = s.code.slice(Math.max(from, t.head - 60), t.head - 1); if (readableText(t, before)) texts.push([t.text, () => say(t.line, `words in code belong into strings/: «${t.text.trim().replace(/\s+/g, ' ').slice(0, 60)}»`)]); }
  }
  for (const [text, tell] of texts) if (!names.has(text)) tell();
  return { bad, note: `${files} files${excused ? `, ${excused} lines excused by comment` : ''}` };
}
