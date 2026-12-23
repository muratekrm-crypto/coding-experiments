// Mumbling. Nobody in the bazaar says a word one could understand; everybody can be told apart with eyes shut.
import type { Desk } from './desk.ts'
import { resonances, speak, type Mouth, type Syllable } from './formant.ts'
import { between, dice, pick, type Random } from './random.ts'

export type Mood = 'curious' | 'tempted' | 'offended' | 'shocked' | 'leaving' | 'delighted'

interface VoiceDef extends Mouth {
  /** Hz, semitones the melody moves up or down, syllables in a second. */
  pitch: number
  range: number
  speed: number
  /** Syllables this mouth likes. */
  consonants: string
  vowels: string
  /** The tune of a sentence. */
  melody: keyof typeof melodies
  /** dB, and which side they speak from. */
  level: number
  pan?: number
  /** A second voice that answers, and through what. */
  other?: { voice: string; every: number }
  through?: 'telephone' | 'glass'
  /** Things that are heard between the words: takes of the bank, dB, and how often. */
  props?: { takes: string[]; level: number; often: number }
  /** Syllables in a word, and the pause after it in seconds. */
  words?: [least: number, most: number, pause: number]
  /** Semitones every single word slides on its way. */
  glide?: number
  /** Stops in the middle, thinks, begins again, and stops in the middle. */
  halts?: true
  /** How often the voice breaks and jumps up. */
  cracks?: number
  /** Never says more than so many syllables, whatever the line. */
  most?: number
  /** Sings on notes of the piece that is playing instead of talking: tiles of the carpet. */
  notes?: number[]
  /** Sleeps through most of it. */
  asleep?: true
}

/** From -1 to 1 for every place `x` (0 to 1) in a sentence. */
const melodies = {
  rise: (x: number) => -0.25 + 0.25 * Math.sin(5 * x) + 1.1 * Math.max(0, x - 0.55) / 0.45,
  fall: (x: number) => 0.7 - 1.4 * x + 0.3 * Math.sin(9 * x),
  chat: (x: number, random: Random) => 0.55 * Math.sin(2.6 * x + 0.6) + (random() - 0.5) * 0.9 - 0.45 * Math.max(0, x - 0.7) / 0.3,
  nag: (x: number, random: Random) => 0.6 * Math.sin(16 * x) + (random() - 0.5) * 0.7 + 0.3 * x,
  flat: (x: number, random: Random) => (random() - 0.5) * 0.35 - 0.4 * Math.max(0, x - 0.8),
  /** High, low, high, low, never where the last one was. */
  hop: (x: number, random: Random) => (Math.floor(x * 7.99) % 2 ? -0.7 : 0.6) + (random() - 0.5) * 0.8 - 0.5 * Math.max(0, x - 0.8) / 0.2,
}

