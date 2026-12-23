/**
 * Music as text. One token per note: name, octave, colon, length in eighths.   'D4:2 E5:3 D5:1 | C5:3 G4:3'
 * '-' is a rest, '|' only helps the eye. A comma in front of the length keeps a note short (the next one still comes at its time): 'E3,2'.
 * An exclamation mark or a small letter p after the length plays it stronger or softer: 'E5:3!' 'B4:4p'.
 */
export type Inst = 'piano' | 'vibes' | 'zither' | 'bars' | 'tin' | 'reed' | 'horn' | 'pipe' | 'fiddle';
/** at and len in eighths. */
export interface Tone { at: number; midi: number; len: number; vel: number }
/** A tone somebody plays. `of` says what it belongs to. */
export interface Voice extends Tone { inst: Inst; of: string }

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export function midi(name: string): number { const m = /^([A-G])(#?)(\d)$/.exec(name); if (!m) throw new Error(`not a note: ${name}`); return 12 * (Number(m[3]) + 1) + STEP[m[1]!]! + (m[2] ? 1 : 0); }
export const nameOf = (m: number): string => NAMES[((m % 12) + 12) % 12]! + (Math.floor(m / 12) - 1);

export function read(text: string, vel = .6): Tone[] {
  const out: Tone[] = []; let at = 0;
  for (const w of text.split(/\s+/)) {
    if (!w || w === '|') continue; const m = /^(-|[A-G]#?\d)([:,])(\d*\.?\d+)([!p]?)$/.exec(w); if (!m) throw new Error(`cannot read "${w}" in "${text}"`);
    const len = Number(m[3]); if (m[1] !== '-') out.push({ at, midi: midi(m[1]!), len: m[2] === ',' ? Math.min(len, Math.max(.35, len * .45)) : len, vel: vel + (m[4] === '!' ? .14 : m[4] === 'p' ? -.14 : 0) }); at += len;
  }
  return out;
}
/** Length of a text in eighths, rests included. */
export const lengthOf = (text: string): number => [...text.matchAll(/[:,](\d*\.?\d+)/g)].reduce((s, m) => s + Number(m[1]), 0);

/** Chance that can be repeated. */
export type Rng = () => number;
export const rng = (s: number): Rng => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const between = (r: Rng, a: number, b: number): number => a + (b - a) * r();
export const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
/** Bell curve, middle 0, width 1, never further than 2.5. */
export const near = (r: Rng): number => Math.max(-2.5, Math.min(2.5, Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())));
