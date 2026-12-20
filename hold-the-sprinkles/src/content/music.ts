// The jukebox's music (docs/SPEC.md, "Sound and music", Music): "a generative
// late-night diner band at 70 to 84 beats per minute: brushed-noise drums, a
// walking bass over a slow chord cycle, electric-piano chords with tremolo, an
// occasional vibraphone figure. Layers enter as progress grows."
//
// A mood is a row in this table. The rules that play it (src/audio/band.ts)
// read only the row: its tempo and swing, its key, the character of its chord
// cycle (which chords, how one leads to the next, how a cycle turns round), the
// comping rhythms it leans on, when each layer enters, what the Staff Party
// Fund's new records add, and the colour of the instruments as they are mixed.
// Nothing here is a tune: the band makes up its harmony, bass lines, voicings
// and figures from these rules and a seed, so that no two hours are alike.
//
// One mood ships (the core tier names one); the other two jukebox moods of the
// brief are rows still to come. Until a mood has a row, nothing names or
// offers it, and a stored choice with no row plays the first mood
// (docs/DECISIONS.md, the jukebox's band).

/** The chord qualities the band can voice. */
export type Quality = 'maj7' | '6' | 'm7' | 'm6' | '7' | 'm7b5';

/** The band's parts, in the order they are first heard. */
export type LayerId = 'keys' | 'bass' | 'brushes' | 'walk' | 'vibes' | 'kit';

/** A comping rhythm: hits at eighth-note positions in the bar (0 to 7, swung), each held this many eighths. */
export type CompPattern = readonly (readonly [at: number, eighths: number])[];

export interface MoodRow {
  id: 'morning' | 'lunch' | 'closing';
  /** Its name on the jukebox and in the settings (a string key). */
  name: string;
  /** Tempo, beats a minute (the brief's band: 70 to 84). */
  bpm: number;
  /** Where the off-beat eighth falls, as a share of the beat: 0.5 is straight, 0.667 a full triplet swing. */
  swing: number;
  /** The home key's tonic as a MIDI note in the piano's octave (53 is the F below middle C). */
  tonic: number;
  /** The chords the band knows: semitones above the key's tonic, and the quality it voices. */
  chords: Readonly<Record<string, readonly [number, Quality]>>;
  /** How a cycle opens: chord, weight. */
  openers: Readonly<Record<string, number>>;
  /** What may follow each chord, with weights: the character of the cycle. */
  moves: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /** How a cycle turns round to the next one (its last bars), with weights. */
  turnarounds: readonly { chords: readonly string[]; w: number }[];
  /** Bars in a chord cycle, and bars each chord is held (the slow cycle). */
  cycleBars: number;
  barsPerChord: number;
  /** Times a cycle comes round before a new one is made up (played differently each time). */
  plays: number;
  /** Share of a new cycle's first half kept from the cycle before, so the tune drifts rather than jumps. */
  keepHalf: number;
  /** When each part enters: the number of zones certified (progress). */
  layers: readonly { id: LayerId; zones: number }[];
  /** Comping rhythms and their weights, before the bass walks (calm) and after (lively). */
  comp: { readonly calm: readonly { p: CompPattern; w: number }[]; readonly lively: readonly { p: CompPattern; w: number }[] };
  /** Chance that a vibraphone figure starts in a two-bar slot, and the same once the new records are in. */
  vibes: { chance: number; recordsChance: number };
  /**
   * What the Staff Party Fund's "New records" add (D179: "The jukebox gets something new to play."): a bridge
   * in another key, this many semitones up, after every `bridgeEvery` cycles, and the vibraphone more often.
   */
  records: { bridgeShift: number; bridgeEvery: number };
  /** The instruments' colour as they are mixed. */
  colour: {
    /** The electric piano's tremolo: rate (Hz) and depth (0 none, 1 full). */
    tremoloHz: number;
    tremoloDepth: number;
    /** The vibraphone's motor: rate (Hz) and depth. */
    motorHz: number;
    motorDepth: number;
    /** Levels of each part in the mix (linear). */
    levels: { keys: number; bass: number; vibes: number; brush: number; kick: number; ride: number };
  };
}

// Comping rhythms, in swung eighths: what a pianist's left hand does under a slow tune.
const WHOLE: CompPattern = [[0, 8]];
const HALVES: CompPattern = [[0, 4], [4, 4]];
const LONG_SHORT: CompPattern = [[0, 6], [6, 2]];
const CHARLESTON: CompPattern = [[0, 2], [3, 4]];
const PUSH_FOUR: CompPattern = [[0, 5], [7, 3]];
const OFFBEATS: CompPattern = [[1, 3], [5, 3]];
const TWO_FOUR: CompPattern = [[2, 2], [6, 2]];
const LATE: CompPattern = [[3, 3], [6, 2]];
const LAY_OUT: CompPattern = [];

