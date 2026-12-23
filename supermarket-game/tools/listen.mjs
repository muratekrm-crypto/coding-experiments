/**
 * Listens to the shop where nobody can hear it: plays the scenes of tests/audio/lab.ts, renders what the rules make of
 * them, and draws and counts the result.
 *
 *     node tools/listen.mjs                     all scenes → .shots/listen/<scene>.png and .wav, and a table
 *     node tools/listen.mjs busy_door morning   only these
 *     node tools/listen.mjs --times busy_door   also lists every single sound with its time
 *
 * Measured with the sound chain of the game at full volume, without music.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame } from './lib/browser.mjs';
import { ROOT } from './lib/paths.mjs';
import { findSoundPython } from './lib/sounds.mjs';
import { importGame } from './lib/sim.mjs';

const names = process.argv.slice(2).filter((word) => !word.startsWith('--'));
const python = findSoundPython();
if (!python) {
  console.error('Needs FFmpeg and Python with NumPy, SciPy and Pillow: see art/README.md.');
  process.exit(2);
}

const { scenes, playScene, sounds, createHouse } = await importGame('tests/audio/lab.ts', 'src/audio/table.ts', 'src/audio/space.ts');
const house = createHouse((room) => room === 'shop' || room === 'back');
const folder = join(ROOT, '.shots/listen');
mkdirSync(folder, { recursive: true });

const wanted = names.length > 0 ? names : Object.keys(scenes);
const scripts = wanted.map((name) => {
  if (!scenes[name]) throw new Error(`No scene ${name}, only ${Object.keys(scenes).join(', ')}`);
  const { ears } = playScene(scenes[name], () => performance.now());
  return { name, seconds: scenes[name].seconds, script: ears.script, cost: ears.cost };
});

/** What hums is started once and then changes: how loud it is at each tick, in LUFS at the ear. */
function humming(script) {
  const levels = {};
  for (const { ear, loops, doors } of script) {
    for (const { sound, at, db = 0 } of loops ?? []) (levels[sound] ??= []).push(sounds[sound].lufs + db + (at ? 20 * Math.log10(house.hear(ear, at, new Set(doors)).gain) : 0));
  }
  return levels;
}

const game = await openGame({ query: { test: 1, preset: 'slice', blind: 1 } });
try {
  for (const { name, seconds, script, cost } of scripts) {
    const { rate, channels, diary, most } = await game.page.evaluate(([list, length]) => window.__sc.renderSounds(list, length), [script, seconds]);
    const file = join(folder, name);
    channels.forEach((text, i) => writeFileSync(`${file}.${i}.f32`, Buffer.from(text, 'base64')));
    writeFileSync(`${file}.json`, JSON.stringify({ name, rate, diary, humming: humming(script), kinds: Object.fromEntries(Object.entries(sounds).map(([id, { kind, lufs }]) => [id, [kind, lufs]])) }));
    console.log(`\n=== ${name}: ${seconds} s, at most ${most} voices, rules ${(cost.sum / cost.ticks).toFixed(3)} ms a tick (usual ${cost.usual().toFixed(3)}, worst ${cost.worst.toFixed(2)})`);
    const { status } = spawnSync(python, [join(ROOT, 'art/sound/listen.py'), file, ...(process.argv.includes('--times') ? ['--times'] : [])], { stdio: 'inherit' });
    if (status !== 0) process.exitCode = 1;
  }
} finally {
  await game.close();
}
