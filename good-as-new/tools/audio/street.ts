/**
 * Lets the street live for a while and shows whether it does:
 *
 *   node tools/audio/street.ts --hour 10.5 --minutes 10
 *   node tools/audio/street.ts --hour 15 --rain 0.4 --ear door
 *
 *   --hour, --day (0 is Monday), --month, --celsius, --rain, --snow, --wind, --shutter, --stove, --tubes, --engine
 *   --compressor, --rod  yes, without a value
 *   --pace       hours that pass per minute, default 1/60
 *   --ear        shop, door, street, cabin
 *   --seed       another day
 *   --log        everything that happened
 *   --out        folder, default shots/audio
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { clicks } from './analyse.ts';
import { mono } from './gait.ts';
import { live, short } from './live.ts';
import type { StandId } from './live.ts';
import { STANDS } from './live.ts';
import { spectrogram } from './picture.ts';
import { bands, clumps, loops, twins } from './repeats.ts';
import { writeWav } from './wav.ts';

const number = { type: 'string' } as const;
const { values } = parseArgs({
  options: {
    hour: number, day: number, month: number, celsius: number, rain: number, snow: number, wind: number, shutter: number, stove: number, tubes: number,
    engine: number, leak: number, compressor: { type: 'boolean' }, rod: { type: 'boolean' }, pace: number, minutes: { type: 'string', default: '2' }, ear: { type: 'string', default: 'shop' }, seed: number,
    log: { type: 'boolean', default: false }, name: { type: 'string', default: 'street' }, out: { type: 'string', default: 'shots/audio' },
  },
});
if (!(values.ear in STANDS)) throw new Error(`--ear is one of ${Object.keys(STANDS).join(', ')}`);
const { pace, seed, minutes, ear, log, name, out, compressor, rod, ...rest } = values;
const around = Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, Number(value)]));
const seconds = Number(minutes) * 60;
const { rate, channels, events, cost } = live({
  seconds, ear: ear as StandId, seed: Number(seed ?? 1), pace: Number(pace ?? 1 / 60),
  around: { ...around, ...(compressor && { compressor }), ...(rod && { rod }) },
});

mkdirSync(out, { recursive: true });
writeWav(join(out, `${name}.wav`), { rate, channels });
const one = mono(channels);
spectrogram(join(out, `${name}.png`), one, rate, name);

const clock = (t: number): string => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
if (log) for (const { t, who, what, at } of events) console.log(`${clock(t).padStart(7)}  ${who.padEnd(9)} ${what}  (${at.map((v) => v.toFixed(0)).join(' ')})`);
const count = new Map<string, number>();
for (const { who } of events) count.set(who, (count.get(who) ?? 0) + 1);
console.log(`who      ${[...count].sort((a, b) => b[1] - a[1]).map(([who, n]) => `${who} ${n}`).join(', ')}`);

const loud = short(channels, rate);
const share = (p: number): string => loud[Math.min(loud.length - 1, Math.floor(p * loud.length))]!.toFixed(1);
console.log(`loudness of three seconds: 5 % ${share(0.05)}, half ${share(0.5)}, 95 % ${share(0.95)}, most ${share(1)} LUFS`);
console.log(`tears    ${clicks(one, rate).length}`);
if (seconds >= 120) {
  const rows = bands(one, rate);
  const control = rows.map((row) => row.map((_, i) => row[i % (60 * 20)]!));
  const [real, looped] = [loops(rows), loops(control)];
  console.log(`alike    ${real.alike.toFixed(2)} after ${real.after.toFixed(1)} s; its first minute as a loop: ${looped.alike.toFixed(2)} after ${looped.after.toFixed(1)} s`);
  const twin = twins(rows);
  console.log(`twins    ${twin.alike.toFixed(2)} at ${clock(twin.at)} and ${clock(twin.at + twin.after)}; in the loop ${twins(control).alike.toFixed(2)}`);
  console.log(`clumps   ${clumps(events.map(({ t }) => t), seconds).toFixed(1)} (a clock 0, chance 1)`);
}
const all = [...cost.values()].reduce((a, b) => a + b, 0);
console.log(`cost     ${all.toFixed(1)} % of a core: ${[...cost].map(([kind, percent]) => `${kind} ${percent.toFixed(1)}`).join(', ')}`);
