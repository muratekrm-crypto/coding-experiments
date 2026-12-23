// npm run audio:check: plays everything offline and measures it. Prints tables; fails when a number leaves its limits.
//   node tools/audio/check.ts [cues | voices | music | a piece …] [folder for the WAV files]
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { CueName } from '../../src/audio/cues.ts'
import { pieces } from '../../src/audio/index.ts'
import { steps } from '../../src/audio/notation.ts'
import { sequencer, type Wish } from '../../src/audio/sequencer.ts'
import { everybody, type PieceDef } from '../../src/audio/types.ts'
import { voices } from '../../src/audio/voices.ts'
import { loudness } from './measure.ts'
import { booth, type Take } from './render.ts'
import type { Line } from './stage.ts'
import { peak, pitch, RATE } from './synth/dsp.ts'
import { writeWav } from './wav.ts'

const known = ['cues', 'voices', 'music', ...Object.keys(pieces)]
const only = process.argv.slice(2).filter((word) => known.includes(word))
const keep = process.argv.slice(2).find((word) => !known.includes(word))
const wanted = (...names: string[]): boolean => !only.length || names.some((name) => only.includes(name))
const folder = keep ?? mkdtempSync(join(tmpdir(), 'fo-check-'))
if (keep) mkdirSync(keep, { recursive: true })

const problems: string[] = []
const studio = await booth()
const dB = (x: number): number => 20 * Math.log10(x + 1e-9)
const show = (x: number, width = 7): string => x.toFixed(1).padStart(width)

async function record(name: string, seconds: number, lines: Line[]): Promise<Take & { path: string; mono: Float64Array }> {
  const take = await studio.play({ seconds, lines, rate: RATE })
  const path = join(folder, `${name}.wav`)
  writeWav(path, [take.left, take.right], take.rate)
  return { ...take, path, mono: Float64Array.from(take.left, (x, i) => (x + take.right[i]!) / 2) }
}

