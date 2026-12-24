/** What a folder has to be like to be published: docs/architecture.md 8, and what the publishing takes. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, relative } from 'node:path';
import { ROOT } from './paths.mjs';

const MIB = 1 << 20;
export const LIMITS = { filesInGroup: 256, group: 64 * MIB, file: 32 * MIB, whole: 45_000_000, dataAddresses: 8 };
export const SERVED = new Set(['html', 'css', 'js', 'mjs', 'json', 'svg', 'png', 'jpg', 'webp', 'gif', 'woff2', 'mp3', 'ogg', 'wav', 'wasm', 'txt']);
const REFUSED = 'bin|glb|gltf|ktx2|dat|data|buf|m4a|gz|br|zip|hdr|exr|avif|heic|map';
const CODE = new Set(['html', 'css', 'js', 'mjs', 'svg', 'json']);
const SCRIPT = new Set(['js', 'mjs', 'html']);
/** Names of languages, never asked for. */
const NAMESPACE = /^https?:\/\/(www\.)?w3\.org\//;

/** Each finds what is wrong in the text of a file. `says` gets the match. `skip` tells harmless ones. */
const RULES = [
  { find: /\b(?:https?|wss?):\/\/[^\s"'`)<>\\]+/g, says: ([address]) => `asks another host: ${address.slice(0, 80)}`, skip: ([address]) => NAMESPACE.test(address) || /^\w+:\/\/\$?\{?$/.test(address) },
  { in: 'script', find: /(?<![\w$.#])(?:(?:window|globalThis|self)\.)?(alert|confirm|prompt)\s*\(/g, says: ([, name]) => `${name}() is blocked by the viewer`, skip: isDefinition },
  { in: 'script', find: /\b(?:window|globalThis|self)\.open\s*\(/g, says: () => 'window.open() is blocked by the viewer' },
  { in: 'script', find: /\bserviceWorker\b/g, says: () => 'service workers are blocked by the viewer' },
  { find: new RegExp(`(?:["'\`}]|url\\()([\\w./-]*\\.(?:${REFUSED}))(?:["'\`)?#])`, 'gi'), says: ([, name]) => `names a file the viewer refuses: ${name}` },
  { find: /data:(?:image\/(?:avif|heic)|audio\/(?:mp4|x-m4a|m4a))/g, says: ([type]) => `${type} is refused by the viewer` },
  { find: /sourceMappingURL=(?!data:)[^\s*]+/g, says: ([text]) => `${text}: maps are not published` },
];

/** `prompt(what) { … }` in a class or an object, and `function prompt(…)`, are our own. */
function isDefinition(match, text) {
  if (/\b(function|get|set)\s*$/.test(text.slice(Math.max(0, match.index - 12), match.index))) return true;
  let depth = 0;
  for (let i = match.index + match[0].length - 1; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return /^\s*\{/.test(text.slice(i + 1, i + 40));
  }
  return false;
}

export function filesIn(folder, below = '') {
  return readdirSync(join(folder, below), { withFileTypes: true }).toSorted((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((entry) => (entry.isDirectory() ? filesIn(folder, join(below, entry.name)) : [{ path: join(below, entry.name), bytes: statSync(join(folder, below, entry.name)).size }]));
}

/** Everything that is wrong, each with the file, and the line where there is one. */
export function checkFolder(folder) {
  const files = filesIn(folder);
  const names = new Set(files.map(({ path }) => path));
  const problems = [];
  let addresses = 0;
  const topFolders = [...new Set(files.map(({ path }) => path.split('/')).filter(({ length }) => length > 1).map(([first]) => first))].join('|') || '-';
  const absolute = new RegExp(`["'\`(]/(?:${topFolders})/[^"'\`)]*|(?:src|href)=["']/[^"']*`, 'g');

  for (const { path, bytes } of files) {
    const type = extname(path).slice(1);
    if (!SERVED.has(type)) problems.push(`${path}: ${type ? `.${type}` : 'a file without an ending'} is not served`);
    if (bytes > LIMITS.file) problems.push(`${path}: ${(bytes / MIB).toFixed(1)} MiB, more than ${LIMITS.file / MIB}`);
    if (bytes === 0) problems.push(`${path}: is empty`);
    if (!CODE.has(type)) continue;
    const text = readFileSync(join(folder, path), 'utf8');
    const report = (match, words) => problems.push(`${path}:${placeOf(text, match.index)}: ${words}${sourceOf(match[0])}`);
    for (const rule of RULES) {
      if (rule.in === 'script' && !SCRIPT.has(type)) continue;
      for (const match of text.matchAll(rule.find)) if (!rule.skip?.(match, text)) report(match, rule.says(match));
    }
    for (const match of text.matchAll(absolute)) report(match, `the address has to be relative: ${match[0].slice(1, 80)}`);
    // An empty icon is `data:,`; it keeps the browser from asking for one.
    addresses += [...text.matchAll(/\bdata:[a-z]+\/[a-z0-9.+-]+[;,]/g)].length;
    if (type !== 'html' && type !== 'css') continue;
    for (const match of text.matchAll(/(?:\b(?:src|href)=["']|url\(["']?)([^"')#?]+)/g)) {
      if (/^(?:[a-z]+:|\/|#|%23)/i.test(match[1])) continue;
      if (!names.has(normalize(join(dirname(path), match[1])))) report(match, `there is no ${match[1]}`);
    }
  }
  if (addresses > LIMITS.dataAddresses) problems.push(`${addresses} data: addresses, more than a handful (${LIMITS.dataAddresses}): files should stay files`);
  const whole = files.reduce((sum, { bytes }) => sum + bytes, 0);
  if (whole > LIMITS.whole) problems.push(`${(whole / 1e6).toFixed(1)} MB in all, more than the ${LIMITS.whole / 1e6} of docs/style.md 1.8`);
  problems.push(...checkIndex(names.has('index.html') ? readFileSync(join(folder, 'index.html'), 'utf8') : null));
  return { files, whole, problems };
}

function checkIndex(html) {
  if (html === null) return ['index.html: is missing'];
  const problems = [];
  if (!/^<!doctype html>/i.test(html)) problems.push('index.html:1: has to begin with <!DOCTYPE html>');
  const title = /<title>([^<]*)<\/title>\s*/i.exec(html);
  if (!title?.[1].trim()) problems.push('index.html: has no <title>');
  else if (!/^<meta\s+name="claude:search"\s+content="[^"]{20,}"/.test(html.slice(title.index + title[0].length))) {
    problems.push(`index.html:${placeOf(html, title.index)}: right after the title belongs <meta name="claude:search" content="…">`);
  }
  return problems;
}

/** Line, and column if the line is one of those a build makes. */
function placeOf(text, index) {
  const start = text.lastIndexOf('\n', index - 1) + 1;
  const line = text.slice(0, index).split('\n').length;
  return index - start > 200 ? `${line}:${index - start + 1}` : String(line);
}

/** Where the same words stand in our own source: a line of a built file says little. */
function sourceOf(words) {
  const wanted = words.replace(/^(?:url\(|["'`(/}])/, '').replace(/["'`)?#]$/, '').trim();
  for (const { path } of filesIn(join(ROOT, 'src'))) {
    if (!/\.(tsx?|css|json|js)$/.test(path)) continue;
    const text = readFileSync(join(ROOT, 'src', path), 'utf8');
    const at = text.indexOf(wanted);
    if (at >= 0) return `, see src/${path}:${placeOf(text, at)}`;
  }
  return '';
}

/** As few groups as possible that one call takes. index.html is in the first. */
export function groupsOf(files) {
  const groups = [];
  const isIndex = ({ path }) => path === 'index.html';
  for (const file of files.toSorted((a, b) => Number(isIndex(b)) - Number(isIndex(a)) || b.bytes - a.bytes)) {
    let group = groups.find(({ list, bytes }) => list.length < LIMITS.filesInGroup && bytes + file.bytes <= LIMITS.group);
    if (!group) groups.push((group = { list: [], bytes: 0 }));
    group.list.push(file);
    group.bytes += file.bytes;
  }
  return groups;
}

/** What is in each file, as sixteen letters. Kept for the build that is live, so that the next one sends only what is new. */
export const printsOf = (folder, files) => Object.fromEntries(files.map(({ path }) => [path, createHash('sha256').update(readFileSync(join(folder, path))).digest('hex').slice(0, 16)]));

/** What has to be sent, and what nobody needs any more. */
export function changesSince(live, prints) {
  return {
    changed: Object.keys(prints).filter((path) => live[path] !== prints[path]),
    gone: Object.keys(live).filter((path) => !(path in prints)),
  };
}

export const nameFrom = (folder) => relative(process.cwd(), folder) || '.';
