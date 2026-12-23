import { describe, expect, it } from 'vitest'
import { sheets } from '../../src/art/art.ts'
import { flatten } from '../../src/art/path.ts'
import { boxOfSign, signHeight } from '../../src/art/sign.ts'
import { signs } from '../../src/art/signs.ts'
import { tokenize } from '../../src/view/engine/layout.ts'

describe('signs', () => {
  it.each(signs.map((def) => [def.id, def] as const))('%s fits its field and can be written between words', (id, def) => {
    const box = boxOfSign(def)
    expect(tokenize(`[${id}]`)).toEqual([{ kind: 'sign', id }])
    expect(sheets(def.art).every(({ d }) => flatten(d).every((run) => run.closed))).toBe(true)
    expect(box.w).toBeLessThanOrEqual(84.5)
    expect(box.h).toBeGreaterThan(signHeight * 0.55)
    expect(box.y).toBeGreaterThanOrEqual(-signHeight / 2 - 3)
    expect(box.y + box.h).toBeLessThanOrEqual(signHeight / 2 + 3)
  })
})
