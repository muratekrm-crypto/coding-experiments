#!/usr/bin/env node
/**
 * How different are two pictures?
 *   node tools/compare.mjs a.png b.png [--out difference.png] [--max 0.5]      --max: exit code 1 if more than this many percent of the pixels changed
 * How clearly can an area be read? For one picture or for the same area under two lamps.
 *   node tools/compare.mjs high.png low.png --contrast x y w h [--line 4.5]    --line: distance of the engraving lines in px of the picture
 */
import path from 'node:path';
import { command, numbers, parse, Problem, started } from './lib/args.mjs';
import { read, write } from './lib/png.mjs';
import { difference, readable } from './lib/measure.mjs';

if (started(import.meta)) await command(async () => {
  const { words, opt } = parse(process.argv.slice(2), { out: 1, max: 1, contrast: 4, line: 1, limit: 1 });
  if (opt.contrast) {
    if (!words.length) throw new Problem('Name one or two pictures.');
    const box = numbers(opt.contrast, '--contrast'), got = words.map(f => readable(read(f), box, Number(opt.line ?? 4.5)));
    got.forEach((r, i) => console.log(`${path.basename(words[i])}: ${r.verdict}   mark ${r.over.toFixed(1)} (area ${r.mark.toFixed(1)}, surface around it ${r.around.toFixed(1)})   light to dark ${r.ratio.toFixed(1)}:1`));
    console.log('mark: below 1.2 not visible, up to 3.5 faint, above clear. A measure is no eye: look at the pictures too.'); return;
  }
  if (words.length !== 2) throw new Problem('Name two pictures: node tools/compare.mjs a.png b.png');
  const d = difference(read(words[0]), read(words[1]), Number(opt.limit ?? 8)), out = path.resolve(opt.out ?? words[1].replace(/\.png$/i, '') + '-difference.png');
  write(out, d.picture); console.log(`changed: ${d.changed.toFixed(3)} % of the pixels   mean ${d.mean.toFixed(2)} %   largest ${d.max.toFixed(0)} %${d.box ? `   within x ${d.box[0]} y ${d.box[1]} w ${d.box[2]} h ${d.box[3]}` : ''}\npicture: ${out}`);
  if (opt.max !== undefined && d.changed > Number(opt.max)) { console.error(`More than ${opt.max} % changed.`); return 1; }
});
