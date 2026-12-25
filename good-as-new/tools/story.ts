/**
 * The slice in words, with people in it.
 *
 *     node tools/story.ts <file> new [seed]          a new game, kept in this file
 *     node tools/story.ts <file> "ask Sabri; wait"   a line, or several with semicolons
 *     node tools/story.ts <file> back                sit down again tomorrow
 *     node tools/story.ts <file> read                everything so far
 *     node tools/story.ts curve [seed]               what is new, funny and quiet, minute by minute
 *
 * Besides everything the shop in words understands: wait · look around · look at Hayri Bey · go out ·
 * walk further · run after them · go back in · pull the chain · take the notebook · ask Sabri ·
 * knock (or shout, in the dark) · take the lid · nod.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Stage } from './story/stage.ts';

const [file, line, seed] = process.argv.slice(2);
if (file === undefined || line === undefined && file !== 'curve') {
  console.log(readFileSync(new URL(import.meta.url), 'utf8').split('*/')[0]!.replace(/^\/\*\*\n|^ \* ?/gm, ''));
} else if (file === 'curve') {
  const { curve } = await import('./story/curve.ts');
  console.log(curve(Number(line ?? 2)));
} else if (line === 'new') {
  const stage = new Stage(Number(seed ?? Math.floor(Math.random() * 1000)));
  console.log(`${stage.begin()}\n${stage.status()}`);
  writeFileSync(file, stage.save());
} else if (!existsSync(file)) {
  console.log(`There is no game in ${file}. (node tools/story.ts ${file} new)`);
} else {
  const stage = Stage.load(readFileSync(file, 'utf8'));
  if (line === 'read') console.log(stage.shop.transcript());
  else {
    console.log(line === 'back' ? stage.wakes() : stage.do(line!));
    writeFileSync(file, stage.save());
  }
}
