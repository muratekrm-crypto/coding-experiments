// The musicians. They read a note and decide how a hand, a bow or a breath would do it.
import type { Desk, How, Strip, Voice } from './desk.ts'
import type { Note } from './notation.ts'
import { between } from './random.ts'
import type { Instrument } from './types.ts'

type Stroke = [take: string, hard: number, level: number]
/** Letters of the drummers. The same letter means the same gesture on every drum, so that one can stand in for another. */
export const kits: Partial<Record<Instrument, Record<string, Stroke>>> = {
  darbuka: { D: ['dum', 1, 0], d: ['dum', 0.4, -6], T: ['tek', 1, -1], t: ['tek', 0.3, -6], K: ['ka', 0.8, -4], k: ['ka', 0.3, -10], S: ['slap', 1, -4], r: ['ka', 0.3, -11] },
  frame: { D: ['frame', 0.75, 0], d: ['frame', 0.75, -7], T: ['frametek', 0.7, -3], t: ['frametek', 0.7, -9], k: ['frametek', 0.7, -13], S: ['frametek', 0.7, 0], r: ['frametek', 0.7, -12] },
  davul: { D: ['davul', 1, 0], d: ['davul', 0.5, -6], T: ['knock', 1, -8], t: ['knock', 1, -13] },
  zil: { D: ['zil', 1, 0], T: ['zil', 1, -3], t: ['zilshut', 1, -5], k: ['zilshut', 1, -10] },
  hands: { D: ['clap', 1, 0], T: ['clap', 1, -3], t: ['palm', 1, -7], k: ['palm', 1, -12], S: ['clap', 1, -2] },
  tray: { D: ['traymid', 0.6, 0], d: ['traymid', 0.6, -6], T: ['tray', 0.9, -5], t: ['tray', 0.3, -9], K: ['trayheld', 0.7, -4], k: ['trayheld', 0.7, -9], S: ['tray', 0.9, -2], r: ['trayheld', 0.7, -10] },
}

/** Lowest and highest note of each, how far they stray in time (s) and in tune (semitones). */
const reach: Record<'violin' | 'ney' | 'kanun' | 'ud' | 'drone', [low: number, high: number, time: number, tune: number]> = {
  violin: [55, 88, 0.007, 0.04], ney: [59, 87, 0.009, 0.05], kanun: [54, 90, 0.004, 0.01], ud: [36, 77, 0.005, 0.03], drone: [33, 52, 0, 0],
}

const stray = (desk: Desk, amount: number): number => (between(desk.random, -1, 1) + between(desk.random, -1, 1)) * 0.5 * amount
const ratio = (from: number, to: number): number => 2 ** ((to - from) / 12)

export interface Hand { play(instrument: Instrument, note: Note, time: number, seconds: number): void; hush(at: number): void }

