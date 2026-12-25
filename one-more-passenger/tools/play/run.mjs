// Plays the game by mouse and keyboard, from the first look to the hundredth passenger, two scenarios at a time.
//   npm run play                 all of them (about half an hour without a graphics card)
//   npm run play -- rough keep   only these; the comment at the top of each file says what it does and which variables it takes
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from '../shot.mjs';

const ALL = ['start', 'newcomer', 'evening', 'moods', 'bursts', 'keep', 'rough', 'menu', 'act1', 'act2', 'act3', 'tricks', 'act4', 'pushes', 'swipe', 'away', 'album', 'night'];

const asked = process.argv.slice(2);
const wrong = asked.filter((n) => !ALL.includes(n));
if (wrong.length > 0) {
  console.error(`No such scenario: ${wrong.join(', ')}. There are: ${ALL.join(', ')}`);
  process.exit(1);
}

const run = (name) => new Promise((done) => {
  const from = performance.now();
  const child = spawn(process.execPath, [join(ROOT, 'tools/shot.mjs'), '--scenario', join(ROOT, 'tools/play', `${name}.mjs`)], { cwd: ROOT });
  let text = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => (text += d));
  child.on('close', (code) => {
    console.log(`${code === 0 ? 'ok    ' : 'FAILED'} ${name}  ${((performance.now() - from) / 1000).toFixed(0)} s\n${text.trimEnd().replace(/^/gm, '       ')}\n`);
    done(code === 0);
  });
});

const todo = asked.length > 0 ? asked : [...ALL];
const results = [];
await Promise.all([0, 1].map(async () => {
  while (todo.length > 0) results.push(await run(todo.shift()));
}));
const bad = results.filter((ok) => !ok).length;
console.log(bad === 0 ? `All ${results.length} fine.` : `${bad} of ${results.length} failed.`);
process.exitCode = bad === 0 ? 0 : 1;
