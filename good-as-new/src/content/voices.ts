/**
 * Twenty-two throats, and what their owners have made of them. The numbers go into
 * `src/audio/voice.ts`; who these people are is in docs/design/people.md.
 */

export interface VoiceTraits {
  /** From the folds to the lips, in centimetres. Women have about 14.7, men 17. */
  size: number;
  /** The voice at rest, in hertz. */
  pitch: number;
  /** 0 to 1: air that gets past the folds, gravel, hands that shake, talking through the nose. */
  breath: number;
  rough: number;
  shake: number;
  nasal: number;
  /** -1 soft, 1 squeezed. */
  press: number;
  /** Semitones, six times a second. */
  vibrato: number;
  /** What an s sounds like: 0.4 with somebody else's teeth, 1.7 through a gap. */
  teeth: number;
  /** Decibels, so that everybody is equally loud before they decide not to be. */
  level: number;
  /** Against most people's six syllables a second. */
  speed: number;
  /** How far the voice goes up and down in a sentence, in semitones. */
  range: number;
  /** How far the mouth opens, and how sharp its consonants are. */
  reach: number;
  crisp: number;
  /** 0 to 1: crackle at the end of a sentence, and looking for words. */
  creak: number;
  halts: number;
  tune: 'plain' | 'sells' | 'rocks' | 'reads' | 'drawls' | 'sings' | 'curls' | 'mutters' | 'lifts' | 'explains';
  /** What they do when they aren't saying anything. */
  habit: 'tut' | 'hum' | 'chuckle' | 'slurp' | 'sigh' | 'cough' | 'shell' | 'sniff' | 'smack' | 'gasp' | 'note' | 'grunt' | 'puff';
  /** Sounds they are fond of. */
  likes?: string;
  few?: number;
  /** Their noises swell and fall like a sea. */
  waves?: number;
  cracks?: number;
  /** Can't hear himself. */
  deaf?: boolean;
  seed: number;
  /** Doing a noise: 0 looks at the floor, 1 gives a performance. */
  show: number;
  /** How well they hit it. */
  care: number;
  /** Seconds in one breath. */
  wind: number;
}

