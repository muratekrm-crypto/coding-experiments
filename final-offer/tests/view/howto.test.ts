import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it('the manual shows the example as it really is', () => {
  const manual = readFileSync(join(import.meta.dirname, '../../docs/view-howto.md'), 'utf8')
  expect(manual).toContain(readFileSync(join(import.meta.dirname, 'demo/example.ts'), 'utf8'))
})
