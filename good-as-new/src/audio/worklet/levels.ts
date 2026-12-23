/** Loudness and distance, shared by the browser's graph and the tools that mix in Node. */

export const BUSES = ['engine', 'hands', 'street', 'voices', 'music', 'interface'] as const;
export type BusId = (typeof BUSES)[number];

/**
 * What each bus adds to what its voices give. Voices are made so that one metre away a normal,
 * close sound of their kind sits near -30 dB, which leaves them room for the rare loud moment.
 */
export const BUS_GAIN: Readonly<Record<BusId, number>> = {
  engine: 2.8,
  hands: 1,
  street: 0.7,
  voices: 1.4,
  music: 0.6,
  interface: 0.8,
};

/** These happen somewhere in the world and fill the room. The others are just there. */
export const IN_WORLD: Readonly<Record<BusId, boolean>> = {
  engine: true, hands: true, street: true, voices: true, music: true, interface: false,
};

/** These stay outside when the listener gets into the car, behind glass and tin that swallow treble. */
export const BEHIND_GLASS: Readonly<Record<BusId, boolean>> = {
  engine: true, hands: false, street: true, voices: false, music: false, interface: false,
};
export const GLASS = { hz: 700, gain: -14 } as const;

/** Metres within which nothing gets louder, and how quickly it fades beyond. */
export const NEAR = 1;
export const FADE = 0.8;

export function distanceGain(metres: number): number {
  return NEAR / (NEAR + FADE * (Math.max(NEAR, metres) - NEAR));
}

/** An echo depends far less on where you stand than the sound itself does. */
export function echoGain(metres: number): number {
  return Math.sqrt(distanceGain(metres));
}
