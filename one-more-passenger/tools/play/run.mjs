// Plays the game by mouse and keyboard, from the first look to the last passenger and into the night, several scenarios at a time.
//   npm run play                 all of them (an hour and a half without a graphics card)
//   npm run play -- rough keep   only these; the comment at the top of each file says what it does and which variables it takes
//   npm run play -- act3:burst,chain    only these parts of one, whatever is asked for otherwise
// JOBS how many at a time (3), LOGS=dir keeps what each of them says in a file, GAME=/tmp/mine.html plays that page instead of dist/index.html.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT } from '../shot.mjs';

const ALL = ['start', 'newcomer', 'evening', 'moods', 'bursts', 'keep', 'rough', 'menu', 'act1', 'act2', 'act3', 'tricks', 'act4', 'pushes', 'swipe', 'away', 'album', 'night'];
/** The long ones, in pieces that can be played side by side. */
const PIECES = {
  act3: ['first', 'burst,chain,third,apprentice', 'keep', 'legs'],
  act4: ['enter,pier', 'jam,burst,end', 'ten', 'keep', 'keepend', 'jumps'],
  night: ['hand', 'bot', 'sizes'],
};

const asked = process.argv.slice(2);
const wrong = asked.filter((n) => !ALL.includes(n.split(':')[0]));
if (wrong.length > 0) {
  console.error(`No such scenario: ${wrong.join(', ')}. There are: ${ALL.join(', ')}`);
  process.exit(1);
}
const logs = process.env.LOGS && resolve(process.env.LOGS);
if (logs) mkdirSync(logs, { recursive: true });

const run = ({ name, parts }) => new Promise((done) => {
  const from = performance.now();
  const env = { ...process.env, ...(parts && { PARTS: parts }) };
  const child = spawn(process.execPath, [join(ROOT, 'tools/shot.mjs'), '--scenario', join(ROOT, 'tools/play', `${name}.mjs`)], { cwd: ROOT, env });
  const title = parts ? `${name}:${parts}` : name;
  let text = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => {
    text += d;
    if (logs) writeFileSync(join(logs, `${title}.txt`), text);
  });
  child.on('close', (code) => {
    const seconds = (performance.now() - from) / 1000;
    console.log(`${code === 0 ? 'ok    ' : 'FAILED'} ${title}  ${seconds.toFixed(0)} s\n${text.trimEnd().replace(/^/gm, '       ')}\n`);
    done({ title, ok: code === 0, seconds });
  });
});

const todo = (asked.length > 0 ? asked : ALL).flatMap((n) => {
  const [name, parts] = n.split(':');
  if (parts) return [{ name, parts }];
  return PIECES[name] && !process.env.PARTS ? PIECES[name].map((p) => ({ name, parts: p })) : [{ name }];
});
const results = [];
await Promise.all([...Array(Number(process.env.JOBS ?? 3))].map(async () => {
  while (todo.length > 0) results.push(await run(todo.shift()));
}));
for (const r of results) console.log(`${r.ok ? 'ok    ' : 'FAILED'} ${r.title.padEnd(40)} ${r.seconds.toFixed(0).padStart(5)} s`);
const bad = results.filter((r) => !r.ok).length;
console.log(bad === 0 ? `All ${results.length} fine.` : `${bad} of ${results.length} failed.`);
process.exitCode = bad === 0 ? 0 : 1;