export const MOODS: readonly MoodRow[] = [
  {
    // Morning Shift: the first coffee. F major, unhurried, mostly the plain chords of the key, a
    // secondary dominant now and then, the minor iv for a sigh; a gentle tremolo.
    id: 'morning',
    name: 'music.morning',
    bpm: 76,
    swing: 0.6,
    tonic: 53,
    chords: {
      I: [0, 'maj7'],
      I6: [0, '6'],
      ii: [2, 'm7'],
      iii: [4, 'm7'],
      IV: [5, 'maj7'],
      V: [7, '7'],
      vi: [9, 'm7'],
      VI7: [9, '7'],
      II7: [2, '7'],
      III7: [4, '7'],
      iv: [5, 'm6'],
      bVII: [10, '7'],
    },
    openers: { I: 6, I6: 2, IV: 1 },
    moves: {
      I: { vi: 3, IV: 2.5, ii: 2, iii: 1.5, VI7: 1, I6: 0.5 },
      I6: { vi: 2, ii: 2, IV: 1.5, III7: 0.8 },
      ii: { V: 4, iii: 1, IV: 0.6, II7: 0.4 },
      iii: { vi: 3, VI7: 1.5, IV: 1.5, ii: 1 },
      IV: { V: 1.2, iii: 1.5, ii: 1.5, iv: 1, I: 1.2 },
      V: { I: 3, vi: 1.4, iii: 0.6, I6: 1 },
      vi: { ii: 3, IV: 2, II7: 1.5, iii: 0.5, V: 0.8 },
      VI7: { ii: 4, II7: 0.6 },
      II7: { V: 3, ii: 1 },
      III7: { vi: 4, VI7: 1 },
      iv: { I: 2.5, bVII: 1.5, I6: 1 },
      bVII: { I: 3, I6: 1 },
    },
    turnarounds: [
      { chords: ['ii', 'V'], w: 4 },
      { chords: ['II7', 'V'], w: 1.5 },
      { chords: ['IV', 'V'], w: 1 },
      { chords: ['iv', 'bVII'], w: 1 },
      { chords: ['vi', 'V'], w: 1 },
    ],
    cycleBars: 8,
    barsPerChord: 1,
    plays: 2,
    keepHalf: 0.45,
    layers: [
      { id: 'keys', zones: 1 },
      { id: 'bass', zones: 1 },
      { id: 'brushes', zones: 2 },
      { id: 'walk', zones: 3 },
      { id: 'vibes', zones: 5 },
      { id: 'kit', zones: 7 },
    ],
    comp: {
      calm: [
        { p: WHOLE, w: 3 },
        { p: HALVES, w: 2 },
        { p: LONG_SHORT, w: 1.5 },
        { p: PUSH_FOUR, w: 1 },
        { p: LATE, w: 0.6 },
        { p: LAY_OUT, w: 0.4 },
      ],
      lively: [
        { p: CHARLESTON, w: 2.5 },
        { p: HALVES, w: 1.2 },
        { p: PUSH_FOUR, w: 2 },
        { p: OFFBEATS, w: 1 },
        { p: TWO_FOUR, w: 1.2 },
        { p: LONG_SHORT, w: 1 },
        { p: LATE, w: 0.8 },
        { p: WHOLE, w: 0.6 },
        { p: LAY_OUT, w: 0.4 },
      ],
    },
    vibes: { chance: 0.3, recordsChance: 0.5 },
    records: { bridgeShift: 5, bridgeEvery: 2 },
    colour: {
      tremoloHz: 4.2,
      tremoloDepth: 0.24,
      motorHz: 3.6,
      motorDepth: 0.18,
      levels: { keys: 0.2, bass: 0.17, vibes: 0.18, brush: 0.11, kick: 0.13, ride: 0.07 },
    },
  },
];

/** The settings' music choice: Off, or a mood's id (a stored value may name a mood with no row yet). */
export type MusicChoice = 'off' | MoodRow['id'];

/** What the jukebox offers, in order: Off, then the moods that exist. */
export function musicChoices(): MusicChoice[] {
  return ['off', ...MOODS.map((m) => m.id)];
}

/** The mood a stored choice plays: none for Off; the first mood for a value with no row yet. */
export function moodFor(choice: string): MoodRow | null {
  if (choice === 'off') return null;
  return MOODS.find((m) => m.id === choice) ?? MOODS[0];
}

/** The choice as the jukebox shows it: Off, or the mood it plays (a value with no row shows the mood that plays). */
export function shownChoice(choice: string): MusicChoice {
  const m = moodFor(choice);
  return m ? m.id : 'off';
}

/** The next choice at the jukebox, one press on from `choice` (Off, the moods in order, then Off again). */
export function nextChoice(choice: string): MusicChoice {
  const all = musicChoices();
  const i = all.indexOf(shownChoice(choice));
  return all[(i + 1) % all.length];
}

/** The string key of a choice's name. */
export function choiceNameKey(choice: string): string {
  const m = moodFor(choice);
  return m ? m.name : 'music.off';
}
