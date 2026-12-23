/**
 * The music of the days: short stretches over the ground, then nothing for a while.
 * A stretch is a walk through two to six groups of three bars. Somebody plays a line from LINES over each, somebody else plays the ground under it.
 * KINDS says what belongs to an hour and a weather, DAYS gives every day two players of its own.
 *
 * To add a line: put three bars of text into LINES (18 eighths, inside the harmony of the group) and run the check in demo/music.steps.mjs.
 * It fails on rubs with the ground and on lines that give away one of the twelve phrases.
 */
import { read, rng, pick, between, type Inst, type Rng, type Tone, type Voice } from './notation.ts';
import { BAR, GROUND, SLOW, clash, ground, makeRoom, together, type Gait, type Sheet, type Step } from './piece.ts';

export const LINES: readonly (readonly string[])[] = [
  [ // bars 1 to 3: D, C, B
    'A4:2 F4:1 E4:3 | -:2 G4:1 E4:3 | D4:5 -:1',
    '-:3 D4:1 E4:1 A4:1 | G4:6 | -:1 D4:2 B3:3',
    'E5:5 C5:1 | D5:3 G4:3 | -:2 B4:4',
    'D4:1 F4:1 A4:4 | -:3 G4:3 | A4:2 G4:1 D4:3',
    '-:2 A3:1 D4:3 | C4:2 D4:1 E4:3 | B3:5 -:1',
    'A4,1 -:1 A4,1 G4:3 | E4:2 D4:4 | -:1 G4:1 A4:1 B4:3',
    'F4:6 | E4:6 | D4:4 -:2',
    'D5:2 -:1 A4:3 | -:3 E5:1 D5:2 | B4:6',
  ],
  [ // bars 4 to 6: F, E, A
    'C5:3 A4:3 | G4:5 -:1 | -:3 G4:1 E4:2',
    '-:1 G4:2 A4:3 | E5:4 D5:2 | C5:3 -:3',
    'A4:6 | G4:6 | E4:4 -:2',
    'F4:2 G4:1 C5:3 | -:2 B4:1 G4:3 | A4:5 -:1',
    'C4:3 F4:3 | E4:2 D4:1 G4:3 | -:3 E4:3',
    '-:3 A4:1 C5:1 E5:1 | D5:5 -:1 | -:2 G4:1 A4:3',
    'E5:2 C5:1 A4:3 | G4:2 D5:1 E5:3 | -:4 C5:2',
    'A3:5 -:1 | -:3 G3:3 | D4:2 C4:1 E4:3',
  ],
  [ // bars 7 to 9: F sharp, G, A
    'A4:3 D5:3 | B4:4 A4:2 | G4:3 E4:3',
    '-:2 E4:1 F#4:3 | -:1 A4:1 B4:1 D5:3 | B4:2 A4:3 -:1',
    'F#4:6 | G4:6 | E4:4 -:2',
    'D4:1 E4:1 A4:4 | -:3 G4:2 D4:1 | E4:5 -:1',
    'D5:2 A4:1 F#4:3 | G4:5 -:1 | -:2 D4:1 E4:3',
    'A3:3 D4:3 | B3:5 -:1 | -:3 G3:1 A3:2',
    'E5:3 D5:3 | -:3 D5:1 B4:2 | A4:5 -:1',
    '-:3 A4,1 -:1 A4,1 | B4:3 G4:3 | -:1 E4:2 D4:3',
  ],
];

