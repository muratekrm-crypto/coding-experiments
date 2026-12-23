// The mixing desk: buses with volumes, the room, a gentle compressor, a limiter, and the tapes that sounds are played from.
// Works the same on a live and on an offline context.
import { sync, tapes } from './bank.ts'
import { between, dice, pick, type Random } from './random.ts'
import { room } from './room.ts'
import type { Tape } from './types.ts'

export type Bus = 'music' | 'effects' | 'voices'
export const decibels = (x: number): number => 10 ** (x / 20)

interface Take { buffer: AudioBuffer; start: number; length: number; gain: number; note: number; hard: number; lead: number }
export type Shelf = Record<string, Take[]>

/** Loudness of a sound played at level 0: about -14 LUFS at its loudest moment. */
const standard = decibels(-14)
const maxVoices: Record<Bus, number> = { music: 64, effects: 32, voices: 6 }

/** Unpacks the tapes. Needs no permission to make sound, so it can happen while the title is showing. */
export async function unpack(list: Tape[] = tapes): Promise<Shelf> {
  const shelf: Shelf = {}
  const ctx = new OfflineAudioContext(1, 1, 44100)
  for (const { takes, data } of list) {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    const buffer = await ctx.decodeAudioData(bytes.buffer)
    const shift = findClick(buffer) - sync
    for (const [name, entries] of Object.entries(takes)) {
      shelf[name] = entries.map(([start, length, gain, note, hard, lead]) => ({ buffer, start: start! + shift, length: length!, gain: gain!, note: note!, hard: hard!, lead: lead! }))
    }
  }
  return shelf
}

function findClick(buffer: AudioBuffer): number {
  const head = buffer.getChannelData(0).subarray(0, Math.round(buffer.sampleRate * 0.18))
  let best = 0
  head.forEach((x, i) => { if (Math.abs(x) > Math.abs(head[best]!)) best = i })
  return (best - 1.5) / buffer.sampleRate
}

/** A volume that knows its own past, so that it can be moved again in the middle of a move, live or offline. */
interface Fader {
  node: GainNode
  at(time: number): number
  /** Forgets everything planned after `time` and moves from there. */
  to(value: number, time: number, seconds: number): void
  /** Adds a move after those already planned. */
  then(value: number, time: number, seconds: number): void
}
function fader(ctx: BaseAudioContext, first: number): Fader {
  const node = ctx.createGain()
  node.gain.value = first
  let points: [time: number, value: number][] = [[-Infinity, first]]
  const at = (time: number): number => {
    const i = points.findLastIndex(([when]) => when <= time)
    const [[from, a], next] = [points[i]!, points[i + 1]]
    return next && from !== -Infinity ? a + ((next[1] - a) * (time - from)) / (next[0] - from) : a
  }
  function add(value: number, time: number, seconds: number): void {
    const [start, end, from] = [time, time + Math.max(0.005, seconds), at(time)]
    node.gain.setValueAtTime(from, start)
    node.gain.linearRampToValueAtTime(value, end)
    const past = points.findLastIndex(([when]) => when <= ctx.currentTime)
    points = [...points.slice(Math.max(0, past)).filter(([when]) => when < start), [start, from], [end, value]]
  }
  return {
    node, at,
    to(value, wanted, seconds) {
      const time = Math.max(wanted, ctx.currentTime)
      const now = at(time)
      node.gain.cancelScheduledValues(time)
      points = [...points.filter(([when]) => when < time), [time, now]]
      add(value, time, seconds)
    },
    then: add,
  }
}

/** A place on the desk with its own loudness, position and share of room. */
export interface Strip { bus: Bus; input: AudioNode; weight: Fader }

export interface How {
  at?: number
  /** dB, compared with the standard loudness. */
  level?: number
  /** MIDI note, for instruments. */
  note?: number
  /** How hard it is played, 0 to 1: picks the layer of the bank. Loudness is `level`. */
  hard?: number
  /** Semitones up or down, for things without a note; and how many semitones it may be off by chance. */
  shift?: number
  spread?: number
  pan?: number
  room?: number
  bus?: Bus
  strip?: Strip
  /** Cuts the sound after so many seconds, fading for `release`. */
  seconds?: number
  release?: number
  attack?: number
  /** Skips so many seconds of the take. */
  skip?: number
}

export interface Voice {
  source: AudioBufferSourceNode
  envelope: GainNode
  /** playbackRate that gives the wanted note. */
  rate: number
  start: number
  end: number
  stop(at: number, fade?: number): void
}

export interface Desk {
  ctx: BaseAudioContext
  random: Random
  play(name: string, how?: How): Voice | undefined
  /** Plays samples made on the spot, such as a mumble. */
  say(sound: Float32Array<ArrayBuffer>, rate: number, how?: How): Voice | undefined
  strip(bus: Bus, how: { level?: number; pan?: number; room?: number }): Strip
  volume(bus: Bus | 'master', value: number): void
  /** Presses a bus down by so many dB for so many seconds, then lets go in `recover`. */
  duck(bus: Bus, depth: number, seconds: number, recover?: number): void
  /** Puts off the work for a sound that is not needed before `at`, so that no frame has to do it all. */
  later(at: number, job: () => void): void
  /** Does the first piece of work that is needed before `until`. */
  work(until: number): void
}

