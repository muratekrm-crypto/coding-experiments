import { describe, expect, it } from 'vitest'
import { pieces } from '../../src/audio/index.ts'
import { ladder, pitchOf, steps } from '../../src/audio/notation.ts'
import { kits } from '../../src/audio/players.ts'
import { compile, instrumentOf, sequencer, type Stage, type Wish } from '../../src/audio/sequencer.ts'
import { everybody, type PieceDef } from '../../src/audio/types.ts'

const piece: PieceDef = {
  id: 'test', metre: [2, 2, 3], tempo: 210, swing: 0.6, lean: [0, 10], scale: 'D E F# G A B C', tuning: {}, carpet: 'D5 E5', bars: 2, form: 'A B',
  parts: {
    tune: { by: ['ud', 'kanun'], when: [0, 2], level: 0, pan: 0, room: 0, play: { A: 'D4 E4 F#4 . . G4 - | A4 - - - - - -', B: 'D5 - - - - - -' } },
    far: { by: ['ney'], when: [0.5, 2], level: 0, pan: 0, room: 0, play: { '*': 'A4 . . . . . .' } },
    drum: { by: ['drums', 'tray'], when: [0, 2], level: 0, pan: 0, room: 0, play: { '*': 'D.t.t.' + '........' } },
  },
}
const step = 60 / 210
const bar = 7 * step

function listen() {
  const notes: { part: string; on: string; at: number; what: number | string; seconds: number }[] = []
  const weights: { part: string; gain: number; at: number }[] = []
  const stage: Stage = {
    note: (part, on, note, at, seconds) => void notes.push({ part, on, at, what: note.stroke ?? note.pitch[0]!, seconds }),
    weight: (part, gain, at) => void weights.push({ part, gain, at }),
  }
  return { notes, weights, stage, of: (part: string) => notes.filter((note) => note.part === part) }
}
function play(until: number, wish: Partial<Wish> = {}, chunk = 0.07) {
  const heard = listen()
  const clock = sequencer(piece, heard.stage, 1, wish)
  const end = until - step / 4 // well between two steps
  for (let now = 0; now < end; now += chunk) clock.run(Math.min(end, now + chunk + 0.4))
  return { ...heard, clock }
}

describe('the clock', () => {
  it('puts every note where it is written, with the lean of the bar', () => {
    const { of } = play(1 + bar * 2)
    expect(of('tune').map((note) => note.at)).toEqual([1, 1 + step + 0.01, 1 + 2 * step, 1 + 5 * step, 1 + bar].map((t) => expect.closeTo(t, 6)))
    expect(of('tune').map((note) => note.what)).toEqual([62, 64, 66, 67, 69])
    expect(of('tune')[3]!.seconds).toBeCloseTo(2 * step)
  })

  it('plays the same whether it is asked often or once', () => {
    expect(play(30, {}, 0.05).notes).toEqual(play(30, {}, 30).notes)
  })

  it('begins again without a gap or a doubled note', () => {
    const { of } = play(1 + bar * 12)
    const drum = of('drum').filter((note) => note.what === 'D').map((note) => note.at)
    expect(drum).toHaveLength(12)
    drum.slice(1).forEach((at, i) => expect(at - drum[i]!).toBeCloseTo(bar, 6))
    expect(of('tune').filter((note) => note.what === 62).map((note) => note.at)).toEqual([1, 1 + 4 * bar, 1 + 8 * bar].map((t) => expect.closeTo(t, 6)))
  })

  it('waits for the game after a long frame instead of playing everything at once', () => {
    const { notes, stage } = listen()
    const clock = sequencer(piece, stage, 1)
    clock.run(1.3, 0.9)
    const before = notes.length
    clock.run(9.4, 9)
    expect(notes.slice(before).every((note) => note.at >= 9)).toBe(true)
  })
})

it('goes on after a note that cannot be played', () => {
  const { notes, stage } = listen()
  let broken = true
  const clock = sequencer(piece, {
    ...stage,
    note(...note) {
      if (broken) throw new Error('no such string')
      stage.note(...note)
    },
  }, 1)
  expect(() => clock.run(1.2)).toThrow()
  broken = false
  clock.run(1 + bar)
  expect(notes[0]!.at).toBeGreaterThan(1.2)
})