export type Kind = 'morning' | 'day' | 'evening' | 'rain' | 'fog' | 'empty' | 'sunday';
/** What the rest of the game knows. Only `day` and `hour` are needed. */
export interface Mood { /** 1 to 12, the working days in order */ day: number; hour: number; weather?: string; /** nobody comes */ empty?: boolean; sunday?: boolean }
interface Under { inst: Inst; gait: Gait }
interface KindSpec { beat: number; level: number; lead: Inst[]; under: Under[]; /** groups 0 1 2; 3 stands for the one bar that lets it come to rest */ paths: number[][]; /** octaves that the lead prefers */ up: number; /** share of notes left out */ thin: number; /** chance of a second voice on the slow line */ slow: number; drops: number; /** chance that a bar of nothing slips in between two groups */ gap: number }
const U = (inst: Inst, gait: Gait): Under => ({ inst, gait });
const KINDS: Record<Kind, KindSpec> = {
  morning: { beat: .365, level: 0, lead: ['piano', 'zither', 'vibes'], under: [U('zither', 'rock'), U('piano', 'rock'), U('zither', 'walk')], paths: [[2, 0, 1], [0, 1, 2, 3], [2, 0, 1, 2, 3], [1, 2, 0, 3], [2, 0, 1, 3]], up: 0, thin: .04, slow: .25, drops: 0, gap: 0 },
  day: { beat: .395, level: -.5, lead: ['vibes', 'piano', 'zither', 'bars'], under: [U('piano', 'sit'), U('zither', 'walk'), U('piano', 'walk'), U('piano', 'bare')], paths: [[0, 1, 2], [1, 2, 0, 3], [2, 0, 1], [2, 1, 2, 3], [0, 1, 2, 3], [2, 1, 0]], up: 0, thin: .08, slow: .2, drops: 0, gap: .15 },
  evening: { beat: .455, level: 0, lead: ['reed', 'piano', 'vibes', 'horn'], under: [U('piano', 'sit'), U('vibes', 'bell'), U('piano', 'roll'), U('zither', 'roll')], paths: [[1, 2, 3], [0, 1, 2, 3], [2, 0, 1], [1, 2, 0, 1, 2, 3]], up: -12, thin: .06, slow: .3, drops: 0, gap: .1 },
  rain: { beat: .43, level: -.5, lead: ['zither', 'piano', 'reed'], under: [U('piano', 'bare'), U('vibes', 'bell'), U('piano', 'sit')], paths: [[0, 1, 2], [2, 0, 1], [1, 2, 3], [1, 0, 1]], up: 0, thin: .12, slow: .2, drops: .55, gap: .1 },
  fog: { beat: .52, level: -1, lead: ['vibes', 'reed', 'piano'], under: [U('vibes', 'bell'), U('piano', 'bare'), U('reed', 'bare')], paths: [[0, 1], [1, 2], [2, 0], [1, 2, 3]], up: -12, thin: .3, slow: .15, drops: .1, gap: .4 },
  empty: { beat: .5, level: -1.5, lead: ['piano'], under: [U('piano', 'bare')], paths: [[0, 1], [2, 0], [1, 2], [0, 2]], up: 0, thin: .26, slow: 0, drops: 0, gap: .5 },
  sunday: { beat: .44, level: 0, lead: ['horn', 'vibes', 'pipe', 'zither'], under: [U('zither', 'rock'), U('zither', 'roll'), U('vibes', 'bell')], paths: [[2, 0, 1, 2, 3], [2, 0, 3], [1, 2, 0, 3], [2, 1, 2, 3]], up: 0, thin: .03, slow: .4, drops: 0, gap: 0 },
};
/** Every working day has two players who like it, a pace, and somebody who may take the slow line. */
const DAYS: readonly { lead: [Inst, Inst]; pace: number; slow: Inst }[] = [
  { lead: ['piano', 'zither'], pace: 1, slow: 'vibes' }, { lead: ['zither', 'reed'], pace: .95, slow: 'piano' }, { lead: ['bars', 'vibes'], pace: .98, slow: 'reed' },
  { lead: ['vibes', 'piano'], pace: 1.02, slow: 'reed' }, { lead: ['reed', 'vibes'], pace: 1.04, slow: 'vibes' }, { lead: ['zither', 'piano'], pace: .94, slow: 'horn' },
  { lead: ['pipe', 'zither'], pace: .95, slow: 'reed' }, { lead: ['piano', 'reed'], pace: 1.03, slow: 'vibes' }, { lead: ['vibes', 'bars'], pace: 1.02, slow: 'fiddle' },
  { lead: ['piano', 'piano'], pace: 1.06, slow: 'vibes' }, { lead: ['reed', 'piano'], pace: 1, slow: 'fiddle' }, { lead: ['vibes', 'zither'], pace: .98, slow: 'horn' },
];
const RANGE: Record<Inst, [number, number]> = { piano: [45, 84], vibes: [52, 80], zither: [45, 83], bars: [76, 93], tin: [77, 92], reed: [45, 65], horn: [62, 77], pipe: [67, 83], fiddle: [59, 77] };
export function fit(tones: readonly Tone[], inst: Inst, up: number): number | null { const lo = Math.min(...tones.map(t => t.midi)), hi = Math.max(...tones.map(t => t.midi)), [a, b] = RANGE[inst]; for (const s of [up, 0, 12, -12, 24]) if (lo + s >= a && hi + s <= b) return s; return null; }

export function kindOf(m: Mood, r: Rng = () => 0): Kind {
  if (m.sunday) return 'sunday'; if (m.empty) return 'empty'; const w = m.weather ?? '';
  if (/fog/.test(w)) return 'fog'; if (/rain/.test(w) && r() < .75) return 'rain'; return m.hour < 11.5 ? 'morning' : m.hour < 16.5 ? 'day' : 'evening';
}
/** 24 different stretches for each of 21 days: 512 sets of three lines before one comes back, and eight stretches in a row (from 0, 8 or 16) have no line in common. */
export const linesOf = (day: number, serial: number): [number, number, number] => { const n = (day - 1) * 24 + serial, a = n % 8, q = n >> 3 & 7, p = n >> 6; return [a, (3 * a + q) % 8, (5 * a + 3 * q + p) % 8]; };