export function desk(ctx: BaseAudioContext, shelf: Shelf, seed = 1): Desk {
  const random = dice(seed)
  const master = fader(ctx, 1)
  const sum = ctx.createGain()
  const hall = ctx.createConvolver()
  hall.normalize = false
  hall.buffer = room(ctx)
  hall.connect(sum)
  chain(ctx, sum).connect(master.node).connect(ctx.destination)

  const buses = Object.fromEntries((['music', 'effects', 'voices'] as const).map((id) => [id, bus()])) as Record<Bus, ReturnType<typeof bus>>
  const last = new Map<string, Take>()
  let jobs: { at: number; job: () => void }[] = []

  function bus() {
    const dry = ctx.createGain()
    const wet = ctx.createGain()
    const press = fader(ctx, 1)
    const volumes = [fader(ctx, 1), fader(ctx, 1)] as const
    dry.connect(press.node).connect(volumes[0].node).connect(sum)
    wet.connect(volumes[1].node).connect(hall)
    return { dry, wet, press, pressed: { depth: 0, until: 0 }, volumes, voices: [] as Voice[] }
  }

  /** Output with pan and room; returns the node to play into. */
  function place(id: Bus, first: AudioNode, pan: number, share: number): void {
    const out = ctx.createStereoPanner()
    out.pan.value = Math.max(-1, Math.min(1, pan))
    first.connect(out).connect(buses[id].dry)
    if (share <= 0) return
    const send = ctx.createGain()
    send.gain.value = share
    out.connect(send).connect(buses[id].wet)
  }

  function choose(name: string, how: How): Take | undefined {
    let takes = shelf[name]
    if (!takes?.length) return undefined
    const { note, hard = 0.7 } = how
    const nearness = Math.min(...takes.map((take) => Math.abs(take.hard - hard)))
    takes = takes.filter((take) => Math.abs(take.hard - hard) <= nearness + 0.01)
    if (note !== undefined) takes = takes.toSorted((a, b) => Math.abs(a.note - note) - Math.abs(b.note - note)).slice(0, 2)
    // An instrument alternates between its nearest take and the next one when both are close, everything else just avoids repeating itself.
    if (note !== undefined && takes[1] && Math.abs(takes[1].note - note) > 2.6) takes = takes.slice(0, 1)
    const fresh = takes.filter((take) => take !== last.get(name))
    const take = pick(random, fresh.length ? fresh : takes)
    last.set(name, take)
    return take
  }

  function start(source: AudioBufferSourceNode, take: Pick<Take, 'start' | 'length' | 'gain'>, rate: number, how: How, tone: AudioNode[] = []): Voice {
    const id = how.strip?.bus ?? how.bus ?? 'effects'
    const { voices } = buses[id]
    const at = Math.max(ctx.currentTime, how.at ?? ctx.currentTime)
    const skip = how.skip ?? 0
    const envelope = ctx.createGain()
    const loud = take.gain * standard * decibels(how.level ?? 0)
    if (how.attack) {
      envelope.gain.setValueAtTime(0, at)
      envelope.gain.linearRampToValueAtTime(loud, at + how.attack)
    } else envelope.gain.setValueAtTime(loud, at)
    source.playbackRate.setValueAtTime(rate, at)
    ;[...tone, envelope].reduce<AudioNode>((before, next) => before.connect(next), source)
    if (how.strip) envelope.connect(how.strip.input)
    else place(id, envelope, how.pan ?? 0, how.room ?? 0.12)

    let falling = { from: Infinity, tau: 1 }
    /** How loud the voice is at a moment, whatever has been asked of it before. */
    const loudAt = (time: number): number =>
      loud * (how.attack ? Math.min(1, Math.max(0, (time - at) / how.attack)) : 1) * (time > falling.from ? Math.exp((falling.from - time) / falling.tau) : 1)
    const voice: Voice = {
      source, envelope, rate, start: at, end: at + (take.length - skip) / rate,
      stop(when, fade = 0.02) {
        const from = Math.max(at, when, ctx.currentTime)
        if (from + fade >= voice.end) return
        envelope.gain.cancelScheduledValues(from)
        envelope.gain.setValueAtTime(loudAt(from), from)
        envelope.gain.setTargetAtTime(0, from, fade / 4)
        falling = { from, tau: fade / 4 }
        voice.end = from + fade * 2
        source.stop(voice.end)
      },
    }
    source.start(at, take.start + skip, take.length - skip)
    if (how.seconds !== undefined) voice.stop(at + how.seconds, how.release ?? 0.03)

    for (let i = voices.length - 1; i >= 0; i--) if (voices[i]!.end < ctx.currentTime) voices.splice(i, 1)
    voices.push(voice)
    const playing = voices.filter((one) => one.start <= at && one.end > at)
    if (playing.length > maxVoices[id]) playing[0]!.stop(at, 0.015)
    return voice
  }

  return {
    ctx, random,
    play(name, how = {}) {
      const take = choose(name, how)
      if (!take) return undefined
      const chance = how.spread ? between(random, -how.spread, how.spread) : 0
      const rate = 2 ** (((how.note !== undefined ? how.note - take.note : 0) + (how.shift ?? 0) + chance) / 12)
      const source = ctx.createBufferSource()
      source.buffer = take.buffer
      const at = (how.at ?? ctx.currentTime) - (how.note !== undefined && !how.skip ? Math.min(0.07, take.lead / rate) : 0)
      return start(source, take, rate, { ...how, at })
    },
    say(sound, rate, how = {}) {
      if (!sound.length) return undefined
      const source = ctx.createBufferSource()
      const buffer = ctx.createBuffer(1, sound.length, rate)
      buffer.copyToChannel(sound, 0)
      source.buffer = buffer
      return start(source, { start: 0, length: buffer.duration, gain: 1 / loudest(sound, rate) }, 2 ** ((how.shift ?? 0) / 12), { bus: 'voices', ...how }, presence(ctx))
    },
    strip(id, { level = 0, pan = 0, room: share = 0.2 }) {
      const weight = fader(ctx, 0)
      const trim = ctx.createGain()
      trim.gain.value = decibels(level)
      weight.node.connect(trim)
      place(id, trim, pan, share)
      return { bus: id, input: weight.node, weight }
    },
    volume(id, value) {
      const wanted = Math.max(0, Math.min(1, value))
      const faders = id === 'master' ? [master] : buses[id].volumes
      for (const one of faders) one.to(wanted, ctx.currentTime, 0.05)
    },
    duck(id, depth, seconds, recover = 0.7) {
      const at = ctx.currentTime
      const { press, pressed } = buses[id]
      const deepest = at < pressed.until ? Math.max(depth, pressed.depth) : depth
      buses[id].pressed = { depth: deepest, until: Math.max(at + seconds, pressed.until) }
      press.to(decibels(-deepest), at, 0.04)
      press.then(1, buses[id].pressed.until, recover)
    },
    later(at, job) {
      jobs = [...jobs, { at, job }].sort((a, b) => a.at - b.at)
    },
    work(until) {
      if (jobs[0] && jobs[0].at < until) jobs.shift()!.job()
    },
  }
}

