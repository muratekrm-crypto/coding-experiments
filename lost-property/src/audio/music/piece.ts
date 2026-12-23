/**
 * The piece. Everything the game plays is made of it.
 *
 * Six eighths to the bar, two slow beats, D with a B natural: Dorian, warmer than minor and plainer than major.
 * The ground has nine bars in three groups of three, one long step down, one deep breath, one way back up:
 *
 *      D   C   B  |  F   E   A  |  F#  G   A  |
 *
 * It never closes by itself: the ninth bar leans on the first. Two notes stand outside the plain scale of five or six notes that everybody shares,
 * and each has one place only: F natural in bars 1 and 4, F sharp in bar 7.
 * Twelve phrases lie in this ground, two strands of six: long notes for what is blown or left ringing, short ones for what is plucked and struck.
 */
import { midi, read, lengthOf, type Inst, type Tone, type Voice } from './notation.ts';

export const BAR = 6, BARS = 9;
/** Bars are counted 0 to 8 in the code, 1 to 9 in the notes for people. t: the tones above the bass, low to high. */
interface Harmony { bass: number; t: readonly [number, number, number]; /** what may be sung over it */ scale: string }
const H = (bass: string, t: string, scale: string): Harmony => ({ bass: midi(bass), t: t.split(' ').map(midi) as [number, number, number], scale });
export const GROUND: readonly Harmony[] = [
  H('D3', 'A3 D4 F4', 'DEFGAC'), H('C3', 'G3 D4 E4', 'CDEGAB'), H('B2', 'G3 A3 D4', 'BDEGA'),
  H('F2', 'C3 G3 A3', 'FGACDE'), H('E2', 'C3 G3 D4', 'EGACDB'), H('A2', 'E3 G3 C4', 'ACDEGB'),
  H('F#2', 'D3 A3 E4', 'DEF#AB'), H('G2', 'D3 A3 B3', 'GABDE'), H('A2', 'E3 G3 D4', 'ADEGBC'),
];
/** A slow line that goes with the ground, one note to a bar. */
export const SLOW: readonly number[] = ['F4', 'E4', 'D4', 'A4', 'G4', 'E4', 'F#4', 'G4', 'E4'].map(midi);

export const IDS = ['spectacles', 'case', 'fieldbook', 'tram', 'camera', 'punch', 'ring', 'mouthpiece', 'handle', 'whistle', 'hand', 'nameplate'] as const;
export type PhraseId = typeof IDS[number];
/** at: [bar 1..9, eighth 0..5]. home is its own place; in `also` it fits as well, for the time when few are there. */
export interface Phrase { /** dB, so that all twelve are heard side by side */ trim: number; inst: Inst; text: string; tones: Tone[]; home: number; also: number[]; sec: number }
const place = ([bar, e]: readonly [number, number]): number => (bar - 1) * BAR + e;
const P = (inst: Inst, home: readonly [number, number], text: string, also: readonly (readonly [number, number])[], vel = .6, trim = 0): Phrase => ({ trim, inst, text, tones: read(text, vel), home: place(home), also: also.map(place), sec: lengthOf(text) });
export const PHRASES: Record<PhraseId, Phrase> = {
  //                                                                           short notes, struck and plucked
  hand: P('bars', [9, 0], 'A5:2 E5:1 A5:2 D6:1 A5:4', [[6, 0], [3, 0]], .5, 3.5), //                  goes both ways from the middle
  camera: P('zither', [1, 5], 'D4:1 E4:1 G4:1 C5:4 | G5:4!', [[4, 5]], .56, 0), //         every step wider than the last
  fieldbook: P('zither', [3, 0], 'E3,2 E3,2 E3,2 | F3:4!', [[9, 0]], .62, -.5), //                    three times the same, then an eighth more
  tram: P('tin', [5, 0], 'G5:.5 D6:2.5! G5:.5 D6:2.5! | A5:3', [[8, 0], [2, 0]], .55, 1.5), //        over the joints
  punch: P('piano', [6, 1], 'B4,.5 G4,1.5! C5,.5 A4,.5 E5,2!', [[2, 1], [5, 1]], .6, -3), //          five words in one breath
  spectacles: P('piano', [7, 1], 'E5,1! D5,1 A4,1 -:3 | B4:4p', [[2, 1]], .6, .5), //              orders, and the important thing in passing
  //                                                                           long notes, blown and left to ring
  nameplate: P('vibes', [1, 0], 'D4:2 E5:3! D5:1 | C5:3 G4:4p', [[4, 0]], .6, 1.8), //                  up a ninth
  mouthpiece: P('horn', [3, 1], 'G4:1p A4:1 D5:4! | C5:3 -:3 E5:4p', [[8, 1]], .6, .5), //           comes late, says one thing too many
  case: P('vibes', [4, 2], 'E4:1 A4:2! G4:1 C5:2! B4:4', [[1, 2]], .54, -1.2), //                       goes out twice and stays there
  whistle: P('pipe', [6, 0], 'A4:1 A5:4! E5:1 | F#5:4', [], .56, .8), //                              an octave of brass buttons, then plain words
  ring: P('vibes', [8, 0], 'G3:2 B3:1 A3:3 | B3:1 G3:4', [[2, 0]], .66, -1.5), //                        the same backwards
  handle: P('reed', [9, 0], 'E3:2! -:1 G3:2 -:1 | D3:3! A2:3', [[5, 0]], .62, -1), //         begins, stops, begins again
};

