/**
 * Is it as loud as style.md 4.2 wants it, wherever one stands and however full it is? And are our own hands still the
 * nearest and clearest thing?
 *
 *     node tools/balance.mjs            four places, three crowds, half a minute each, and the songs of the radio
 *     node tools/balance.mjs normal     only this crowd
 *
 * First table: LUFS at the ear of the single sounds of each kind, the usual one and the loudest twentieth. Nothing that
 * others do may be louder than its kind allows. Second table: by how many decibels a sound of our own stands above
 * everything else, in the third of an octave in which it stands out best. Under 6 dB one has to listen for it; our feet
 * may do with 3, because one knows when they come down.
 * Rendered with the sound chain of the game and its usual volumes. Ends with 1 if something is out of order.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame } from './lib/browser.mjs';
import { ROOT } from './lib/paths.mjs';
import { importGame } from './lib/sim.mjs';
import { findSoundPython } from './lib/sounds.mjs';

const SECONDS = 30;
/** What our own hands do most, and one sound of the till that nobody may miss. */
const OWN = ['coin', 'coin_tray', 'scan', 'take_tin', 'take_card', 'pour_tin', 'pour_card', 'step_wood'];
const SONGS = ['small-change', 'low-tide-bossa', 'cash-up'];

const python = findSoundPython();
if (!python) {
  console.error('Needs FFmpeg and Python with NumPy, SciPy and Pillow: see art/README.md.');
  process.exit(2);
}
const { CROWDS, PLACES, playScene, sounds, volumeCurve, DEFAULT_SETTINGS, ownStepsLift } = await importGame('tests/audio/lab.ts', 'src/audio/table.ts', 'src/audio/mixer.ts', 'src/settings.ts', 'src/audio/map/walking.ts');
const wanted = process.argv.slice(2);
const crowds = Object.keys(CROWDS).filter((name) => wanted.length === 0 || wanted.includes(name));

mkdirSync(join(ROOT, '.shots'), { recursive: true });
const folder = mkdtempSync(join(ROOT, '.shots/balance-'));
const [x, z, heading] = PLACES.counter;
const ear = { x, y: 1.62, z, heading };
const usually = 20 * Math.log10(volumeCurve(DEFAULT_SETTINGS.volumeMusic));

const parts = [
  ...crowds.flatMap((crowd) => Object.keys(PLACES).map((place) => ({ name: `${crowd} ${place}`, seconds: SECONDS, script: () => playScene({ ...CROWDS[crowd], place, seconds: SECONDS }).ears.script }))),
  ...SONGS.map((song) => ({
    name: `song ${song}`, seconds: SECONDS,
    script: () => [{ time: 0, ear, radio: { x: 6.6, y: 1.1, z: -1.4 }, song: { url: `audio/music/${song}.mp3`, from: 20, db: usually } }],
  })),
  // Four of each, a second apart: every take is a little different.
  ...OWN.map((id) => ({ name: `own ${id}`, seconds: 5, script: () => [0, 1, 2, 3].map((time) => ({ time, ear, id, options: {} })) })),
];

const game = await openGame({ query: { test: 1, preset: 'slice', blind: 1 } });
try {
  const list = [];
  for (const [i, { name, seconds, script }] of parts.entries()) {
    const { rate, channels, diary } = await game.page.evaluate(([steps, length]) => window.__sc.renderSounds(steps, length), [script(), seconds]);
    // As full as the shop is at the end of the scene that has just been played.
    const lift = name.startsWith('own') || name.startsWith('song') ? 0 : ownStepsLift();
    channels.forEach((text, side) => writeFileSync(join(folder, `${i}.${side}.f32`), Buffer.from(text, 'base64')));
    list.push({ name, rate, seconds, lift, diary: diary.filter(({ not, why }) => !not && !why.startsWith('loop')).map(({ id, db }) => [id, db]) });
  }
  writeFileSync(join(folder, 'parts.json'), JSON.stringify({ parts: list, kinds: Object.fromEntries(Object.entries(sounds).map(([id, { kind, lufs }]) => [id, [kind, lufs]])) }));
  const { status } = spawnSync(python, ['-I', join(ROOT, 'art/sound/balance.py'), folder], { stdio: 'inherit' });
  process.exitCode = status ?? 1;
} finally {
  await game.close();
  rmSync(folder, { recursive: true, force: true });
}