export const voices: Record<string, VoiceDef> = {
  rifat: {
    pitch: 122, range: 4.5, speed: 6.6, consonants: 'mbdnyvbdg', vowels: 'aaoueı', melody: 'chat', level: -5, pan: -0.45,
    tract: 0.97, open: 0.62, breath: 0.12, nose: 0.05, rough: 0.14, edge: 0.5,
  },
  looker: {
    pitch: 238, range: 5, speed: 4.6, consonants: 'mhnywhl', vowels: 'uoüeö', melody: 'rise', level: -6, pan: 0.2,
    tract: 1.17, open: 0.5, breath: 0.62, nose: 0.1, rough: 0.04, edge: 0.15,
  },
  napper: {
    pitch: 112, range: 2.5, speed: 3.1, consonants: 'mmnhw', vowels: 'ııou', melody: 'flat', level: -8, pan: 0.2, asleep: true,
    tract: 0.95, open: 0.2, breath: 0.4, nose: 0.3, rough: 0.35, edge: 0.2,
  },
  phone: {
    pitch: 158, range: 3.5, speed: 5.2, consonants: 'yhmnby', vowels: 'eeaıi', melody: 'fall', level: -6, pan: 0.15, other: { voice: 'wife', every: 3 },
    tract: 1.03, open: 0.5, breath: 0.2, nose: 0.12, rough: 0.12, edge: 0.45,
  },
  wife: {
    pitch: 395, range: 7, speed: 10.5, consonants: 'tkdbytns', vowels: 'aeieaı', melody: 'nag', level: -12, pan: 0.42, through: 'telephone',
    tract: 1.24, open: 1, breath: 0.05, nose: 0.25, rough: 0.2, edge: 1,
  },
  hikmet: {
    pitch: 196, range: 0.4, speed: 2.7, consonants: 'mm', vowels: 'ou', melody: 'flat', level: -6, pan: -0.7, notes: [4, 2], props: { takes: ['glass', 'traymid'], level: -21, often: 0.5 },
    tract: 1, open: 0.35, breath: 0.15, nose: 0.25, rough: 0.05, edge: 0.3,
  },
  half: {
    pitch: 146, range: 3, speed: 7.8, consonants: 'pbdtpnk', vowels: 'öüeö', melody: 'chat', level: -6, pan: 0.2, halts: true,
    tract: 1.06, open: 0.55, breath: 0.08, nose: 0.1, rough: 0.05, edge: 0.6,
  },
  contra: {
    pitch: 206, range: 8, speed: 4.1, consonants: 'n', vowels: 'o', melody: 'hop', level: -6, pan: 0.2, words: [1, 1, 0.075], glide: -2.5,
    tract: 1.1, open: 0.7, breath: 0.1, nose: 0.2, rough: 0.08, edge: 0.55,
  },
  critic: {
    pitch: 172, range: 5.5, speed: 3.6, consonants: 'mnhnyl', vowels: 'aeöa', melody: 'fall', level: -7, pan: 0.2, words: [2, 4, 0.14], glide: -3.5,
    tract: 1.05, open: 0.5, breath: 0.1, nose: 0.8, rough: 0.02, edge: 0.5,
  },
  gambler: {
    pitch: 103, range: 3.5, speed: 11, consonants: 'tkrdtkr', vowels: 'aıau', melody: 'nag', level: -6, pan: 0.2, words: [4, 6, 0.2], props: { takes: ['rattle'], level: -15, often: 0.9 },
    tract: 0.93, open: 0.6, breath: 0.1, nose: 0, rough: 0.45, edge: 0.7,
  },
  auntie: {
    pitch: 184, range: 4, speed: 5, consonants: 'mlnydm', vowels: 'aüiea', melody: 'chat', level: -6, pan: 0.2, words: [2, 3, 0.09], glide: 1.2, props: { takes: ['coin', 'glass', 'keys', 'bead', 'knock'], level: -20, often: 0.8 },
    tract: 1.13, open: 0.45, breath: 0.35, nose: 0.12, rough: 0.05, edge: 0.15,
  },
  kid: {
    pitch: 345, range: 2.5, speed: 4.4, consonants: 'btdpmb', vowels: 'iaeo', melody: 'fall', level: -8, pan: 0.2, words: [1, 2, 0.08], cracks: 0.2,
    tract: 1.33, open: 0.75, breath: 0.2, nose: 0.1, rough: 0.06, edge: 0.45,
  },
  shy: {
    pitch: 284, range: 2, speed: 5.8, consonants: 'hhmh', vowels: 'uüı', melody: 'fall', level: -13, pan: 0.25, words: [1, 2, 0.22], most: 3,
    tract: 1.15, open: 0.12, breath: 1, nose: 0.15, rough: 0, edge: 0,
  },
  carat: {
    pitch: 262, range: 4, speed: 3.2, consonants: 'tkdts', vowels: 'iüei', melody: 'fall', level: -8, pan: 0.2, words: [1, 2, 0.13], through: 'glass',
    tract: 1.18, open: 0.6, breath: 0.12, nose: 0, rough: 0, edge: 0.9,
  },
  landlord: {
    pitch: 88, range: 2.5, speed: 2.3, consonants: 'm', vowels: 'ı', melody: 'fall', level: -9, pan: -0.6, most: 1, props: { takes: ['munch'], level: -26, often: 0.35 },
    tract: 0.9, open: 0, breath: 0.12, nose: 0.95, rough: 0.3, edge: 0.3,
  },
}

/** How a mood bends a voice: pitch, width of the melody, speed, loudness (dB), tension of the cords, and a last syllable that slides (semitones). */
const moods: Record<Mood, { pitch: number; range: number; speed: number; level: number; edge: number; slide: number }> = {
  curious: { pitch: 1, range: 1, speed: 1, level: 0, edge: 0, slide: 1.5 },
  tempted: { pitch: 0.95, range: 0.8, speed: 0.82, level: -1.5, edge: -0.1, slide: -1 },
  offended: { pitch: 1.1, range: 1.35, speed: 1.12, level: 2, edge: 0.25, slide: -4 },
  shocked: { pitch: 1.32, range: 1.6, speed: 1.25, level: 3, edge: 0.3, slide: 5 },
  leaving: { pitch: 0.92, range: 0.6, speed: 0.95, level: -3, edge: -0.1, slide: -3 },
  delighted: { pitch: 1.15, range: 1.5, speed: 1.15, level: 1.5, edge: 0.1, slide: 3 },
}

