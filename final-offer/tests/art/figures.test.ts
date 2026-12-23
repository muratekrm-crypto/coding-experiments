import { describe, expect, it } from 'vitest'
import { sheets } from '../../src/art/art.ts'
import { figures } from '../../src/art/cast.ts'
import { usualActs } from '../../src/art/moods.ts'
import { flatten } from '../../src/art/path.ts'
import { createRig, piecesOf, roleOf } from '../../src/art/rig.ts'
import { moods, type FigureDef, type Part, type Pose } from '../../src/art/types.ts'
import { inside, toEdge } from './geometry.ts'

const all = Object.values(figures)
const posesOf = (def: FigureDef): Pose[] => [
  ...Object.values(def.moods ?? {}),
  ...Object.values(def.acts ?? {}).flatMap((act) => act.beats.flatMap((beat) => beat.pose ?? [])),
]

/** How deep a point lies in the first piece of a part; negative when it is outside. */
function depthIn(part: Part, x: number, y: number): number {
  const first = Object.values(piecesOf(part))[0]!
  return Math.max(...sheets(first).map((sheet) => {
    const runs = flatten(sheet.d, 2)
    return toEdge(runs, x, y) * (inside(runs, x, y) ? 1 : -1)
  }))
}

describe.each(all.map((def) => [def.id, def] as const))('%s', (_, def) => {
  const names = new Set(['stand', ...def.parts.flatMap((part) => [part.id, roleOf(part)])])

  it('only poses parts and pieces it has', () => {
    for (const pose of posesOf(def)) {
      for (const key of [pose.turn, pose.move, pose.size, pose.show].flatMap((table) => Object.keys(table ?? {}))) expect(names).toContain(key)
      for (const [key, piece] of Object.entries(pose.show ?? {})) {
        for (const part of def.parts.filter((p) => p.id === key || roleOf(p) === key)) if (piece) expect(Object.keys(piecesOf(part))).toContain(piece)
      }
    }
  })

  it('has its joints pinned through both sheets', () => {
    for (const part of def.parts.filter((p) => p.pin)) {
      const below = def.parts.find((p) => p.id === part.on)!
      expect(depthIn(part, 0, 0), `${part.id} at its pin`).toBeGreaterThan(5)
      expect(depthIn(below, ...part.at), `${below.id} under the pin of ${part.id}`).toBeGreaterThan(3)
    }
  })

  it('stands in six moods and survives every act', () => {
    const rig = createRig(def)
    const seen = new Set<string>()
    for (const mood of moods) {
      rig.setMood(mood)
      rig.settle()
      seen.add(JSON.stringify(rig.shown.map(({ piece, m }) => [piece, m])))
      for (const act of Object.keys({ ...usualActs, ...def.acts })) {
        rig.kick(act)
        for (let i = 0; i < 20; i++) rig.step(1 / 30)
        expect(rig.shown.every(({ m }) => m.every((v) => Number.isFinite(v) && Math.abs(v) < 1500)), `${mood}, ${act}`).toBe(true)
      }
    }
    expect(seen.size).toBe(moods.length)
  })
})
