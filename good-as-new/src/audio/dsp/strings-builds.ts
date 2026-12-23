/** The strung instruments of the band, as measures. */
import type { StringSpec, StringsBuild } from './strings.ts';

const steel = (cents: number, loud = 1): StringSpec => ({ ratio: 1, cents, ring: 3.6, bright: 1.4, loud });
/** *Bam*: steel wound with bronze, an octave lower, duller and louder. */
const wound = (cents: number, loud = 1): StringSpec => ({ ratio: 0.5, cents, ring: 4.4, bright: 0.7, loud });

/** Pitch of the open lower course, the player's *la*. Long-necked ones are often tuned to about b. */
export const LA = 246.9;
const above = (cents: number): number => LA * 2 ** (cents / 1200);

/**
 * Long-necked bağlama in *bozuk düzen*, la-re-sol: lower course two steels and a wound one, the
 * middle two steels a fifth lower, the upper one steel and a wound one a tone below the first.
 */
export const BAGLAMA: StringsBuild = {
  courses: [
    [steel(-2.6), steel(2.9), wound(1.2, 0.5)],
    [steel(-1.9, 0.9), steel(2.2, 0.9)],
    [steel(3.4, 0.85), wound(-1.6, 0.6)],
  ],
  open: [above(0), above(-702), above(-204)],
  // A carved bowl a hand deep under a thin spruce top: few deep tones, a broad nasal middle.
  // Neighbours push in turn towards and away from the ear, or they would cancel in between.
  body: [
    [128, 0.16, 0.5], [205, 0.14, -0.8], [262, 0.12, 0.75], [345, 0.12, -0.9], [440, 0.12, 0.85],
    [565, 0.11, -1.1], [720, 0.12, 1.2], [905, 0.11, -1.35], [1150, 0.13, 1.45], [1480, 0.14, -1.35],
    [1900, 0.16, 1.7], [2500, 0.18, -1.8], [3300, 0.2, 1.8], [4500, 0.22, -1.5], [6300, 0.25, 0.9],
  ],
  bridge: 0.0032,
  deep: 120,
  air: 0.15,
  slip: 0.00024,
  scratch: 0.1,
  tap: 0.02,
  stretch: 9,
  spread: 0.0016,
  level: 0.2,
};

const gut = (loud = 1): StringSpec => ({ ratio: 1, cents: 0, ring: 1.5, bright: 0.09, loud });

/** Double bass, plucked with the side of a finger. */
export const BASS: StringsBuild = {
  courses: [[gut()], [gut()], [gut(0.95)], [gut(0.9)]],
  open: [41.2, 55, 73.4, 98],
  body: [
    [58, 0.2, 0.7], [97, 0.13, -1], [122, 0.13, 0.9], [175, 0.14, -0.9], [240, 0.15, 0.85], [345, 0.16, -0.75],
    [500, 0.18, 0.7], [740, 0.2, -0.55], [1150, 0.25, 0.4], [1900, 0.3, -0.2],
  ],
  bridge: 0.002,
  deep: 26,
  air: 0.012,
  slip: 0.0042,
  scratch: 0.012,
  tap: 0.012,
  stretch: 14,
  spread: 0,
  level: 0.2,
};