/** Syllables of a line of text: groups of vowels, without the silent e of "come". */
export const syllables = (line: string): number =>
  Math.max(1, line.toLowerCase().replace(/([aeiou][^aeiou\s]+)e\b/g, '$1').match(/[aeiouyâîûıöü]+/g)?.length ?? 1)

export interface MumbleHow { length?: number; mood?: Mood; seed?: number }
/** When the mouth opens, in seconds from now. Correct even when nothing can be heard. */
export interface Mumble { seconds: number; beats: number[] }

/** Nobody mumbles a long line to its end. */
const spoken = (length: number): number => Math.max(1, Math.round(length <= 9 ? length : Math.min(13, 9 + (length - 9) / 2)))

interface Phrase { voice: VoiceDef; at: number; plan: Syllable[] }

/** Writes down who says what when. `tile` gives the pitch of the carpet for those who sing. */
export function plan(who: string, how: MumbleHow, random: Random, tile: (n: number) => number): Phrase[] {
  const voice = voices[who] ?? voices.rifat!
  const mood = how.mood ?? 'curious'
  const length = spoken(how.length ?? 6)
  if (voice.notes) return [{ voice, at: 0, plan: sing(voice, voice.notes, random, tile) }]
  if (!voice.other) return [{ voice, at: 0, plan: sentence(voice, mood, length, random) }]
  // Two voices: a few syllables each, and the second one never waits until the first has finished.
  const phrases: Phrase[] = []
  let at = 0
  for (let left = length, other = false; left > 0; other = !other) {
    const speaker = other ? voices[voice.other.voice]! : voice
    const count = other ? voice.other.every * 2 : Math.min(left, voice.other.every)
    const part = sentence(speaker, other ? 'offended' : mood, count, random)
    phrases.push({ voice: speaker, at, plan: part })
    at += lengthOf(part) - (other ? 0.12 : 0.02)
    if (!other) left -= count
  }
  return phrases
}

const lengthOf = (part: Syllable[]): number => (part.length ? part.at(-1)!.at + part.at(-1)!.length : 0)

function sentence(voice: VoiceDef, mood: Mood, wanted: number, random: Random): Syllable[] {
  const { pitch, range, speed, slide } = moods[mood]
  const length = Math.min(wanted, voice.most ?? wanted)
  const [least, most, pause] = voice.words ?? [1, 3, 0.045]
  const middle = voice.halts && length > 3 ? Math.ceil(length * 0.6) - 1 : -1
  const list: Syllable[] = []
  let at = 0
  let word = 0
  for (let i = 0; i < length; i++) {
    if (word === 0) {
      if (i > 0) at += pause * between(random, 0.5, 1.5)
      word = least + Math.floor(random() * (most - least + 1))
    }
    word--
    const end = i === length - 1
    const cut = voice.halts && (end || i === middle)
    const x = length === 1 ? 0.7 : i / (length - 1)
    const crack = voice.cracks && random() < voice.cracks ? 2 ** (6 / 12) : 1
    const tone = crack * voice.pitch * pitch * 2 ** ((voice.range * range * melodies[voice.melody](x, random)) / 12)
    const seconds = (between(random, 0.82, 1.18) * (cut ? 0.7 : end ? 1.7 : word === 0 ? 1.12 : 1)) / (voice.speed * speed)
    const bend = cut ? 0 : (voice.glide ?? 0) + (end ? slide : between(random, -0.8, 0.4))
    list.push({
      at, length: seconds, from: tone, to: tone * 2 ** (bend / 12),
      // Clear at the beginning, then more and more to oneself: long lines must not tire anybody.
      loud: between(random, 0.75, 1) * (i === 0 ? 1.1 : 1) * (1 - 0.4 * Math.min(1, Math.max(0, i - 3) / 6)),
      consonant: i > 0 && voice.consonants.length > 1 && random() < 0.12 ? '' : pick(random, voice.consonants), vowel: pick(random, voice.vowels), ...(cut && { cut: true as const }),
    })
    at += seconds + (i === middle ? between(random, 0.24, 0.42) : 0)
  }
  return list
}

function sing(voice: VoiceDef, notes: number[], random: Random, tile: (n: number) => number): Syllable[] {
  return notes.map((note, i) => {
    let midi = tile(note)
    while (440 * 2 ** ((midi - 69) / 12) > voice.pitch * 1.42) midi -= 12
    const hz = 440 * 2 ** ((midi - 69) / 12)
    const step = 1 / voice.speed
    return { at: i * step, length: step * (i === notes.length - 1 ? 1.9 : 1), from: hz * 0.985, to: hz, loud: i === 0 ? 0.9 : 1, consonant: pick(random, voice.consonants), vowel: voice.vowels[i % voice.vowels.length]! }
  })
}

