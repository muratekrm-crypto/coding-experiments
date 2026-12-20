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
  /** What the window shows of the street (sRGB), and the tint the room's walls and booths take (sRGB, white = as painted). */
  window: string;
  room: string;
  /** Strength of the neon sign's glow. */
  neon: number;
  exposure: number;
}

// What sets the stages apart (M6-17; review B, finding 8: morning and lunch were nearly the same):
//   - morning: soft and fresh. A pale warm key, a strong cool fill from a blue morning sky, a cool room
//     and a light haze, so the far side of the donut goes pale.
//   - lunch: bright and crisp. A strong white key and little fill (more contrast: lit tops, shaded sides),
//     clear air, the street outside in full sun.
//   - golden hour: the low sun through the window: a strong amber fill, a warm room, an amber haze.
//   - closing time: the street at night, the pendant lamps warm and strong, the neon up and reflected in
//     the glaze, a violet haze.
export const DAYLIGHT: readonly DaylightStage[] = [
  { id: 'morning', until: 0.01, key: ['#FFF0E0', 0.7], fill: ['#B8D0FF', 0.66], sky: ['#DDE7F5', 0.46], fog: ['#DCE5F0', 0.78], fogDensity: 0.0026, window: '#C6E0FF', room: '#E4ECFA', neon: 0.25, exposure: 1.0 },
  { id: 'lunch', until: 0.1, key: ['#FFF5E2', 0.98], fill: ['#EEF1F4', 0.34], sky: ['#FFF6E8', 0.4], fog: ['#F6ECDA', 0.8], fogDensity: 0.0011, window: '#F4FAFF', room: '#FFF8EC', neon: 0.25, exposure: 0.9 },
  { id: 'golden', until: 0.5, key: ['#FFDDB0', 0.7], fill: ['#FFB25E', 1.05], sky: ['#FFDCC0', 0.44], fog: ['#F0BE8C', 0.72], fogDensity: 0.002, window: '#FFA868', room: '#FFE2C6', neon: 0.55, exposure: 0.98 },
  { id: 'closing', until: 1, key: ['#FFCB90', 1.12], fill: ['#7383DC', 0.66], sky: ['#DCC6DC', 0.52], fog: ['#A08CC0', 0.62], fogDensity: 0.0022, window: '#2F3C7E', room: '#E2D2EA', neon: 1, exposure: 1.04 },
];
