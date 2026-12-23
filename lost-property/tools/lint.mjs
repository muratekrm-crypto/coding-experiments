#!/usr/bin/env node
/**
 * Checks texts, colours and code against the rules of docs/engine.md. Exit code 1 if something is wrong.
 *   node tools/lint.mjs                       everything
 *   node tools/lint.mjs strings colours       only these parts: strings colours code story
 *   node tools/lint.mjs --config file.json    default tools/lint.config.json: { "forbidden": ["word"], "allow": { "c01.letter": ["quotes"] } }
 *   node tools/lint.mjs --root folder         another folder of the same shape
 */
import fs from 'node:fs';
import path from 'node:path';
import { root as here } from './lib/files.mjs';
import { command, parse, Problem, started } from './lib/args.mjs';
import { lintStrings } from './lint/strings.mjs';
import { lintColours } from './lint/colours.mjs';
import { lintCode } from './lint/code.mjs';
import { lintStory } from './lint/story.mjs';

const PARTS = { strings: lintStrings, colours: lintColours, code: lintCode, story: lintStory };

export async function lint(root = here, { parts = Object.keys(PARTS), config = {} } = {}) {
  const out = {}; for (const p of parts) out[p] = await PARTS[p](root, config); return out;
}

if (started(import.meta)) await command(async () => {
  const { words, opt } = parse(process.argv.slice(2), { config: 1, root: 1 }), wrong = words.find(w => !PARTS[w]); if (wrong) throw new Problem(`There is no part "${wrong}". Parts: ${Object.keys(PARTS).join(', ')}`);
  const file = path.resolve(opt.config ?? path.join(here, 'tools/lint.config.json')); let config = {};
  if (fs.existsSync(file)) { try { config = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Problem(`${file} is not valid JSON: ${e.message}`); } } else if (opt.config) throw new Problem(`There is no file ${file}`);
  const result = await lint(path.resolve(opt.root ?? here), { parts: words.length ? words : undefined, config }); let n = 0;
  for (const [part, { bad, warn = [], note }] of Object.entries(result)) {
    n += bad.length; console.log(`${bad.length ? 'WRONG' : 'ok   '} ${part}${note ? ` (${note})` : ''}`);
    for (const p of [...bad, ...warn]) console.log(`  ${p.warn ? 'note: ' : ''}${p.file}${p.at ? `:${p.at}` : ''}  ${p.text}`);
  }
  console.log(n ? `${n} problem${n > 1 ? 's' : ''}` : 'Nothing wrong.'); return n ? 1 : 0;
});