describe('what the haggle wants', () => {
  it('is heard on the next bar line', () => {
    const { clock, weights, notes } = play(1 + step * 3)
    clock.wish({ tension: 0.8 })
    clock.run(1 + bar * 1.9)
    const came = weights.find((change) => change.part === 'far')!
    expect(came.at).toBeCloseTo(1 + bar, 6)
    expect(notes.filter((note) => note.part === 'far').map((note) => note.at)).toEqual([expect.closeTo(1 + bar, 6)])
    clock.wish({ tension: 0 })
    clock.run(1 + bar * 3.9)
    expect(weights.at(-1)).toEqual({ part: 'far', gain: 0, at: expect.closeTo(1 + 2 * bar, 6) })
  })

  it('is heard at once when asked for', () => {
    const { clock, weights } = play(1 + step * 3)
    clock.wish({ tension: 0.8, rate: 2 }, true)
    expect(weights.at(-1)!.at).toBeCloseTo(1 + 3 * step, 6)
    expect(clock.place().nextBar).toBeCloseTo(1 + 3 * step + 2 * step, 6)
  })

  it('plays faster without losing a step', () => {
    const { of } = play(1 + bar * 2, { rate: 2 })
    const drum = of('drum').filter((note) => note.what === 'D').map((note) => note.at)
    expect(drum[1]! - drum[0]!).toBeCloseTo(bar / 2, 6)
    expect(drum).toHaveLength(4)
  })

  it('lands on the first beat of a new section', () => {
    const { clock, notes } = play(1 + step * 3)
    const at = 1 + 4.7 * step
    clock.leap(at)
    clock.run(at + 0.1)
    expect(notes.at(-2)).toMatchObject({ part: 'tune', what: 74, at: expect.closeTo(at, 6) })
    expect(clock.place()).toMatchObject({ bar: 2, section: 'B' })
  })

  it('hands a tune on when its player has left, and drops what nobody can play', () => {
    expect(new Set(play(9, { ensemble: ['kanun', 'tray'] }).of('tune').map((note) => note.on))).toEqual(new Set(['kanun']))
    expect(new Set(play(9, { ensemble: ['tray'], tension: 1 }).notes.map((note) => `${note.part} ${note.on}`))).toEqual(new Set(['drum tray']))
  })

  it('remembers a player who has left, and only then', () => {
    const memory: PieceDef = { ...piece, parts: { ...piece.parts, memory: { ...piece.parts.drum!, without: 'ud' } } }
    const heard = (ensemble: Wish['ensemble']) => {
      const { stage, of } = listen()
      sequencer(memory, stage, 0, { ensemble }).run(3)
      return of('memory').length
    }
    expect(heard(everybody)).toBe(0)
    expect(heard(['drums', 'tray'])).toBeGreaterThan(0)
  })

  it('lets somebody say goodbye alone, leaves one bar empty and goes on without them', () => {
    const last: PieceDef = { ...piece, farewell: 'goodbye', parts: { ...piece.parts, goodbye: { by: ['ud'], when: [0, 2], level: 0, pan: 0, room: 0, play: { '*': 'G4 - - - - - - | E4 - - - - - -' } } } }
    const { notes, stage, of } = listen()
    const clock = sequencer(last, stage, 0)
    clock.run(bar * 0.5)
    expect(of('goodbye')).toHaveLength(0)
    clock.wish({ goodbye: 'ud' })
    clock.run(bar * 8.9)
    const between = (from: number, to: number) => notes.filter(({ at }) => at > (from - 0.05) * bar && at < (to - 0.05) * bar)
    expect(between(1, 3).map(({ part, what }) => [part, what])).toEqual([['goodbye', 67], ['goodbye', 64]])
    expect(between(3, 4)).toEqual([])
    expect(between(4, 5)[0]).toMatchObject({ part: 'tune', on: 'kanun', what: 74 })
    expect(notes.filter(({ at, on }) => at > 4 * bar && on === 'ud')).toEqual([])
  })

  it('plays only the layers that are asked for', () => {
    expect(new Set(play(9, { layers: ['drum'] }).notes.map((note) => note.part))).toEqual(new Set(['drum']))
  })
})

describe.each(Object.values(pieces).map((p) => [p.id, p] as const))('%s', (_, written) => {
  const score = compile(written)

  it('has at least four layers, and one that is always there', () => {
    const parts = Object.values(written.parts)
    expect(parts.length).toBeGreaterThanOrEqual(4)
    for (let tension = 0; tension <= 1; tension += 0.05) expect(parts.filter(({ when }) => tension >= when[0] && tension < when[1]).length).toBeGreaterThanOrEqual(2)
  })

  it('stays in its scale and on its drums', () => {
    const allowed = new Set(ladder(written).map((pitch) => pitch.toFixed(2)))
    const raised = new Set([1, 2, 3, 4, 5, 6].map((octave) => pitchOf(`B${octave}`, written.tuning).toFixed(2)))
    for (const [id, sections] of Object.entries(score)) {
      const part = written.parts[id]!
      for (const note of Object.values(sections).flat(2)) {
        if (note.stroke) for (const player of part.by) expect(kits[instrumentOf(part, player)], `${id} on ${player}`).toHaveProperty(note.stroke)
        for (const pitch of note.pitch) expect(allowed.has(pitch.toFixed(2)) || raised.has(pitch.toFixed(2)), `${id}: ${pitch}`).toBe(true)
      }
    }
  })

  it('has something left to play when only the tray is there', () => {
    const { notes, stage } = listen()
    sequencer(written, stage, 0, { ensemble: ['tray'] }).run(10)
    // The title is one lamp in the dark: there he only breathes.
    expect(notes.length).toBeGreaterThan(written.id === 'title' ? 3 : 20)
    expect(everybody.at(-1)).toBe('tray')
  })
})

it('Monday takes two minutes before it repeats', () => {
  const { form, bars, metre, tempo } = pieces.monday!
  expect((form.split(' ').length * bars * steps(metre) * 60) / tempo).toBeGreaterThan(120)
})
