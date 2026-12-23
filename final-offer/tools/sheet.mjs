// Contact sheets of everything we draw: npm run sheet -- figures ref --day tue --black
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright') // installed globally
const root = resolve(import.meta.dirname, '..')

const help = `npm run sheet -- <kind> [groups or ids …] [options]

  figures ref            every figure of figures/ref.ts in six moods
  figures looker         one figure, larger
  strip looker hop       frames of an act (hop, gasp, lean …), of a change of mood (shocked …) or of a walk
  slides base            card slides without a card      cards base        the same on their cards
  frames                 the three card frames in four rarities, junk, back
  goods mon   sets shop  hands   props
  signs                  the cut signs on paper, hide and wood at 64, 32, 24 and 18 pixels
  ribbons                each ribbon on a card of the hand, and larger
  shopsigns              the signs of the themes on a bracket, and 60 pixels wide

  --day mon|tue|wed|thu|fri|night   whose lamp
  --black                solid silhouettes
  --quarter              a quarter of the size
  --flip                 facing left, as customers do on the stage
  --mood shocked         only this mood
  --scale 2              pixels per stage pixel
  --frames 12 --every 0.06          for strips
  --out dir              instead of shots/`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    day: { type: 'string' }, mood: { type: 'string' }, scale: { type: 'string' }, frames: { type: 'string' }, every: { type: 'string' },
    black: { type: 'boolean' }, quarter: { type: 'boolean' }, flip: { type: 'boolean' }, out: { type: 'string' }, help: { type: 'boolean' },
  },
})
const [kind, ...names] = positionals
if (values.help || !kind) {
  console.log(help)
  process.exit(kind || values.help ? 0 : 1)
}

const query = new URLSearchParams({ kind, names: names.join(' ') })
for (const [key, value] of Object.entries(values)) if (key !== 'out') query.set(key, value === true ? '' : value)

const code = await bundle()
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  page.on('console', (message) => console.log(message.text()))
  await page.setContent(`<style>${faces()}</style>`)
  await page.addScriptTag({ content: code })
  const picture = await page.evaluate(async (search) => {
    await Promise.all(['700 1em "Alegreya Sans"', '400 1em "Rakkas"'].map((face) => document.fonts.load(face)))
    return globalThis.sheets.show(search).toDataURL('image/png')
  }, query.toString())
  const folder = values.out ? resolve(values.out) : join(root, 'shots')
  mkdirSync(folder, { recursive: true })
  const tags = ['day', 'mood'].map((key) => values[key]).concat(['black', 'quarter', 'flip'].filter((key) => values[key]))
  const file = join(folder, `${[kind, ...names, ...tags].filter(Boolean).join('-')}.png`)
  writeFileSync(file, Buffer.from(picture.slice(picture.indexOf(',') + 1), 'base64'))
  console.log(relative(process.cwd(), file))
} finally {
  await browser.close()
}

async function bundle() {
  const [result] = [await build({
    root, configFile: false, publicDir: false, logLevel: 'error',
    build: { write: false, minify: false, target: 'esnext', lib: { entry: join(root, 'src/art/sheet.ts'), formats: ['iife'], name: 'sheets' } },
  })].flat()
  return result.output[0].code
}

function faces() {
  const face = (family, weight, file) => {
    const data = readFileSync(join(root, 'node_modules/@fontsource', file)).toString('base64')
    return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2')}`
  }
  return face('Alegreya Sans', 700, 'alegreya-sans/files/alegreya-sans-latin-700-normal.woff2') + face('Rakkas', 400, 'rakkas/files/rakkas-latin-400-normal.woff2')
}
