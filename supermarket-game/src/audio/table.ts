/** The sounds in the pack, as art/sound/build.py wrote them down. */
import table from './sounds.json';

export type SoundId = keyof typeof table;
/** Not in the pack, but made at the moment it is played. */
export type OwnId = `voice.${string}`;

/** What a sound belongs to. It decides loudness (docs/style.md 4.2), bus, and who gives way when many sound at once. */
export type Kind = 'hands' | 'till' | 'room' | 'steps' | 'people' | 'interface' | 'ambience';

export interface SoundInfo {
  kind: Kind;
  lufs: number;
  loop?: true;
  /** Hz of each take, if notes can be played on it. */
  pitch?: number[];
  /** First sample and number of samples of each take in the clip. */
  at: [number, number][];
}

export const RATE = 44100;
export const sounds = table as unknown as Readonly<Record<SoundId, SoundInfo>>;
export const soundIds = Object.keys(table) as SoundId[];

export type Bus = 'music' | 'hands' | 'room' | 'people' | 'interface' | 'ambience';

export const BUS_OF: Readonly<Record<Kind, Bus>> = {
  hands: 'hands',
  till: 'hands',
  room: 'room',
  // Not with the voices: who turns those down still wants to hear the floor.
  steps: 'room',
  people: 'room',
  interface: 'interface',
  ambience: 'ambience',
};