const [inhale, pause, exhale] = [1.05, 0.22, 0.95]
const breath = inhale + pause + exhale

/** One breath: in with a rattle, out with a whistle. */
function snore(voice: VoiceDef, rate: number, random: Random): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(breath * rate))
  const throat = resonances(3, rate)
  let phase = 0, whistle = 0, was = 0, drift = 0, before = 0, rattle = 0, swell = 0
  const keep = 1 - (2 * Math.PI * 260) / rate
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const noise = random() * 2 - 1
    drift += (random() - 0.5) * 0.004 - drift * 0.0005
    if (t < inhale) {
      // The soft palate flaps thirty times a second and lets the air through in puffs.
      const x = t / inhale
      if (i % 64 === 0) {
        ;[230 + 90 * x, 690 + 260 * x, 1750].forEach((f, n) => throat.tune(n, f, 90 + 70 * n))
        swell = 2.2 * Math.sin(Math.PI * x) ** 0.7
      }
      phase += (26 + 12 * x + 40 * drift) / rate
      const open = Math.max(0, Math.sin(2 * Math.PI * phase))
      const flap = open * open * open
      const puff = (noise * 0.8 + 0.35 * Math.sin(2 * Math.PI * voice.pitch * t)) * flap
      const air = throat.next(2, throat.next(1, throat.next(0, puff)))
      rattle = keep * (rattle + air - before)
      before = air
      out[i] = rattle * swell
    } else if (t > inhale + pause) {
      const x = (t - inhale - pause) / exhale
      whistle += (1520 - 520 * x + 30 * Math.sin(34 * t) + 900 * drift) / rate
      out[i] = (0.3 * Math.sin(2 * Math.PI * whistle) + 0.05 * (noise - was)) * Math.sin(Math.PI * x) * Math.min(1, x * 10)
    }
    was = noise
  }
  return out
}

/** Thin, near and a little broken. */
function telephone(sound: Float32Array, rate: number): Float32Array {
  const high = Math.exp((-2 * Math.PI * 750) / rate)
  const low = 1 - Math.exp((-2 * Math.PI * 3100) / rate)
  let before = 0, a = 0, b = 0, c = 0
  return sound.map((x) => {
    a = high * (a + x - before)
    before = x
    b += (Math.tanh(a * 5) - b) * low
    c += (b - c) * low
    return c
  })
}

/** Madam Carat: every word touches the rims of three thin glasses, and they go on when she has stopped. */
function onGlass(sound: Float32Array, rate: number): Float32Array {
  const out = new Float32Array(sound.length + Math.round(0.3 * rate))
  const rims = resonances(3, rate)
  ;[2093, 3140, 4710].forEach((f, n) => rims.tune(n, f, 7 + 3 * n))
  let before = 0, top = 1e-9
  for (let i = 0; i < out.length; i++) {
    const x = sound[i] ?? 0
    const tick = x - before
    before = x
    out[i] = rims.next(0, tick) + rims.next(1, tick) + 1.4 * rims.next(2, tick)
    top = Math.max(top, Math.abs(out[i]!))
  }
  return out.map((ring, i) => 0.7 * Math.tanh((3 * ring) / top) * Math.min(1, (out.length - i) / 600) + 0.45 * (sound[i] ?? 0))
}
const filters = { telephone, glass: onGlass }

const secondsOf = (phrases: Phrase[]): number => Math.max(...phrases.map(({ at, plan: part }) => at + lengthOf(part)))

const rate = 24000

/** The first mumble would be slow, because the browser has not learned the way yet. Better while the title is showing. */
export function warmUp(): void {
  const random = dice(1)
  for (const { voice, plan: part } of plan('phone', { length: 9 }, random, (n) => 62 + n)) speak(part, voice, rate, random)
}

/** Who says one thing after the other says it a little lower each time, until they have been quiet for a while. */
function weariness(desk: Desk, who: string, now: number): number {
  const mine = tired.get(desk) ?? new Map<string, { until: number; worn: number }>()
  tired.set(desk, mine)
  const old = mine.get(who)
  const worn = old && now < old.until ? Math.min(4, old.worn + 1.3) : 0
  mine.set(who, { until: now + 9, worn })
  return worn
}
const tired = new WeakMap<Desk, Map<string, { until: number; worn: number }>>()