/** Lifts the consonants of a mumble over the music, and takes away what the low sample rate leaves above them. */
function presence(ctx: BaseAudioContext): AudioNode[] {
  const clear = ctx.createBiquadFilter()
  clear.type = 'highshelf'
  clear.frequency.value = 1300
  clear.gain.value = 6
  const clean = ctx.createBiquadFilter()
  clean.type = 'lowpass'
  clean.frequency.value = 9000
  return [clear, clean]
}

/** Mean level of the loudest eighth of a second, as the bank is measured. */
function loudest(sound: Float32Array, rate: number): number {
  const size = Math.round(rate / 8)
  let top = 1e-6
  for (let from = 0; from < sound.length; from += size / 2) {
    let sum = 0
    const to = Math.min(sound.length, from + size)
    for (let i = from; i < to; i++) sum += sound[i]! ** 2
    top = Math.max(top, sum / size)
  }
  return Math.sqrt(top)
}

/** Compressor, limiter and a last soft edge. Browsers add loudness after compressing; that is taken out again. */
function chain(ctx: BaseAudioContext, input: AudioNode): AudioNode {
  const glue = ctx.createDynamicsCompressor()
  set(glue, { threshold: -20, knee: 12, ratio: 1.8, attack: 0.02, release: 0.25 })
  const wall = ctx.createDynamicsCompressor()
  set(wall, { threshold: -4, knee: 0, ratio: 20, attack: 0.001, release: 0.08 })
  const undo = ctx.createGain()
  undo.gain.value = decibels(-2)
  const edge = ctx.createWaveShaper()
  edge.curve = Float32Array.from({ length: 2049 }, (_, i) => soft(i / 1024 - 1))
  input.connect(glue).connect(wall).connect(undo).connect(edge)
  return edge
}
const set = (node: DynamicsCompressorNode, values: Record<'threshold' | 'knee' | 'ratio' | 'attack' | 'release', number>): void => {
  for (const [name, value] of Object.entries(values)) node[name as keyof typeof values].value = value
}
/** Straight up to 0.8, then bending; never above 0.96. */
const soft = (x: number): number => {
  const size = Math.abs(x)
  return size < 0.8 ? x : Math.sign(x) * (0.8 + 0.16 * Math.tanh((size - 0.8) / 0.16))
}