export const voices = {
  // ---- the street ----

  /** A cupboard with a door that sticks. Too loud when it's quiet, too quiet when it's loud. */
  sabri: {
    size: 19.3, pitch: 107, breath: 0.38, rough: 0.6, shake: 0.65, nasal: 0.05, press: 0.2, vibrato: 0, teeth: 0.5, level: 3,
    speed: 0.78, range: 4, reach: 1.05, crisp: 0.95, creak: 0.7, halts: 0, tune: 'plain', habit: 'slurp', likes: 'kd', deaf: true, seed: 1,
    show: 0.55, care: 1, wind: 3.4,
  },
  /** Up and over on every last syllable. Three conversations at once, in one breath. */
  melek: {
    size: 14.9, pitch: 200, breath: 0.04, rough: 0.2, shake: 0.4, nasal: 0.1, press: 0.1, vibrato: 0, teeth: 0.7, level: -3,
    speed: 1.14, range: 9, reach: 1, crisp: 0.9, creak: 0.2, halts: 0, tune: 'rocks', habit: 'tut', likes: 'yl', seed: 2,
    show: 0.6, care: 0.55, wind: 4,
  },
  /** Quick, bright, whistles a little on every s. */
  zeyno: {
    size: 14.2, pitch: 238, breath: 0.2, rough: 0, shake: 0, nasal: 0, press: 0.15, vibrato: 0, teeth: 1.7, level: -4.5,
    speed: 1.24, range: 8, reach: 1.05, crisp: 1, creak: 0.1, halts: 0.05, tune: 'plain', habit: 'smack', likes: 'zt', seed: 3,
    show: 0.95, care: 1, wind: 5.5,
  },
  /** Smooth, clean, well pressed. */
  cengiz: {
    size: 16.8, pitch: 128, breath: 0.06, rough: 0, shake: 0, nasal: 0.12, press: 0.35, vibrato: 0, teeth: 1.1, level: 0.5,
    speed: 1.19, range: 4.5, reach: 0.95, crisp: 1.2, creak: 0.15, halts: 0, tune: 'explains', habit: 'cough', likes: 's', seed: 4,
    show: 0.12, care: 0.7, wind: 4.5,
  },
  /** Light, high, always on the way past. */
  seref: {
    size: 18.3, pitch: 163, breath: 0.48, rough: 0, shake: 0, nasal: 0.05, press: -0.15, vibrato: 0, teeth: 1, level: 0,
    speed: 1.27, range: 8.5, reach: 0.9, crisp: 1, creak: 0.1, halts: 0, tune: 'plain', habit: 'chuckle', likes: 'ş', seed: 5,
    show: 0.6, care: 0.8, wind: 4.5,
  },
  /** Numbers, through the nose, without looking up. */
  nurten: {
    size: 15, pitch: 170, breath: 0.12, rough: 0.1, shake: 0, nasal: 0.75, press: 0.15, vibrato: 0, teeth: 1, level: -0.5,
    speed: 1.03, range: 3.5, reach: 0.75, crisp: 1.05, creak: 0.6, halts: 0, tune: 'plain', habit: 'hum', likes: 'n', seed: 6,
    show: 0.1, care: 0.95, wind: 4,
  },
  /** Polished on the stomach. Every sentence has had one owner. */
  riza: {
    size: 16.3, pitch: 104, breath: 0.25, rough: 0.25, shake: 0, nasal: 0.3, press: -0.1, vibrato: 0, teeth: 0.9, level: 2.5,
    speed: 1.02, range: 8.5, reach: 1.05, crisp: 0.85, creak: 0.35, halts: 0, tune: 'drawls', habit: 'puff', likes: 'b', seed: 7,
    show: 0.85, care: 0.5, wind: 4,
  },
  /** Half a song. */
  vahit: {
    size: 17.9, pitch: 137, breath: 0.26, rough: 0.3, shake: 0.3, nasal: 0.1, press: 0, vibrato: 0.35, teeth: 0.8, level: 0.5,
    speed: 0.68, range: 5, reach: 1, crisp: 0.85, creak: 0.3, halts: 0, tune: 'sings', habit: 'hum', likes: 'v', seed: 8,
    show: 0.5, care: 0.95, wind: 5,
  },

  // ---- the customers ----

  /** Every word clearly to the back row, and none of them pushed. */
  hayri: {
    size: 16.3, pitch: 137, breath: 0.6, rough: 0.05, shake: 0.45, nasal: 0, press: -0.2, vibrato: 0, teeth: 0.8, level: 1,
    speed: 0.85, range: 6, reach: 1.05, crisp: 1.2, creak: 0.35, halts: 0.15, tune: 'explains', habit: 'cough', likes: 'r', seed: 9,
    show: 0.35, care: 1, wind: 3.6,
  },
  /** Gravel, sunflower seeds, and the important word drawn out over two junctions. */
  fikret: {
    size: 17.7, pitch: 113, breath: 0.04, rough: 0.45, shake: 0, nasal: 0.15, press: 0.3, vibrato: 0, teeth: 1, level: 1,
    speed: 1.26, range: 7.5, reach: 1.1, crisp: 0.95, creak: 0.8, halts: 0, tune: 'drawls', habit: 'shell', likes: 'ğy', seed: 10,
    show: 1, care: 0.92, wind: 5.5,
  },
  /** A voice made to reach the far end of a market. */
  bayram: {
    size: 18.9, pitch: 161, breath: 0.2, rough: 0.35, shake: 0, nasal: 0.05, press: 0.6, vibrato: 0, teeth: 1, level: -0.5,
    speed: 1.06, range: 11.5, reach: 1.2, crisp: 1.05, creak: 0, halts: 0, tune: 'sells', habit: 'gasp', likes: 'v', seed: 11,
    show: 1, care: 0.5, wind: 6.5,
  },
  /** Gloves, finger by finger. */
  perihan: {
    size: 14.4, pitch: 194, breath: 0.14, rough: 0, shake: 0.1, nasal: 0, press: -0.05, vibrato: 0, teeth: 1, level: -2.5,
    speed: 0.92, range: 3.5, reach: 0.85, crisp: 1.2, creak: 0.45, halts: 0, tune: 'explains', habit: 'hum', likes: 'f', seed: 12,
    show: 0.15, care: 1, wind: 4,
  },
  /** Read off a form. */
  rustu: {
    size: 17.6, pitch: 116, breath: 0.06, rough: 0, shake: 0, nasal: 0.65, press: 0.05, vibrato: 0, teeth: 1, level: 2.5,
    speed: 0.97, range: 2, reach: 0.85, crisp: 1.1, creak: 0.1, halts: 0, tune: 'reads', habit: 'sniff', likes: 't', seed: 13,
    show: 0.3, care: 0.85, wind: 4,
  },
  /** Low for a woman, tired, wide awake, out of the door already. */
  gulizar: {
    size: 15.5, pitch: 165, breath: 0.46, rough: 0.4, shake: 0, nasal: 0, press: 0.1, vibrato: 0, teeth: 1, level: 0.5,
    speed: 1.26, range: 4, reach: 0.95, crisp: 0.85, creak: 0.5, halts: 0, tune: 'plain', habit: 'sigh', likes: 'h', seed: 14,
    show: 0.55, care: 0.05, wind: 4,
  },
  /** Speaks on the notes of a scale, and so do her noises. */
  anahit: {
    size: 15.1, pitch: 224, breath: 0.2, rough: 0, shake: 0.2, nasal: 0, press: -0.1, vibrato: 0.2, teeth: 0.9, level: -3.5,
    speed: 0.86, range: 9, reach: 1, crisp: 1.1, creak: 0, halts: 0, tune: 'sings', habit: 'note', likes: 'm', seed: 15,
    show: 0.55, care: 0.95, wind: 5,
  },
  /** Goes up at the end? As if somebody might contradict? The voice jumps where the moustache isn't. */
  onur: {
    size: 16.5, pitch: 162, breath: 0.4, rough: 0, shake: 0, nasal: 0.15, press: -0.15, vibrato: 0, teeth: 1.1, level: -1.5,
    speed: 1.09, range: 9, reach: 0.85, crisp: 0.75, creak: 0.3, halts: 0.3, tune: 'lifts', habit: 'sniff', likes: 'b', cracks: 0.35, seed: 16,
    show: 0.6, care: 0.35, wind: 4,
  },
  /** Fourteen hours a day, and not to be overheard by the boss. */
  adem: {
    size: 17.6, pitch: 97, breath: 0.66, rough: 0.1, shake: 0, nasal: 0, press: -0.4, vibrato: 0, teeth: 1, level: 4.5,
    speed: 0.9, range: 4, reach: 0.8, crisp: 0.75, creak: 0.55, halts: 0.4, tune: 'mutters', habit: 'sigh', likes: 'l', seed: 17,
    show: 0.2, care: 0.75, wind: 3.2,
  },
  /** Low, fast, and already paying. */
  nevzat: {
    size: 18.8, pitch: 92, breath: 0.05, rough: 0.15, shake: 0, nasal: 0.05, press: 0.4, vibrato: 0, teeth: 1, level: 4.5,
    speed: 1.38, range: 5, reach: 0.9, crisp: 1.1, creak: 0.3, halts: 0, tune: 'plain', habit: 'puff', likes: 'g', seed: 18,
    show: 0.25, care: 0.6, wind: 3,
  },
  /** Ten words. The rest is wind. */
  salih: {
    size: 19.2, pitch: 82, breath: 0.35, rough: 0.35, shake: 0.1, nasal: 0, press: -0.15, vibrato: 0, teeth: 0.8, level: 5.5,
    speed: 0.7, range: 3, reach: 0.8, crisp: 0.7, creak: 0.9, halts: 0, tune: 'mutters', habit: 'grunt', likes: 'ov', few: 10, waves: 1, seed: 19,
    show: 0.65, care: 1, wind: 8,
  },
  /** Trembles on everything that can be held. The top notes aren't there any more, and he goes for them. */
  zeki: {
    size: 17.2, pitch: 173, breath: 0.22, rough: 0.15, shake: 0, nasal: 0.2, press: 0, vibrato: 0.9, teeth: 1, level: -2.5,
    speed: 0.8, range: 9, reach: 1.15, crisp: 0.9, creak: 0, halts: 0, tune: 'curls', habit: 'note', likes: 'c', cracks: 0.2, seed: 20,
    show: 1, care: 0.8, wind: 5.5,
  },
  /** Through a hole in a pane, over two running buses. Quick, and then once more so that you have it too. */
  bride: {
    size: 15.6, pitch: 238, breath: 0.12, rough: 0.12, shake: 0, nasal: 0.52, press: 0.55, vibrato: 0, teeth: 1.55, level: -3.5,
    speed: 1.6, range: 9.5, reach: 1.2, crisp: 1.2, creak: 0.15, halts: 0, tune: 'sells', habit: 'gasp', likes: 'tz', seed: 21,
    show: 1, care: 1, wind: 4.8,
  },
  /** Wet. He gets as far as the verb, and then his throat shuts. */
  bride_father: {
    size: 17.4, pitch: 134, breath: 0.42, rough: 0.2, shake: 0.55, nasal: 0.95, press: -0.1, vibrato: 0, teeth: 0.8, level: 1.5,
    speed: 0.88, range: 6.5, reach: 0.85, crisp: 0.8, creak: 0.6, halts: 0.65, tune: 'curls', habit: 'sniff', likes: 'm', cracks: 0.5, seed: 22,
    show: 0.3, care: 0.7, wind: 2.4,
  },
} satisfies Record<string, VoiceTraits>;

export type VoiceId = keyof typeof voices;

/** Whoever plays. Halfway between a man and a woman, because the game never says, and no longer young. */
export const yours: VoiceTraits = {
  size: 15.9, pitch: 158, breath: 0.2, rough: 0.12, shake: 0.12, nasal: 0.05, press: 0.05, vibrato: 0, teeth: 1, level: -1,
  speed: 1, range: 6, reach: 1, crisp: 1, creak: 0.3, halts: 0, tune: 'plain', habit: 'hum', seed: 21,
  show: 0.8, care: 1, wind: 5,
};