/** Integrated loudness and true peak by ffmpeg's EBU R128 meter. */
function meter(path: string): { lufs: number; top: number } {
  const text = spawnSync('ffmpeg', ['-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
  const summary = text.slice(text.lastIndexOf('Summary'))
  return { lufs: Number(/I:\s+(-?[\d.]+)/.exec(summary)?.[1]), top: Number(/Peak:\s+(-?[\d.]+)/.exec(summary)?.[1]) }
}

function limit(what: string, value: number, low: number, high: number): void {
  if (!(value >= low && value <= high)) problems.push(`${what}: ${value.toFixed(2)} is not between ${low} and ${high}`)
}

/** Loudest eighth of a second, highest sample, and when it has sunk 50 dB below its loudest moment. */
function anatomy(take: { left: Float32Array; right: Float32Array }): { loud: number; top: number; first: number; length: number } {
  const both = Float64Array.from(take.left, (x, i) => Math.hypot(x, take.right[i]!) * Math.sign(x + take.right[i]!) * Math.SQRT1_2)
  const block = RATE / 100
  const levels = Array.from({ length: Math.floor(both.length / block) }, (_, i) => Math.sqrt(both.subarray(i * block, (i + 1) * block).reduce((sum, x) => sum + x * x, 0) / block))
  const most = Math.max(...levels)
  return {
    loud: dB(loudness(both)), top: dB(Math.max(peak(take.left), peak(take.right))),
    first: levels.findIndex((x) => x > most / 10) / 100, length: (levels.findLastIndex((x) => x > most / 316) + 1) / 100,
  }
}

const examples: [CueName, object?][] = [
  ['hover'], ['pick'], ['play', { edge: 'price' }], ['play', { edge: 'charm' }], ['play', { edge: 'scheme' }], ['play', { edge: 'price', also: 'scheme' }], ['again', { n: 2 }], ['struck'], ['kept'],
  ['draw', { n: 1 }], ['draw', { n: 5 }], ['shuffle'], ['swallow'], ['card', { to: 'gone' }], ['card', { to: 'pocket' }], ['card', { to: 'hand' }], ['grow', { n: 1 }], ['look', { n: 3 }], ['draught'], ['numbers', { n: 5 }],
  ['bead', {}], ['bead', { last: true }], ['string', { beads: 3 }], ['string', { beads: 3, last: true }], ['beads', { from: 2, to: 4 }], ['beads', { from: 4, to: 2 }], ['move'], ['skipped'],
  ['price', { from: 100, to: 125 }], ['price', { from: 100, to: 900 }], ['price', { from: 100, to: 50 }], ['coins', { amount: 0 }], ['coins', { amount: 0.5 }], ['coins', { amount: 1 }],
  ['favour', { n: 1 }], ['favour', { n: 3 }], ['spend', { n: 1 }], ['spend', { n: 4 }], ['rung', { n: 1 }], ['rung', { n: 4 }], ['paid'], ['print'], ['tear'], ['stamp'], ['inflation'],
  ['tea'], ['sip'], ['glass', { full: true }], ['glass', { full: false }], ['extra', { n: 1 }], ['mark'], ['dice', { n: 6, got: 5 }], ['rule'],
  ['runner', { n: 5 }], ['step', { from: 0, to: 2 }], ['step', { from: 3, to: 5 }], ['step', { from: 4, to: 2 }], ['doorstep'], ['carry', { from: 0, to: 2 }], ['carry', { from: 2, to: 5 }], ['carry', { from: 2, to: 0 }],
  ['blocked', { by: 'glass' }], ['blocked', { by: 'stay' }], ['home', { tile: 1, x: 1.1 }], ['home', { tile: 3, x: 1.5 }], ['home', { tile: 5, x: 3 }], ['slap', { x: 1.5 }], ['slap', { x: 5 }], ['carpet', { n: 1 }], ['pull'],
  ['enter'], ['doorbell'], ['leave', { from: 4 }], ['gone'], ['seat', { i: 1 }], ['stand', { i: 1 }], ['focus', { i: 2 }], ['soft', { done: false }], ['soft', { done: true }],
  ['crowd', { size: 0.2 }], ['crowd', { size: 1 }], ['onlookers', { n: 2 }], ['applause', { size: 0.6 }], ['clap'],
  ['crunch', { size: 1 }], ['crunch', { size: 0.4 }], ['crunch', { size: 0.3 }], ['snap', { size: 1 }], ['plate', { size: 0.2 }], ['plate', { size: 0.4 }], ['plate', { size: 1 }], ['keys', { size: 0.5 }], ['keys', { size: 1 }],
  ['paper', { size: 0.5 }], ['paper', { size: 1 }], ['mm'], ['coins', { size: 0.14 }], ['coins', { size: 0.7 }], ['coins', { size: 1 }],
  ['meet'], ['shake', { n: 1, risk: 0 }], ['shake', { n: 8, risk: 0.6 }], ['hold', { n: 3, risky: true }], ['hold', { n: 3, risky: false }], ['flip', {}], ['break'], ['fingers'], ['saved'],
  ['lastcall'], ['shout', { way: 'half' }], ['shout', { way: 'full' }], ['turn', { half: true }], ['turn', { half: false }], ['flip', { good: true }], ['flip', { good: false }], ['dizzy'],
  ['sold', { x: 1.5 }], ['sold', { x: 30 }], ['record', { rank: 1 }], ['record', { rank: 3 }], ['button'], ['curtain', { open: true }], ['shutter'], ['lamp', { on: true }], ['lamp', { on: false }], ['flare'],
  ['end', { why: 'shop' }], ['end', { why: 'week' }],
]
/** What a cue leaves behind and somebody has to stop: the drummer, the itch of the doorstep. */
const after: Partial<Record<CueName, Line>> = { meet: [0.15, 'stop', 'dead'], shake: [0.15, 'stop', 'dead'], doorstep: [2.6, 'cue', 'relief'] }

/** Cues that answer the player's hand. */
const prompt: CueName[] = ['hover', 'pick', 'play', 'draw', 'swallow', 'bead', 'step', 'home', 'price', 'coins', 'meet', 'shake', 'break', 'flip', 'sold', 'button']

async function checkCues(): Promise<void> {
  console.log('\ncue                                  loud    peak   first  length')
  for (const [name, params = {}] of examples) {
    const label = `${name} ${JSON.stringify(params).replaceAll('"', '')}`
    const lines: Line[] = [[0.1, 'cue', name, params], ...(after[name] ? [after[name]] : [])]
    const take = await record(`cue-${label.replaceAll(/[^\w.]+/g, '-').replace(/-$/, '')}`, 5, lines)
    const { loud, top, first, length } = anatomy(take)
    console.log(`${label.padEnd(34)}${show(loud)} ${show(top)} ${show((first - 0.1) * 1000, 5)} ms ${show(length - 0.1, 5)} s`)
    limit(`${label} peak`, top, -60, -0.8)
    limit(`${label} loudness`, loud, -36, -10)
    if (prompt.includes(name)) limit(`${label} answers after ms`, (first - 0.1) * 1000, 0, 45)
    limit(`${label} end`, dB(peak(take.mono.subarray(-200))), -200, -60)
  }
}

async function checkVoices(): Promise<void> {
  console.log('\nvoice       loud    peak  length')
  for (const who of Object.keys(voices)) {
    const take = await record(`voice-${who}`, 6, [[0.1, 'mumble', who, { length: 7 }]])
    const { loud, top, length } = anatomy(take)
    console.log(`${who.padEnd(9)}${show(loud)} ${show(top)} ${show(length - 0.1, 6)} s`)
    limit(`${who} loudness`, loud, -26, -13)
    limit(`${who} peak`, top, -40, -2)
  }
}

const loop = (piece: PieceDef): number => (piece.form.split(' ').length * piece.bars * steps(piece.metre) * 60) / piece.tempo

async function checkPiece(piece: PieceDef): Promise<void> {
  console.log(`\n${piece.id}: ${loop(piece).toFixed(1)} s before it repeats`)
  const levels: number[] = []
  for (const tension of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    const { path } = await record(`${piece.id}-${tension * 10}`, 40, [[0, 'music', piece.id, { tension }]])
    const { lufs, top } = meter(path)
    levels.push(lufs)
    const parts = Object.entries(piece.parts).filter(([, { when }]) => tension >= when[0] && tension < when[1]).map(([id]) => id)
    console.log(`  tension ${tension.toFixed(1)} ${show(lufs)} LUFS ${show(top)} dB peak   ${parts.join(' ')}`)
    limit(`${piece.id} at ${tension} loudness`, lufs, -23, -15)
    limit(`${piece.id} at ${tension} peak`, top, -30, -1)
  }
  limit(`${piece.id} loudness from calm to tense`, Math.max(...levels) - Math.min(...levels), 0, 5)
  for (const gone of ['violin', 'ney', 'kanun', 'ud', 'drums'] as const) {
    const ensemble = everybody.slice(everybody.indexOf(gone) + 1)
    const { path } = await record(`${piece.id}-without-${gone}`, 20, [[0, 'music', piece.id, { tension: 0.6, ensemble: [...ensemble] }]])
    console.log(`  left: ${ensemble.join(', ').padEnd(30)} ${show(meter(path).lufs)} LUFS`)
  }
}

/** Plays one part alone and compares what sounds with what is written. */
async function checkTuning(piece: PieceDef, part: string, tension: number): Promise<void> {
  const wish: Partial<Wish> = { tension, layers: [part] }
  const written: { time: number; seconds: number; pitch: number }[] = []
  const reading = sequencer(piece, {
    weight: () => undefined,
    note(_, __, note, time, seconds) {
      if (seconds > 0.2 && note.pitch.length === 1 && (!note.ornament || note.ornament === 'above' || note.ornament === 'slide')) written.push({ time, seconds, pitch: note.pitch[0]! })
    },
  }, 0.1, wish)
  reading.run(38)
  const { mono } = await record(`${piece.id}-${part}`, 40, [[0, 'music', piece.id, wish]])
  const off = written.map(({ time, seconds, pitch: want }) => {
    const hz = 440 * 2 ** ((want - 69) / 12)
    const from = time + Math.min(0.12, seconds * 0.4)
    const heard = pitch(mono, hz, from, Math.min(0.08, (time + seconds - from) / 2.2))
    return 1200 * Math.log2(heard / hz)
  })
  const sorted = off.map(Math.abs).sort((a, b) => a - b)
  const [half, most] = [sorted[Math.floor(sorted.length / 2)]!, sorted[Math.floor(sorted.length * 0.9)]!]
  console.log(`  ${part.padEnd(8)} ${String(off.length).padStart(3)} notes, off by ${half.toFixed(1)} cents in the middle, ${most.toFixed(1)} for nine in ten`)
  limit(`${piece.id} ${part} tuning`, half, 0, 6)
  limit(`${piece.id} ${part} tuning, nine in ten`, most, 0, 18)
}

async function checkMusic(): Promise<void> {
  for (const piece of Object.values(pieces)) if (wanted('music', piece.id)) await checkPiece(piece)
  if (!wanted('music', 'monday')) return
  console.log('\ntuning')
  await checkTuning(pieces.monday!, 'tune', 0)
  await checkTuning(pieces.monday!, 'breath', 0.4)
  await checkTuning(pieces.monday!, 'fiddle', 0.6)
  await checkTuning(pieces.monday!, 'answer', 0.4)
}

try {
  if (wanted('cues')) await checkCues()
  if (wanted('voices')) await checkVoices()
  await checkMusic()
} finally {
  await studio.close()
  if (!keep) rmSync(folder, { recursive: true })
}
if (problems.length) {
  console.error(`\n${problems.join('\n')}`)
  process.exit(1)
}
console.log('\naudio: everything within its limits')
