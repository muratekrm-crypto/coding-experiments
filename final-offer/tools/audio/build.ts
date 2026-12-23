// npm run audio: makes every sound, lays them out on a few long tapes, packs those as MP3 into src/audio/bank.ts.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { loudness, lead } from './measure.ts'
import { sheets, type Recipe, type Sheet } from './recipes.ts'
import { add, peak, RATE, seconds, silence, type Sound } from './synth/dsp.ts'
import { writeWav } from './wav.ts'

const target = resolve(import.meta.dirname, '../../src/audio/bank.ts')
const limit = 2.5e6
const gap = 0.05
/** A click at a known place. Decoders add silence in front of an MP3, each its own amount; the engine looks for the click. */
const sync = { at: 0.05, start: 0.2 }

const round = (x: number, digits: number): number => Number(x.toFixed(digits))

function tape(recipes: Recipe[]): { sound: Sound; takes: Record<string, number[][]> } {
  const takes: Record<string, number[][]> = {}
  const all = silence(sync.start + recipes.reduce((sum, { sound }) => sum + sound.length / RATE + gap, 0))
  for (let i = 0; i < 4; i++) all[seconds(sync.at) + i] = [0.5, 0.98, 0.98, 0.5][i]!
  let at = sync.start
  for (const { name, sound, note = 0, hard = 1, slow } of recipes) {
    const level = 0.9 / peak(sound)
    add(all, sound, at, level)
    const length = sound.length / RATE
    ;(takes[name] ??= []).push([round(at, 4), round(length, 3), round(1 / (loudness(sound) * level), 3), note, hard, slow ? round(lead(sound), 3) : 0])
    at += length + gap
  }
  return { sound: all, takes }
}

function mp3(sound: Sound, quality: number): Buffer {
  const folder = mkdtempSync(join(tmpdir(), 'fo-audio-'))
  try {
    writeWav(join(folder, 'tape.wav'), [sound], RATE)
    execFileSync('ffmpeg', ['-v', 'error', '-i', join(folder, 'tape.wav'), '-ac', '1', '-c:a', 'libmp3lame', '-q:a', String(quality), '-map_metadata', '-1', '-id3v2_version', '0', join(folder, 'tape.mp3')])
    return readFileSync(join(folder, 'tape.mp3'))
  } finally {
    rmSync(folder, { recursive: true })
  }
}

function sheet({ id, quality, recipes }: Sheet): string {
  const started = performance.now()
  const { sound, takes } = tape(recipes())
  const data = mp3(sound, quality).toString('base64')
  console.log(`${id.padEnd(8)} ${String(Object.values(takes).flat().length).padStart(3)} takes ${(sound.length / RATE).toFixed(1).padStart(6)} s ${(data.length / 1000).toFixed(0).padStart(5)} kB  made in ${((performance.now() - started) / 1000).toFixed(1)} s`)
  const lines = Object.entries(takes).map(([name, list]) => `      ${name}: ${JSON.stringify(list)},`)
  return `  {\n    id: '${id}',\n    takes: {\n${lines.join('\n')}\n    },\n    data: '${data}',\n  },`
}

const code = `// Made by \`npm run audio\`. Do not edit: change tools/audio/recipes.ts and build again.
import type { Tape } from './types.ts'

export const sync = ${sync.at}
/** Takes are [start, length, gain to standard loudness, note, how hard, seconds before it speaks]. */
export const tapes: Tape[] = [
${sheets.map(sheet).join('\n')}
]
`
writeFileSync(target, code)
console.log(`bank     ${(code.length / 1e6).toFixed(2)} MB of ${limit / 1e6}`)
if (code.length > limit) process.exit(1)
