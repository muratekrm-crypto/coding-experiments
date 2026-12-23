// Runs in the browser: plays a script of cues, music and voices into an offline context, as fast as the machine can.
import { cues, type CueName, type Kit } from '../../src/audio/cues.ts'
import { desk, unpack, type Shelf } from '../../src/audio/desk.ts'
import { pieces } from '../../src/audio/index.ts'
import { music, type MusicWish } from '../../src/audio/music.ts'
import { mumble, type MumbleHow } from '../../src/audio/voices.ts'

export type Line =
  | [at: number, what: 'cue', name: CueName, params?: object]
  | [at: number, what: 'music', piece: string, wish?: MusicWish]
  | [at: number, what: 'stop', how?: 'bar' | 'fade' | 'dead']
  | [at: number, what: 'mumble', who: string, how?: MumbleHow]
export interface Script { seconds: number; lines: Line[]; seed?: number; rate?: number }

let shelf: Shelf | undefined

/** Two channels of samples. The clock is stopped every tenth of a second, as the timer does in the game. */
async function perform({ seconds, lines, seed = 1, rate = 48000 }: Script): Promise<Float32Array[]> {
  shelf ??= await unpack()
  const ctx = new OfflineAudioContext(2, Math.round(seconds * rate), rate)
  const table = desk(ctx, shelf, seed)
  const kit: Kit = { desk: table, music: music(table, pieces) }
  const left = lines.toSorted((a, b) => a[0] - b[0])

  function tick(now: number): void {
    while (left[0] && left[0][0] <= now + 0.001) act(left.shift()!)
    kit.music.run(now + 0.4)
    table.work(now + 0.4)
  }
  function act([, what, name, more]: Line): void {
    if (what === 'cue') (cues[name as CueName] as (kit: Kit, params: unknown) => void)(kit, more ?? {})
    else if (what === 'music') kit.music.set(name as string, more as MusicWish)
    else if (what === 'stop') kit.music.stop(name as 'bar')
    else mumble(table, (n) => kit.music.tile(n), name as string, more as MumbleHow)
  }

  tick(0)
  const step = (128 * 38) / rate
  for (let t = step; t < seconds; t += step) {
    void ctx.suspend(t).then(() => {
      tick(ctx.currentTime)
      return ctx.resume()
    })
  }
  const buffer = await ctx.startRendering()
  return [buffer.getChannelData(0), buffer.getChannelData(1)]
}

declare global {
  interface Window { performScript?: (script: Script) => Promise<string> }
}

/** For the tools: 16-bit stereo as base64, which survives the trip out of the browser. */
window.performScript = async (script) => {
  const [left, right] = (await perform(script)) as [Float32Array, Float32Array]
  const pcm = new Int16Array(left.length * 2)
  left.forEach((x, i) => {
    pcm[i * 2] = Math.round(Math.max(-1, Math.min(1, x)) * 32767)
    pcm[i * 2 + 1] = Math.round(Math.max(-1, Math.min(1, right[i]!)) * 32767)
  })
  const bytes = new Uint8Array(pcm.buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}
