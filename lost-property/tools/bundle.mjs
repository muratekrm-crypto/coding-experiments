#!/usr/bin/env node
/**
 * Checks a finished build against the rules of the place where it is published and prints its files as JSON [{ as, path }].
 *   node tools/bundle.mjs [folder]        folder: default dist
 * The list goes to stdout and everything else to stderr, so `node tools/bundle.mjs > files.json` works. Exit code 1 if a rule is broken.
 */
import fs from 'node:fs';
import path from 'node:path';
import { bytes, rel, root, walk } from './lib/files.mjs';
import { command, parse, started } from './lib/args.mjs';

const MB = 1024 * 1024, RULES = { files: 256, one: 32 * MB, all: 64 * MB };
const ARCHIVE = /\.(zip|tar|t?gz|tgz|bz2|xz|7z|rar|zst|br|jar|pdf)$/i, MEDIA = /\.(avif|heic|heif|m4a|aac)$/i;
/** Files that are something else than their name says. */
const MAGIC = [['an archive', b => b.subarray(0, 4).equals(Buffer.from('PK\x03\x04', 'latin1')) || (b[0] === 0x1f && b[1] === 0x8b) || b.subarray(0, 6).toString('latin1') === '7z\xbc\xaf\x27\x1c'], ['AVIF, HEIC or M4A', b => b.toString('latin1', 4, 8) === 'ftyp' && /avif|avis|heic|heix|mif1|M4A/.test(b.toString('latin1', 8, 12))], ['a PDF', b => b.toString('latin1', 0, 5) === '%PDF-']];

export function check(dir) {
  const files = walk(dir), list = files.map(f => ({ as: rel(f, dir), path: f })), bad = [], size = f => fs.statSync(f).size, total = files.reduce((s, f) => s + size(f), 0);
  const index = path.join(dir, 'index.html');
  if (!fs.existsSync(dir)) return { list, total, bad: [`There is no folder ${dir}. Build first: node tools/build.mjs`] };
  if (!fs.existsSync(index)) bad.push('index.html is missing');
  else {
    const html = fs.readFileSync(index, 'utf8');
    if (!html.startsWith('<!DOCTYPE html>')) bad.push('index.html does not begin with <!DOCTYPE html>');
    if (!/<title>[^<]+<\/title>\s*<meta name="claude:search" content="[^"]{40,600}">/.test(html)) bad.push('index.html needs a title and directly after it <meta name="claude:search" content="…"> with 40 to 600 characters');
    if (!/<meta name="viewport"/.test(html)) bad.push('index.html has no viewport meta');
    for (const [, url] of html.matchAll(/\b(?:src|href)="([^"]*)"/g)) {
      if (/^(https?:)?\/\//.test(url)) bad.push(`index.html loads from another host: ${url}`); else if (url.startsWith('/')) bad.push(`index.html uses an absolute address: ${url}`);
      else if (!/^(data:|blob:|#)/.test(url) && !fs.existsSync(path.join(dir, url.split(/[?#]/)[0]))) bad.push(`index.html names a file that is not there: ${url}`);
    }
    if (/__changes|tests\/play\/fixture/.test(html)) bad.push('index.html is the development page');
  }
  if (files.length > RULES.files) bad.push(`${files.length} files; at most ${RULES.files} are allowed`);
  if (total > RULES.all) bad.push(`${bytes(total)} in all; at most ${bytes(RULES.all)} are allowed`);
  for (const f of files) {
    const as = rel(f, dir);
    if (size(f) > RULES.one) bad.push(`${as} has ${bytes(size(f))}; at most ${bytes(RULES.one)} are allowed`);
    if (ARCHIVE.test(as)) bad.push(`${as}: archives and PDFs are not allowed`); else if (MEDIA.test(as)) bad.push(`${as}: this format is not allowed; use png, jpg, webp, mp3, wav, webm or mp4`);
    else { const fd = fs.openSync(f), head = Buffer.alloc(16); fs.readSync(fd, head, 0, 16, 0); fs.closeSync(fd); for (const [what, is] of MAGIC) if (is(head)) bad.push(`${as} is ${what} under another name`); }
    if (/\.map$/.test(as)) bad.push(`${as}: source maps do not belong in the published game`);
    if (/(^|\/)\./.test(as)) bad.push(`${as}: hidden file`);
  }
  return { list, total, bad };
}

if (started(import.meta)) await command(async () => {
  const dir = path.resolve(parse(process.argv.slice(2)).words[0] ?? path.join(root, 'dist')), { list, total, bad } = check(dir);
  if (bad.length) { console.error(`Not ready to publish:\n  ${bad.join('\n  ')}`); return 1; }
  console.error(`Ready: ${list.length} files, ${bytes(total)}.`); console.log(JSON.stringify(list, null, 1));
});