/** How the ground is played. Each entry: eighth, then b (bass), 1 2 3 (the tones above it), o (bass an octave lower). */
export type Gait = 'bare' | 'sit' | 'walk' | 'rock' | 'rail' | 'flow' | 'bell' | 'roll';
const GAITS: Record<Gait, readonly (readonly [number, string, number])[]> = { // [at, who, length]
  bare: [[0, 'b', 6]],
  sit: [[0, 'b', 6], [3, '23', 3]],
  walk: [[0, 'b', 5], [3, '1', 3], [5, '2', 2]],
  rock: [[0, 'b', 5], [2, '1', 3], [3, '2', 3], [5, '3', 2]],
  rail: [[0, 'b', 5], [2.5, '1', .5], [3, '1', 2], [5.5, '2', .5]],
  flow: [[0, 'b', 5], [1, '1', 3], [2, '2', 3], [3, '3', 3], [4, '2', 2], [5, '1', 2]],
  bell: [[0, 'b23', 6]],
  roll: [[0, 'b123', 6]],
};
export function ground(bar: number, inst: Inst, gait: Gait, { vel = .42, up = 0, low = false }: { vel?: number; up?: number; low?: boolean } = {}): Voice[] {
  const h = GROUND[bar]!, out: Voice[] = []; for (const [at, who, len] of GAITS[gait]) for (const c of who) out.push({ inst, of: 'ground', at, len: Math.min(len, BAR - at), midi: (c === 'b' ? h.bass : h.t[Number(c) - 1]!) + up, vel: c === 'b' ? vel + .1 : vel - .02 * at / 3 });
  if (low && h.bass >= midi('G2')) out.push({ inst, of: 'ground', at: 0, len: 6, midi: h.bass - 12, vel: vel - .02 }); return out;
}

/** What two notes that sound together say to each other. Major sevenths over F and C belong to the chords of this mode and are written; everything else on this list is a clash. */
export function clash(a: number, b: number): string | null {
  const lo = Math.min(a, b), hi = Math.max(a, b), d = hi - lo, i = d % 12, l = lo % 12; if (d === 0) return null;
  if (i === 1) return d < 12 ? 'm2' : 'm9'; if (i === 11 && l !== 5 && l !== 0) return 'M7'; if (i === 11 && d < 12 && l === 5 && lo < 52) return 'M7';
  if (i === 6) return 'tritone'; if (d < 3 && hi < 50) return 'mud'; return null;
}
export const together = (a: Tone, b: Tone): boolean => a.at < b.at + b.len - .01 && b.at < a.at + a.len - .01;
/** Lets the ground step aside: takes out every accompanying note that would rub against the song. */
export const makeRoom = (under: Voice[], song: readonly Tone[]): Voice[] => under.filter(u => !song.some(s => together(u, s) && (clash(u.midi, s.midi) || (Math.abs(u.midi - s.midi) < 3 && u.midi !== s.midi && u.midi > 52))));

/** All rubs between two phrases at given places in the cycle (in eighths), also over the seam between bar 9 and bar 1. strong: both beats of the bar. */
export function rubs(a: PhraseId, pa: number, b: PhraseId, pb: number): { at: number; strong: boolean; what: string; notes: [number, number] }[] {
  const out: { at: number; strong: boolean; what: string; notes: [number, number] }[] = [], N = BAR * BARS;
  for (const turn of [-N, 0, N]) for (const x of PHRASES[a].tones) for (const y of PHRASES[b].tones) { const p = { ...x, at: x.at + pa }, q = { ...y, at: y.at + pb + turn }; if (!together(p, q)) continue; const what = clash(p.midi, q.midi); if (!what) continue; const at = Math.max(p.at, q.at), end = Math.min(p.at + p.len, q.at + q.len); out.push({ at, what, notes: [p.midi, q.midi], strong: at % 3 === 0 || Math.floor(at / 3) !== Math.floor((end - .01) / 3) }); }
  return out;
}
export const fits = (a: PhraseId, pa: number, b: PhraseId, pb: number): boolean => rubs(a, pa, b, pb).length === 0;

/** One bar for the players. beat: seconds per eighth. level in dB. last: the bar slows down and is left to ring. */
export interface Sheet { voices: Voice[]; beat: number; level: number; bar: number; last?: boolean; label: string }
/** What a programme hands out: bars and silences. */
export type Step = Sheet | { rest: number };
