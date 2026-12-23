// Checks dist/index.html: node tools/build-check.mjs [screenshot.png]
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright') // installed globally
const maxBytes = 12e6 // architecture.md, section 9
const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src data: blob:; connect-src data: blob:"

const dist = resolve(import.meta.dirname, '../dist')
const page = join(dist, 'index.html')
const shot = process.argv[2]
const problems = []

const files = readdirSync(dist, { recursive: true })
if (files.length !== 1 || files[0] !== 'index.html') problems.push(`dist must hold only index.html, found: ${files.join(', ')}`)

const html = readFileSync(page, 'utf8')
const bytes = Buffer.byteLength(html)
if (bytes > maxBytes) problems.push(`${bytes} bytes, more than ${maxBytes}`)

const head = /^<!DOCTYPE html>\s*<html[^>]*>\s*<head>\s*<meta charset="utf-8"\s*\/?>\s*<title>Final Offer<\/title>\s*<meta name="claude:search" content="([^"]+)"\s*\/?>\s*<meta name="viewport" content="width=device-width, initial-scale=1"\s*\/?>/i.exec(html)
if (!head) problems.push('the page does not begin with doctype, charset, title, claude:search, viewport in this order')
else {
  const sentences = head[1].split(/[.!?](?:\s|$)/).filter(Boolean).length
  if (head[1].length >= 600 || sentences < 2 || sentences > 4) problems.push(`description: ${head[1].length} characters, ${sentences} sentences`)
}

const temp = mkdtempSync(join(tmpdir(), 'fo-check-'))
const strict = join(temp, 'index.html')
writeFileSync(strict, html.replace(/<head>/i, () => `<head><meta http-equiv="Content-Security-Policy" content="${csp}">`))

const browser = await chromium.launch()
try {
  await open('as built', page, shot)
  await open('under a strict policy', strict)
} finally {
  await browser.close()
  rmSync(temp, { recursive: true })
}

if (problems.length) {
  console.error(problems.map((problem) => `build-check: ${problem}`).join('\n'))
  process.exit(1)
}
console.log(`build-check: ok, one file, ${(bytes / 1e6).toFixed(2)} MB`)

async function open(label, file, screenshot) {
  const url = pathToFileURL(file).href
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, offline: true })
  const tab = await context.newPage()
  await tab.route('**/*', (route) => (route.request().url() === url ? route.continue() : route.abort()))
  tab.on('request', (request) => {
    if (request.url() !== url && !/^(data|blob):/.test(request.url())) problems.push(`${label}: requests ${request.url()}`)
  })
  tab.on('websocket', (socket) => problems.push(`${label}: opens ${socket.url()}`))
  tab.on('pageerror', (error) => problems.push(`${label}: ${error}`))
  tab.on('console', (message) => message.type() === 'error' && problems.push(`${label}: console: ${message.text()}`))
  await tab.goto(url)
  await tab.waitForFunction(() => window.__booted === true, undefined, { timeout: 15_000 }).catch(() => problems.push(`${label}: did not boot in 15 s`))
  if (screenshot) await tab.screenshot({ path: screenshot })
  await context.close()
}
