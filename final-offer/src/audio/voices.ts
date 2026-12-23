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
  through?: 'telephone'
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
    pitch: 196, range: 0.4, speed: 2.7, consonants: 'mm', vowels: 'ou', melody: 'flat', level: -6, pan: -0.7, notes: [4, 2],
    tract: 1, open: 0.35, breath: 0.15, nose: 0.25, rough: 0.05, edge: 0.3,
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

interface Phrase { voice: VoiceDef; at: number; plan: Syllable[] }

/** Writes down who says what when. `tile` gives the pitch of the carpet for those who sing. */
export function plan(who: string, how: MumbleHow, random: Random, tile: (n: number) => number): Phrase[] {
  const voice = voices[who] ?? voices.rifat!
  const mood = how.mood ?? 'curious'
  const length = Math.max(1, Math.min(16, Math.round(how.length ?? 6)))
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

function sentence(voice: VoiceDef, mood: Mood, length: number, random: Random): Syllable[] {
  const { pitch, range, speed, slide } = moods[mood]
  const list: Syllable[] = []
  let at = 0
  let word = 0
  for (let i = 0; i < length; i++) {
    if (word === 0 && i > 0) at += between(random, 0.02, 0.07)
    if (word === 0) word = 1 + Math.floor(random() * 3)
    word--
    const end = i === length - 1
    const x = length === 1 ? 0.7 : i / (length - 1)
    const tone = voice.pitch * pitch * 2 ** ((voice.range * range * melodies[voice.melody](x, random)) / 12)
    const seconds = (between(random, 0.82, 1.18) * (end ? 1.7 : word === 0 ? 1.12 : 1)) / (voice.speed * speed)
    list.push({
      at, length: seconds, from: tone, to: tone * 2 ** ((end ? slide : between(random, -0.8, 0.4)) / 12),
      loud: between(random, 0.7, 1) * (i === 0 ? 1.1 : 1), consonant: i > 0 && random() < 0.12 ? '' : pick(random, voice.consonants), vowel: pick(random, voice.vowels),
    })
    at += seconds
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

const secondsOf = (phrases: Phrase[]): number => Math.max(...phrases.map(({ at, plan: part }) => at + lengthOf(part)))

const rate = 24000

/** The first mumble would be slow, because the browser has not learned the way yet. Better while the title is showing. */
export function warmUp(): void {
  const random = dice(1)
  for (const { voice, plan: part } of plan('phone', { length: 9 }, random, (n) => 62 + n)) speak(part, voice, rate, random)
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
    desk.duck('music', 3, secondsOf(phrases) - 0.3)
    phrases.forEach(({ voice: speaker, at, plan: part }, i) => {
      const say = (): void => {
        const sound = speak(part, { ...speaker, edge: Math.max(0, Math.min(1, speaker.edge + edge)) }, rate, random)
        const heard = speaker.through ? telephone(sound, rate) : sound
        desk.say(heard as Float32Array<ArrayBuffer>, rate, { at: now + at, level: speaker.level + level, pan: speaker.pan ?? 0, room: 0.18 })
      }
      if (i) desk.later(now + at, say)
      else say()
    })
  }
  return { seconds: secondsOf(phrases), beats: phrases.flatMap(({ at, plan: part }) => part.map((s) => at + s.at)) }
}
