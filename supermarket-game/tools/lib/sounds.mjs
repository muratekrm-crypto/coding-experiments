/** Measures the sounds as they are shipped, judges them, and finds events nobody hears. Used by tools/loudness.mjs and the tests. */
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.mjs';
import { findPython } from './python.mjs';
import { importGame } from './sim.mjs';

/** Decibels full scale: docs/style.md 4.2. */
const PEAK = -2;
/** Milliseconds until something that one does with the hands is heard. */
const ONSET = 10;
/** Encoding moves the level a little. */
const TOLERANCE = 0.3;
/** How far the last millisecond must lie below the peak, or the end clicks. */
const END = -35;
/** Mean difference of two spectra in decibels: below that two takes are the same one. */
const ALIKE = 0.8;
/** A loop's joint may be at most so many times steeper than the usual steepest place around it. */
const JOINT = 3;
/** Sounds from this kind on are far away and may take their time. */
const SLOW = new Set(['ambience']);
export const LARGEST = 5_000_000;

/** Python with everything art/sound needs, or null. */
export function findSoundPython() {
  const python = findPython();
  const isComplete = (command, args) => spawnSync(command, args, { stdio: 'ignore' }).status === 0;
  return python && isComplete(python, ['-c', 'import scipy, PIL']) && isComplete('ffmpeg', ['-version']) ? python : null;
}

/** Everything measured in Python: art/sound/check.py. `sheets` is a folder for pictures, or null. */
export function measureSounds(python, sheets = null) {
  const args = ['-I', join(ROOT, 'art/sound/check.py'), ...(sheets ? ['--sheets', sheets] : [])];
  return JSON.parse(execFileSync(python, args, { encoding: 'utf8', maxBuffer: 1 << 28 }));
}

/** What is wrong with a sound, in words. Empty if nothing is. */
export function judge({ kind, loop, takes }, kinds) {
  const [least, , most] = kinds[kind];
  return takes.flatMap((take, i) => {
    const wrong = [];
    if (take.lufs < least - TOLERANCE || take.lufs > most + TOLERANCE) wrong.push(`${take.lufs} LUFS is not between ${least} and ${most}`);
    if (take.peak > PEAK) wrong.push(`peak at ${take.peak} dB`);
    if (!loop && !SLOW.has(kind) && take.onset > ONSET) wrong.push(`starts after ${take.onset} ms`);
    if (!loop && take.end > END) wrong.push(`breaks off at ${take.end} dB`);
    if (take.differs !== null && take.differs < ALIKE) wrong.push('sounds like another take');
    if (loop && Math.max(Math.abs(take.jump), Math.abs(take.bend)) > JOINT) wrong.push(`the joint is heard (${take.jump}, ${take.bend})`);
    return wrong.map((text) => `take ${i}: ${text}`);
  });
}

/** Names in the interfaces of this name, found in the text: types are gone when the game runs. */
function namesIn(folder, name) {
  const files = readdirSync(join(ROOT, folder), { recursive: true }).filter((file) => /\.tsx?$/.test(file));
  return files.flatMap((file) => {
    const text = readFileSync(join(ROOT, folder, file), 'utf8');
    return [...text.matchAll(new RegExp(`interface ${name} \\{\\n([\\s\\S]*?)\\n *\\}\\n`, 'g'))].flatMap(([, body]) => {
      // One level only: fields of an event that is written on several lines are not events.
      const indent = /^ */.exec(body.split('\n').find((line) => line.trim() && !/^\s*[/*]/.test(line)) ?? '')[0];
      return [...body.matchAll(new RegExp(`^${indent}'?([a-z][\\w.]*)'?: `, 'gm'))].map(([, key]) => key);
    });
  });
}

/** Events and cues with neither a sound nor a reason to be silent; names in the maps that do not exist; sounds no rule plays. */
export async function coverage() {
  const { maps, soundIds } = await importGame('src/audio/maps.ts', 'src/audio/table.ts');
  const events = namesIn('src/sim', 'EventMap');
  const cues = namesIn('src/ui', 'UiCues');
  const [heard, silent, answered] = ['events', 'silent', 'cues'].map((part) => new Set(maps.flatMap((map) => Object.keys(map[part] ?? {}))));
  // Shoes, keys and wheels belong to people and are named in their table. The night plays its own.
  const files = ['src/audio/feet.ts', 'src/audio/board.ts', 'src/game/day/module.ts', ...readdirSync(join(ROOT, 'src/audio/map')).map((file) => `src/audio/map/${file}`)];
  const rules = files.map((file) => readFileSync(join(ROOT, file), 'utf8')).join('\n');
  return {
    events,
    cues,
    missing: [...events.filter((name) => !heard.has(name) && !silent.has(name)), ...cues.filter((name) => !answered.has(name)).map((name) => `cue ${name}`)],
    unknown: [...heard, ...silent].filter((name) => !events.includes(name)),
    contradictions: [...heard].filter((name) => silent.has(name)),
    waiting: soundIds.filter((id) => !rules.includes(`'${id}'`) && !(id.includes('_') && rules.includes(`${id.split('_')[0]}_\${`))),
  };
}