/** Pockets clink, dice rattle, somebody chews: in the first pause between two words, or behind the last. */
function fidget(desk: Desk, { props, pan = 0, words }: VoiceDef, part: Syllable[], at: number): void {
  if (!props || desk.random() > props.often) return
  const gaps = part.slice(1).flatMap((s, i) => (s.at - part[i]!.at - part[i]!.length > (words?.[2] ?? 0.05) * 0.4 ? [part[i]!.at + part[i]!.length] : []))
  const spots = [...(gaps.length ? [pick(desk.random, gaps)] : []), lengthOf(part)]
  for (const spot of spots) desk.play(pick(desk.random, props.takes), { at: at + spot, level: props.level, pan, spread: 1.5, bus: 'voices' })
}

/** What is shouted out of the door: "Half price!", "My friend! Come back!" Pitches for a man of 122 Hz. */
const calls: Record<Shout, Syllable[]> = {
  half: [
    { at: 0, length: 0.19, from: 228, to: 236, loud: 0.9, consonant: 'h', vowel: 'a' },
    { at: 0.21, length: 0.42, from: 305, to: 205, loud: 1, consonant: 'p', vowel: 'a' },
  ],
  full: [
    { at: 0, length: 0.17, from: 205, to: 222, loud: 0.85, consonant: 'm', vowel: 'a' },
    { at: 0.18, length: 0.42, from: 300, to: 238, loud: 1, consonant: 'v', vowel: 'e' },
    { at: 0.86, length: 0.17, from: 226, to: 232, loud: 0.85, consonant: 'k', vowel: 'a' },
    { at: 1.04, length: 0.66, from: 340, to: 216, loud: 1, consonant: 'b', vowel: 'a' },
  ],
}
export type Shout = 'half' | 'full'

/** When the mouth opens in a shout. */
export const shouting = (way: Shout): Mumble => ({ seconds: lengthOf(calls[way]), beats: calls[way].map(({ at }) => at) })

/** Out of the door. The street gives it back twice, each time from farther away. */
export function shout(desk: Desk, who: string, way: Shout): void {
  const voice = voices[who] ?? voices.rifat!
  const higher = voice.pitch / voices.rifat!.pitch
  const mouth = { ...voice, open: 1, edge: 0.95, breath: 0.1, rough: Math.max(0.22, voice.rough) }
  const sound = speak(calls[way].map((s) => ({ ...s, from: s.from * higher, to: s.to * higher })), mouth, rate, desk.random) as Float32Array<ArrayBuffer>
  const now = desk.ctx.currentTime
  for (const [after, level, pan, room] of [[0, -1, -0.3, 0.35], [0.38, -18, 0.75, 1], [0.83, -26, 0.95, 1.2]] as const) desk.say(sound, rate, { at: now + after, level, pan, room })
}

export function mumble(desk: Desk | undefined, tile: (n: number) => number, who: string, how: MumbleHow = {}): Mumble {
  const random = desk && how.seed === undefined ? desk.random : dice(how.seed ?? who.length * 97 + (how.length ?? 6))
  const voice = voices[who]
  const mood = how.mood ?? 'curious'
  if (voice?.asleep && mood !== 'shocked' && mood !== 'offended') {
    const breaths = Math.max(1, Math.round((how.length ?? 6) / 7))
    const now = desk?.ctx.currentTime ?? 0
    for (let i = 0; i < breaths; i++) desk?.later(now + i * breath, () => void desk.say(snore(voice, rate, random), rate, { at: now + i * breath, level: voice.level, pan: voice.pan ?? 0, room: 0.2 }))
    desk?.work(now + 0.01)
    return { seconds: breaths * breath, beats: Array.from({ length: breaths * 2 }, (_, i) => Math.floor(i / 2) * breath + (i % 2 ? inhale + pause : 0)) }
  }
  const phrases = plan(who, how, random, tile)
  if (desk) {
    const { level, edge } = moods[mood]
    const now = desk.ctx.currentTime
    const worn = weariness(desk, who, now)
    desk.duck('music', 3, secondsOf(phrases) - 0.3)
    phrases.forEach(({ voice: speaker, at, plan: part }, i) => {
      const say = (): void => {
        const sound = speak(part, { ...speaker, edge: Math.max(0, Math.min(1, speaker.edge + edge)) }, rate, random)
        const heard = speaker.through ? filters[speaker.through](sound, rate) : sound
        desk.say(heard as Float32Array<ArrayBuffer>, rate, { at: now + at, level: speaker.level + level - worn, pan: speaker.pan ?? 0, room: 0.18 })
      }
      if (i) desk.later(now + at, say)
      else say()
      fidget(desk, speaker, part, now + at)
    })
  }
  return { seconds: secondsOf(phrases), beats: phrases.flatMap(({ at, plan: part }) => part.map((s) => at + s.at)) }
}
