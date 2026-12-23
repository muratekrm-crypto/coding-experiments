// All spoken lines as a table to read: node tools/lines.mjs mon tricks1 > lines.md
import { readdirSync } from 'node:fs'
import { basename, resolve } from 'node:path'

const folder = resolve(import.meta.dirname, '../src/content/lines')
const files = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(folder).map((file) => basename(file, '.ts'))

console.log('| Speaker | Occasion | Line |\n|---|---|---|')
for (const file of files) {
  const { lines } = await import(resolve(folder, `${file}.ts`))
  for (const [speaker, occasions] of Object.entries(lines)) {
    for (const [occasion, list] of Object.entries(occasions)) {
      for (const line of list) console.log(`| ${speaker} | ${occasion} | ${line} |`)
    }
  }
}
