// Time of day follows progress, not the clock (docs/SPEC.md, "The world"):
// morning light for the first 1% of sprinkles, lunch until 10%, golden hour
// until 50%, closing time with neon after that. Sprinkles stay easy to see in
// every stage; there is no darkness to manage.
//
// The renderer eases from one row to the next over a few seconds as the share
// removed crosses each threshold (src/render/daylight.ts). Warmer stages have
// less luminance per unit of strength, so their strengths are higher:
// tests/content/systems.test.ts keeps every stage at least nine tenths as
// bright as the morning, and tests/rules/daylight.test.ts every blend between
// two stages. The look is judged on screenshots of every stage (M6).

export interface DaylightStage {
  id: 'morning' | 'lunch' | 'golden' | 'closing';
  /** The stage lasts until this share of the donut has been removed. */
  until: number;
  /** Key light (the pendant lamps), fill (the window), sky (the room's light from every side) and fog: sRGB colour and strength. */
  key: readonly [string, number];
  fill: readonly [string, number];
  sky: readonly [string, number];
  fog: readonly [string, number];
  /** How thick the fog is: the share of the view it takes is 1 - exp(-metres * fogDensity). */
  fogDensity: number;
  /** The sun itself through the window onto the far side of the room (the donut has its light in the fill): sRGB colour and strength. */
  sun: readonly [string, number];
  /** What the window shows of the street (sRGB), and the tint the room's walls and booths take (sRGB, white = as painted). */
  window: string;
  room: string;
  /** Strength of the neon sign's glow. */
  neon: number;
  exposure: number;
}

// What sets the stages apart (M6-17; review B, finding 8: morning and lunch were nearly the same; M7-20: the light on
// the donut comes as much from the room drawn round it, src/render/harmonics.ts, and the haze is a third of what it was):
//   - morning: soft and fresh. A gentle key, a cool fill from a blue sky in the window and the skylights, the diner's
//     mint walls bright with it.
//   - lunch: bright and crisp. A strong white key, little fill (lit tops, shaded sides), the clearest air, the street
//     outside in full sun.
//   - golden hour: a low sun through the window: gold on the back bar and in the glaze, a rose sky behind it, gold over
//     the roofs.
//   - closing time: the street at night, blue in the window and the skylights; the pendant lamps warm and strong, each
//     with its pool of light on the ceiling; the neon up and reflected in the glaze; a violet haze.
export const DAYLIGHT: readonly DaylightStage[] = [
  { id: 'morning', until: 0.01, key: ['#FFF4E6', 0.6], fill: ['#C4D8FF', 0.5], sky: ['#F6F6F4', 0.52], fog: ['#E8ECF0', 0.8], fogDensity: 0.00065, sun: ['#FFF3E2', 0.35], window: '#C6E0FF', room: '#FFFBF5', neon: 0.25, exposure: 0.9 },
  { id: 'lunch', until: 0.1, key: ['#FFF9EE', 0.86], fill: ['#F2F6FA', 0.36], sky: ['#FFFCF4', 0.52], fog: ['#F8F0E2', 0.82], fogDensity: 0.0004, sun: ['#FFFFFF', 0], window: '#F4FAFF', room: '#FFFDF8', neon: 0.25, exposure: 0.8 },
  { id: 'golden', until: 0.5, key: ['#FFE4BC', 0.8], fill: ['#FFB96C', 0.7], sky: ['#F5DEDC', 0.46], fog: ['#F0C9B0', 0.74], fogDensity: 0.0007, sun: ['#FFC07A', 1.5], window: '#EBC2CC', room: '#FFF4EE', neon: 0.55, exposure: 0.9 },
  { id: 'closing', until: 1, key: ['#FFDCAE', 1.14], fill: ['#7F92F0', 0.56], sky: ['#8E9CF0', 0.3], fog: ['#A596C8', 0.62], fogDensity: 0.0007, sun: ['#8FA0E8', 0], window: '#2F3C7E', room: '#D2CEF6', neon: 1, exposure: 0.97 },
];
