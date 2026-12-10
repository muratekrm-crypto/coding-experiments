// Time of day follows progress, not the clock (docs/SPEC.md, "The world"):
// morning light for the first 1% of sprinkles, lunch until 10%, golden hour
// until 50%, closing time with neon after that. Sprinkles stay easy to see in
// every stage; there is no darkness to manage.
//
// The morning row is the light the renderer draws today (src/render/renderer.ts
// reads it). Warmer stages have less luminance per unit of strength, so their
// strengths are higher: tests/content/systems.test.ts keeps every stage at least
// nine tenths as bright as the morning. Planned (M5): the renderer blends
// between rows as the share removed crosses each threshold, and the look is
// judged on screenshots of every stage (M6).

export interface DaylightStage {
  id: 'morning' | 'lunch' | 'golden' | 'closing';
  /** The stage lasts until this share of the donut has been removed. */
  until: number;
  /** Key light (pendant lamps and sun), fill (the window), sky and fog: sRGB colour and strength. */
  key: readonly [string, number];
  fill: readonly [string, number];
  sky: readonly [string, number];
  fog: readonly [string, number];
  /** Strength of the neon sign's glow. */
  neon: number;
  exposure: number;
  planned?: boolean;
}

export const DAYLIGHT: readonly DaylightStage[] = [
  { id: 'morning', until: 0.01, key: ['#FFE1B8', 1.35], fill: ['#BFD8FF', 0.7], sky: ['#F3E3CC', 0.62], fog: ['#EAD4B6', 0.62], neon: 0.25, exposure: 0.82 },
  { id: 'lunch', until: 0.1, key: ['#FFF1DC', 1.45], fill: ['#CFE2FF', 0.72], sky: ['#F6ECDD', 0.68], fog: ['#EFE0C8', 0.6], neon: 0.25, exposure: 0.82, planned: true },
  { id: 'golden', until: 0.5, key: ['#FFC98A', 1.55], fill: ['#AFC4F2', 0.7], sky: ['#F5D2A8', 0.66], fog: ['#EFC9A0', 0.62], neon: 0.5, exposure: 0.86, planned: true },
  { id: 'closing', until: 1, key: ['#FFB978', 1.75], fill: ['#8E9EE0', 0.8], sky: ['#D9B8C8', 0.7], fog: ['#C9A7B9', 0.55], neon: 1, exposure: 0.92, planned: true },
];
