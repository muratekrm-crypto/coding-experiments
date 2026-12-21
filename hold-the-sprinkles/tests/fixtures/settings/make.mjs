// Remakes the settings in this folder from the builds that wrote them. For each
// build below it takes that commit's src/ out of git (git archive, into a scratch
// folder), opens that build's own SettingsStore on an empty store with the
// interface of localStorage, changes a few settings through its set() as its
// settings screen would, and keeps what it wrote under its key.
//
//   node tests/fixtures/settings/make.mjs <scratch dir>        (from hold-the-sprinkles/)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The builds: M1, M2 and M5 exits, the audio mix (M6-10), the last before rebinding (M6-23) and the first after it. */
export const BUILDS = [
  { name: 'm1', commit: 'a6a83baf' },
  { name: 'm2', commit: '58b413e0' },
  { name: 'm5', commit: '9bacd4ed' },
  { name: 'm6-10', commit: '5040ffcf' },
  { name: 'm6-22', commit: '778b73f1' },
  { name: 'm6-23', commit: '1328bbb7' },
];

/** What the player changed: a key that a build does not have is left out by that build's own set(). */
const CHANGES = [
  ['language', 'tr'],
  ['useMode', 'toggle'],
  ['mouseSens', 72],
  ['invertYPad', true],
  ['fov', 95],
  ['shake', 40],
  ['reducedMotion', true],
  ['textScale', 125],
  ['colourBlind', true],
  ['volMaster', 55],
  ['volMusic', 20],
  ['podcast', true],
  ['pauseOnBlur', true],
  // two actions moved, as the input layer stores them from M1 on (an action, its codes)
  ['bindings', { interact: ['key:KeyF', 'pad:b0'], sprint: ['key:ShiftRight', 'pad:b10'] }],
];

const here = resolve(import.meta.dirname);
const project = resolve(here, '../../..');
const scratch = process.argv[2];
if (!scratch) throw new Error('usage: node tests/fixtures/settings/make.mjs <scratch dir>');
for (const b of BUILDS) {
  const src = join(resolve(scratch), 'settings-src', b.commit);
  if (!existsSync(join(src, 'src'))) {
    mkdirSync(src, { recursive: true });
    execFileSync('tar', ['-x', '-C', src], { input: execFileSync('git', ['-C', project, 'archive', b.commit, '--', 'src', 'package.json'], { maxBuffer: 1 << 28 }) });
  }
  const { SettingsStore, SETTINGS_KEY } = await import(pathToFileURL(join(src, 'src/platform/settings.ts')).href);
  const kv = new Map();
  const store = new SettingsStore({ getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => kv.set(k, v) });
  for (const [k, v] of CHANGES) if (k in store.s) store.set(k, v);
  const text = kv.get(SETTINGS_KEY);
  writeFileSync(join(here, `${b.name}.json`), JSON.stringify({ commit: b.commit, key: SETTINGS_KEY, value: text }, null, 1) + '\n');
  console.log(b.name, b.commit, SETTINGS_KEY, text.length);
}
