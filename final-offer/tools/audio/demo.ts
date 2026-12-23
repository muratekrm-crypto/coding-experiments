// npm run audio:demo [file]: one page to listen to everything, without a server or a network.
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { build } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const target = resolve(process.argv[2] ?? join(import.meta.dirname, '../../shots/audio-demo.html'))
const folder = mkdtempSync(join(tmpdir(), 'fo-demo-'))
try {
  await build({ configFile: false, logLevel: 'warn', root: join(import.meta.dirname, 'demo'), publicDir: false, plugins: [viteSingleFile()], build: { outDir: folder, emptyOutDir: true, target: 'baseline-widely-available', reportCompressedSize: false } })
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(join(folder, 'index.html'), target)
} finally {
  rmSync(folder, { recursive: true })
}
console.log(`${target}, ${(statSync(target).size / 1e6).toFixed(2)} MB`)