export interface Stretch { steps: Step[]; name: string; seconds: number }
export function stretch(mood: Mood, serial: number, force?: Kind): Stretch {
  const r = rng(mood.day * 7919 + serial * 104729 + 17), kind = force ?? kindOf(mood, r), k = KINDS[kind], own = DAYS[(mood.day - 1 + DAYS.length * 9) % DAYS.length]!, set = linesOf(mood.day, serial), path = k.paths[(serial * 3 + mood.day + Math.floor(r() * 2)) % k.paths.length]!;
  const wish = kind === 'sunday' || kind === 'empty' ? k.lead : [...own.lead, pick(r, k.lead)], first = wish[serial % wish.length]!; const steps: Step[] = [], beat = k.beat * (kind === 'sunday' ? 1 : own.pace) * between(r, .97, 1.03);
  let under = k.under[(serial + mood.day * 2 + Math.floor(r() * 2)) % k.under.length]!; if (under.inst === first && under.gait !== 'bare') under = k.under.find(u => u.inst !== first) ?? U(under.inst, 'bare');
  const slowly = r() < k.slow && first !== own.slow && under.inst !== own.slow, seen = [0, 0, 0], names: string[] = [];
  const put = (bar: number, song: Voice[], u: Under | null, o: Partial<Sheet> = {}): void => { const b: Voice[] = u ? ground(bar, u.inst, u.gait, { vel: u.inst === 'reed' ? .34 : .38, up: u.inst === 'vibes' ? 12 : u.inst === 'zither' && GROUND[bar]!.bass < 42 ? 0 : 0 }) : []; const free = makeRoom(b, song); if (u && !free.some(v => v.at === 0) && b[0]) free.push(b[0]); steps.push({ voices: [...song, ...free], beat, level: k.level, bar, label: kind, ...o }); };
  if (path[0] !== 3 && r() < .35 && kind !== 'empty') put((path[0]! * 3 + 8) % 9, [], under); // somebody begins alone
  path.forEach((g, i) => {
    if (g === 3) { const song: Voice[] = [{ inst: first === 'bars' ? 'vibes' : first, of: 'line', at: 0, len: 9, midi: 0, vel: .42 }]; const s = fit([{ at: 0, midi: 69, len: 6, vel: 0 }], song[0]!.inst, k.up); song[0]!.midi = 69 + (s ?? 0); put(0, song, U(under.inst, under.gait === 'rock' || under.gait === 'walk' ? 'roll' : under.gait), { last: true }); return; }
    const which = (set[g]! + seen[g]! * 3) % 8; seen[g]!++; names.push('ABC'[g]! + (which + 1)); const tones = read(LINES[g]![which]!, .54);
    let inst = first, s = fit(tones, inst, k.up); if (s == null) { inst = 'piano'; s = fit(tones, inst, k.up) ?? 0; } if (kind === 'evening' && inst === 'reed' && s === 0) s = fit(tones, inst, -12) ?? 0;
    const kept = tones.filter((_, j) => j === 0 || j === tones.length - 1 || r() >= k.thin);
    for (let q = 0; q < 3; q++) {
      const bar = g * 3 + q, song: Voice[] = kept.filter(t => t.at >= q * BAR && t.at < (q + 1) * BAR).map(t => ({ ...t, inst, of: 'line', at: t.at - q * BAR, midi: t.midi + s!, vel: t.vel - (path.length > 3 && i === 2 ? .04 : 0) }));
      if (slowly && i !== 0) { const m = SLOW[bar]!, v: Voice = { inst: own.slow, of: 'slow', at: 0, len: 5.4, midi: m + (fit([{ at: 0, midi: m, len: 6, vel: 0 }], own.slow, own.slow === 'reed' ? -12 : 0) ?? 0), vel: .36 }; if (!song.some(t => together(t, v) && (clash(t.midi, v.midi) || Math.abs(t.midi - v.midi) < 3))) song.push(v); }
      if (r() < k.drops) for (let n = 1 + Math.floor(r() * 3); n > 0; n--) { const m = pick(r, GROUND[bar]!.scale.match(/[A-G]#?/g)!.filter(x => x[0] !== 'F').slice(0, 4)), at = Math.floor(r() * 11) / 2 + between(r, 0, .3), v: Voice = { ...read(`${m}5:1`)[0]!, inst: r() < .6 ? 'bars' : 'zither', of: 'drop', at, len: Math.min(2, BAR - at), vel: between(r, .2, .42) }; if (v.inst === 'bars' && v.midi < 76) v.midi += 12; if (![...song, ...ground(bar, 'piano', 'roll')].some(t => together(t, v) && clash(t.midi, v.midi))) song.push(v); }
      put(bar, song, under, { last: i === path.length - 1 && q === 2 });
    }
    if (i < path.length - 1 && path[i + 1] !== 3 && r() < k.gap) steps.push({ rest: beat * between(r, 3, 8) });
  });
  const seconds = steps.reduce((t, x) => t + ('rest' in x ? x.rest : x.beat * BAR * (x.last ? 1.3 : 1)), 0) + 3; return { steps, name: `${kind} ${names.join(' ')} ${first}/${under.inst} ${under.gait}`, seconds };
}