/** One musician at one strip of the desk. Remembers the last note, to damp it, to slur or to slide away from it. */
export function hand(desk: Desk, strip: Strip): Hand {
  let last: { voices: Voice[]; pitch: number; end: number } | undefined
  // Whoever takes over a line that lies too high for them plays all of it an octave lower, not only the notes that do not fit.
  let octave = 0
  let playing: Instrument | undefined

  function drum(instrument: Instrument, note: Note, time: number, seconds: number): void {
    const stroke = kits[instrument]?.[note.stroke!]
    if (!stroke) return
    const [take, hard, level] = stroke
    const hits = note.stroke === 'r' ? 4 : 1
    for (let i = 0; i < hits; i++) {
      desk.play(take, { strip, hard, at: time + (i * seconds) / hits + stray(desk, 0.004), level: level + stray(desk, 1.6) + (hits > 1 ? i : 0), spread: 0.18 })
    }
  }

  function fit(pitch: number, [low, high]: readonly [number, number, number, number]): number {
    while (pitch + octave < low) octave += 12
    while (pitch + octave > high) octave -= 12
    return pitch + octave
  }

  function pluck(instrument: 'ud' | 'kanun' | 'drone', note: Note, time: number, seconds: number): void {
    const own = reach[instrument]
    const at = time + stray(desk, own[2])
    const level = -11 * (1 - note.hard) + stray(desk, 1.2)
    // The finger that plays the next note leaves the string of the last one.
    for (const voice of last?.voices ?? []) voice.stop(at + (instrument === 'kanun' ? 0.09 : 0.012), instrument === 'kanun' ? 0.22 : 0.07)
    const voices: Voice[] = []
    const strike = (pitch: number, when: number, loud: number, hard = note.hard): Voice | undefined => {
      const voice = desk.play(instrument, { strip, at: when, note: pitch + octave + stray(desk, own[3]), hard, level: loud })
      if (voice) voices.push(voice)
      return voice
    }
    for (const pitch of note.pitch) fit(pitch, own)
    note.pitch.forEach((pitch, i) => {
      const when = at + i * 0.014
      if (note.ornament === 'tremolo') {
        const gap = 0.074
        const count = Math.max(2, Math.round(seconds / gap))
        for (let k = 0; k < count; k++) {
          const swell = Math.sin((Math.PI * (k + 0.6)) / count)
          strike(pitch, when + (k * seconds) / count + stray(desk, 0.004), level - 7 + 5 * swell + (k % 2 ? -1.5 : 0), 0.3)?.stop(when + ((k + 1) * seconds) / count + 0.01, 0.05)
        }
        return
      }
      const neighbour = note.ornament === 'above' ? note.above : note.ornament === 'below' ? note.below : undefined
      if (neighbour !== undefined) strike(neighbour, when - 0.062, level - 5, 0.3)?.stop(when - 0.004, 0.02)
      if (note.ornament === 'trill' && note.above !== undefined) {
        const beats = Math.max(1, Math.round(seconds / 0.15))
        for (let k = 1; k < beats; k++) strike(k % 2 ? note.above : pitch, when + (k * seconds) / beats, level - 3.5, 0.3)?.stop(when + ((k + 1) * seconds) / beats, 0.05)
      }
      const voice = strike(pitch, when, level)
      if (voice && note.ornament === 'slide' && last && Math.abs(last.pitch - pitch) < 8) bend(voice, last.pitch, pitch, 0.09)
    })
    // Strings ring on a little after the hand has left.
    if (instrument === 'drone') voices.push(...goOn('drone', { strip, note: fit(note.pitch[0]!, own), level }, voices[0]!, at + seconds, 1.4).slice(1))
    for (const voice of voices) voice.stop(at + seconds + (instrument === 'kanun' ? 0.3 : 0.12), 0.25)
    last = { voices, pitch: note.pitch.at(-1)!, end: at + seconds }
  }

  function bend(voice: Voice, from: number, to: number, seconds: number): void {
    const { playbackRate } = voice.source
    playbackRate.setValueAtTime(voice.rate * ratio(to, from), voice.start)
    playbackRate.linearRampToValueAtTime(voice.rate, voice.start + seconds)
  }

  function sing(instrument: 'violin' | 'ney', note: Note, time: number, seconds: number): void {
    const own = reach[instrument]
    const at = time + stray(desk, own[2])
    const written = note.pitch[0]!
    const pitch = fit(written, own)
    const how = { strip, note: pitch + stray(desk, own[3]), level: -10 * (1 - note.hard) + stray(desk, 1) }
    const slurred = last !== undefined && !note.fresh && note.hard < 0.9 && time - last.end < 0.03
    for (const voice of last?.voices ?? []) voice.stop(at + (slurred ? 0.004 : -0.012), slurred ? 0.035 : 0.05)
    const voice = desk.play(instrument, { ...how, at, ...(slurred && { skip: 0.16, attack: 0.028 }) })
    if (!voice) return
    const { playbackRate } = voice.source
    const neighbour = note.ornament === 'above' ? note.above : note.ornament === 'below' ? note.below : undefined
    if (note.ornament === 'slide' && last && Math.abs(last.pitch - pitch) < 13) bend(voice, last.pitch, pitch, Math.min(0.14, seconds * 0.5))
    if (neighbour !== undefined) {
      const away = voice.rate * ratio(written, neighbour)
      playbackRate.setValueAtTime(away, voice.start)
      playbackRate.setValueAtTime(away, at + 0.05)
      playbackRate.linearRampToValueAtTime(voice.rate, at + 0.065)
    }
    if (note.ornament === 'trill' && note.above !== undefined) trill(voice, ratio(written, note.above), at, seconds)
    else if (instrument === 'ney' && seconds > 0.55) sway(voice, at, Math.min(seconds, voice.end - at))
    const voices = goOn(instrument, how, voice, at + seconds, 0.4)
    voices.at(-1)!.stop(at + seconds - 0.02, instrument === 'ney' ? 0.1 : 0.07)
    last = { voices, pitch, end: time + seconds }
  }

  /** A take is finite. A longer note goes on in the middle of a new one, hidden under a change of bow or breath. */
  function goOn(instrument: Instrument, how: How, first: Voice, until: number, overlap: number): Voice[] {
    const voices = [first]
    for (let voice = first; voice.end < until; ) {
      const change = voice.end - overlap
      const next = desk.play(instrument, { ...how, at: change, skip: overlap, attack: overlap * 0.6 })
      if (!next) break
      voice.stop(change + overlap * 0.2, overlap * 0.6)
      voices.push(next)
      voice = next
    }
    return voices
  }

  /** A finger that drops on the string and lifts, a little faster towards the end. */
  function trill({ source, rate }: Voice, up: number, at: number, seconds: number): void {
    let high = false
    for (let t = 0.09, gap = 0.085; t < seconds - 0.06; t += gap, gap = Math.max(0.058, gap * 0.97)) {
      source.playbackRate.setValueAtTime(rate * (high ? up : 1), at + t)
      source.playbackRate.linearRampToValueAtTime(rate * (high ? 1 : up), at + t + 0.012)
      high = !high
    }
    source.playbackRate.setValueAtTime(rate, at + seconds - 0.05)
  }

  /** The player's head moves over the rim: pitch and breath sway together, late and never quite even. */
  function sway({ source, rate }: Voice, at: number, seconds: number): void {
    const from = 0.35
    const length = seconds - from - 0.03
    if (length < 0.15) return
    const speed = between(desk.random, 4.6, 5.4)
    const curve = Float32Array.from({ length: Math.ceil(length * 40) }, (_, i) => {
      const t = i / 40
      return rate * 2 ** ((0.17 * Math.min(1, t / 0.5) * Math.sin(2 * Math.PI * speed * t)) / 12)
    })
    source.playbackRate.setValueCurveAtTime(curve, at + from, length)
  }

  return {
    play(instrument, note, time, seconds) {
      if (instrument !== playing) octave = 0
      playing = instrument
      if (note.stroke) drum(instrument, note, time, seconds)
      else if (instrument === 'violin' || instrument === 'ney') sing(instrument, note, time, seconds)
      else if (instrument === 'ud' || instrument === 'kanun' || instrument === 'drone') pluck(instrument, note, time, seconds)
    },
    hush(at) {
      for (const voice of last?.voices ?? []) voice.stop(at, 0.04)
      last = undefined
    },
  }
}
