import { globSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { parseSync } from 'vite'
import { describe, expect, it } from 'vitest'

const src = resolve(import.meta.dirname, '../src')

/** What each layer may import besides itself (architecture.md, section 2). Files directly in src may import any layer. */
const allowed: Record<string, string[]> = {
  core: [],
  content: ['core'],
  sim: ['core', 'content'],
  art: [],
  audio: [],
  view: ['core', 'content', 'art', 'audio'],
  app: ['core', 'content', 'view', 'art', 'audio'],
}
const pure = ['core', 'content', 'sim']
const noPackages = ['core', 'content']
const banned = new Set([
  'Date', 'window', 'document', 'navigator', 'location', 'globalThis', 'self', 'localStorage', 'sessionStorage', 'indexedDB',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'Worker', 'performance', 'crypto', 'requestAnimationFrame', 'setTimeout',
  'setInterval', 'queueMicrotask', 'matchMedia', 'devicePixelRatio', 'AudioContext', 'Image', 'Audio', 'HTMLElement',
  'HTMLCanvasElement', 'OffscreenCanvas', 'Element', 'Node', 'Event', 'EventTarget', 'KeyboardEvent', 'PointerEvent',
])

type Node = Record<string, unknown> & { type: string }
const isNode = (x: unknown): x is Node => typeof x === 'object' && x !== null && typeof (x as Node).type === 'string'
const nameOf = (x: unknown): unknown => (isNode(x) ? (x.name ?? x.value) : undefined)

/** Everything a file breaks. `path` is relative to src. */
function problems(path: string, code: string): string[] {
  const found: string[] = []
  const layer = path.includes('/') ? path.slice(0, path.indexOf('/')) : ''
  if (layer && !allowed[layer]) return [`unknown layer "${layer}"`]
  const { program, errors } = parseSync(path, code)
  if (errors.length) return errors.map((e) => e.message)

  const declared = new Set<unknown>()
  const used = new Set<string>()

  function checkImport(from: string): void {
    if (!from.startsWith('.')) {
      if (noPackages.includes(layer)) found.push(`imports package "${from}"`)
      return
    }
    if (!/\.(ts|css)$/.test(from) && !from.includes('?')) found.push(`"${from}" lacks .ts`)
    const target = relative(src, join(src, dirname(path), from))
    if (target.startsWith('..')) return void found.push(`"${from}" leaves src`)
    const other = target.includes('/') ? target.slice(0, target.indexOf('/')) : ''
    if (layer && other !== layer && !allowed[layer]?.includes(other)) found.push(`${layer} imports ${other || target}`)
    if (!layer && other === 'sim') found.push('the game imports sim')
  }

  function walk(node: Node, parent?: Node, key?: string): void {
    const source = node.source
    if (isNode(source) && typeof source.value === 'string') checkImport(source.value)
    if (node.type === 'MemberExpression' && nameOf(node.object) === 'Math' && nameOf(node.property) === 'random') found.push('uses Math.random')
    if (node.type === 'Identifier' && typeof node.name === 'string') {
      const label = (key === 'property' || key === 'key') && !parent?.computed && !parent?.shorthand
      if (/^(ImportSpecifier|TSInterfaceDeclaration|TSTypeAliasDeclaration)$/.test(parent?.type ?? '')) declared.add(node.name)
      else if (!label) used.add(node.name)
    }
    for (const [k, value] of Object.entries(node)) {
      for (const child of Array.isArray(value) ? value : [value]) if (isNode(child)) walk(child, node, k)
    }
  }
  walk(program as unknown as Node)
  for (const name of used) if (banned.has(name) && !declared.has(name)) found.push(`uses ${name}`)
  return pure.includes(layer) ? found : found.filter((problem) => !problem.startsWith('uses '))
}

describe('layer rules', () => {
  const files = globSync('**/*.ts', { cwd: src })

  it('finds the source files', () => expect(files).toContain(join('core', 'index.ts')))

  it.each(files)('%s', (path) => {
    expect(problems(path, readFileSync(join(src, path), 'utf8'))).toEqual([])
  })
})

describe('the checker itself', () => {
  it.each([
    ['core/a.ts', `import { x } from '../content/index.ts'`],
    ['core/a.ts', `import type { X } from '../content/index.ts'`],
    ['core/a.ts', `type X = import('../content/index.ts').X`],
    ['core/a.ts', `const x = await import('../view/x.ts')`],
    ['core/a.ts', `import { Text } from 'pixi.js'`],
    ['content/a.ts', `export * from '../sim/index.ts'`],
    ['view/a.ts', `import { x } from '../content/index.ts'`],
    ['art/a.ts', `import { x } from '../core/index.ts'`],
    ['main.ts', `import { x } from './sim/index.ts'`],
    ['app/a.ts', `import { x } from './b'`],
    ['app/a.ts', `import { x } from './b.js'`],
    ['core/a.ts', `const x = Math.random()`],
    ['core/a.ts', `const x = Math['random']()`],
    ['sim/a.ts', `const x = Date.now()`],
    ['content/a.ts', `const x = { document }`],
    ['nowhere/a.ts', `export const x = 1`],
  ])('%s rejects %s', (path, code) => expect(problems(path, code)).not.toEqual([]))

  it.each([
    ['core/a.ts', `// Date and window\nexport const x = { document: 'Math.random' }.document`],
    ['core/a.ts', `import type { Event } from './b.ts'\nexport const x: Event[] = []`],
    ['core/a.ts', `export interface Event { e: string }\nexport type F = (e: Event) => void`],
    ['app/a.ts', `import { x } from '../view/x.ts'\nexport const now = Date.now() + Math.random()`],
  ])('%s accepts %s', (path, code) => expect(problems(path, code)).toEqual([]))
})
