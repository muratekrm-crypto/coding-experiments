// Plays scripts in a headless browser and brings the sound back: node tools/audio/render.ts out.wav script.json
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import type { Script } from './stage.ts'
import { writeWav } from './wav.ts'

/** One script file with everything in it, sounds included. */
export async function bundle(entry: string): Promise<string> {
  const result = await build({
    configFile: false, logLevel: 'error', root: import.meta.dirname, publicDir: false,
    build: { write: false, minify: true, target: 'baseline-widely-available', rollupOptions: { input: resolve(import.meta.dirname, entry), output: { format: 'iife' } } },
  })
  const [first] = 'output' in result ? [result] : Array.isArray(result) ? result : []
  const chunk = first?.output.find((file) => file.type === 'chunk')
  if (chunk?.type !== 'chunk') throw new Error(`${entry} gave no script`)
  return chunk.code
}

export interface Take { left: Float32Array; right: Float32Array; rate: number }
export interface Booth { play(script: Script): Promise<Take>; close(): Promise<void> }

export async function booth(): Promise<Booth> {
  const { chromium } = createRequire(import.meta.url)('playwright') // installed globally
  const folder = mkdtempSync(join(tmpdir(), 'fo-booth-'))
  writeFileSync(join(folder, 'booth.html'), `<!DOCTYPE html><meta charset="utf-8"><script>${(await bundle('stage.ts')).replaceAll('</script', '<\\/script')}</script>`)
  const browser = await chromium.launch()
  const page = await browser.newPage()
  page.on('pageerror', (error: Error) => console.error(`in the booth: ${error.message}`))
  await page.goto(pathToFileURL(join(folder, 'booth.html')).href)
  return {
    async play(script) {
      const text: string = await page.evaluate((s: Script) => window.performScript!(s), script)
      const pcm = Buffer.from(text, 'base64')
      const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2)
      const side = (offset: number): Float32Array => Float32Array.from({ length: samples.length / 2 }, (_, i) => samples[i * 2 + offset]! / 32767)
      return { left: side(0), right: side(1), rate: script.rate ?? 48000 }
    },
    async close() {
      await browser.close()
      rmSync(folder, { recursive: true })
    },
  }
}

if (process.argv[1] === import.meta.filename) {
  const [, , target, script] = process.argv
  if (!target || !script) throw new Error('usage: node tools/audio/render.ts out.wav script.json')
  const studio = await booth()
  try {
    const { left, right, rate } = await studio.play(JSON.parse(readFileSync(script, 'utf8')) as Script)
    writeWav(target, [left, right], rate)
  } finally {
    await studio.close()
  }
}
