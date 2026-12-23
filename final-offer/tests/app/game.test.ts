import { describe, expect, it } from 'vitest'
import { fresh } from '../../src/app/game.ts'
import { act, newWeek } from '../../src/core/index.ts'
import { hud, next, open, playOn, setupFor } from './kit.ts'

const nowhere = () => undefined

describe('the game', () => {
  it('is the same run from the same setup and actions', () => {
    const { game } = open(nowhere)
    playOn(game, 80)
    const run = newWeek(game.setup)
    for (const action of game.actions) act(run, action)
    expect(game.run).toEqual(run)
  })

  it('does nothing when it is not the time for it', () => {
    const { game } = open(nowhere)
    const before = game.run
    expect(game.dispatch({ a: 'shake' })).toBe(false)
    expect(game.dispatch({ a: 'play', uid: 999 })).toBe(false)
    expect(game.run).toBe(before)
    expect(game.actions).toEqual([])
  })

  it('hands every turn to the scene, hurried, with the state before and after', () => {
    const { game } = open(nowhere)
    const log: string[] = []
    const scene = hud(log)
    const leave = game.attach(scene)
    const start = game.run
    playOn(game, 2)
    expect(log).toEqual(['hurry', 'show morning', 'hurry', 'play 1', 'hurry', 'play 2'])
    expect(scene.turns[0]!.before).toBe(start)
    expect(scene.turns[1]!.before).toBe(scene.turns[0]!.after)
    expect(scene.turns[1]!.after).toBe(game.run)
    expect(scene.turns[0]!.events[0]).toMatchObject({ e: 'door' })
    expect(scene.turns[1]!.events.map(({ e }) => e)).toContain('enter')
    expect(scene.turns[1]!.said.map(({ occasion }) => occasion)).toContain('enter')
    leave()
    playOn(game, 1)
    expect(log).toHaveLength(6)
  })

  it('tells turns in order, even if somebody answers one with another', () => {
    const { game } = open(nowhere)
    const log: string[] = []
    game.listen((turn) => { if (turn.n === 1) game.dispatch(next(game)) })
    game.attach(hud(log))
    playOn(game, 1)
    expect(log.filter((entry) => entry.startsWith('play'))).toEqual(['play 1', 'play 2'])
  })

  it('forgets a turn when somebody lays out another run meanwhile', () => {
    const { game } = open(nowhere)
    const log: string[] = []
    game.attach(hud(log))
    const stop = game.listen(() => game.start(setupFor(3)))
    playOn(game, 1)
    stop()
    expect(log.some((entry) => entry.startsWith('play'))).toBe(false)
    expect(game.actions).toEqual([])
    playOn(game, 1)
    expect(log.at(-1)).toBe('play 1')
  })

  it('jumps to the end of everything when it skips', () => {
    const { game } = open(nowhere)
    const log: string[] = []
    game.attach(hud(log))
    game.skip = true
    playOn(game, 1)
    expect(log.slice(-3)).toEqual(['hurry', 'play 1', 'hurry'])
  })

  it('survives listeners and scenes that break', () => {
    const { game, errors } = open(nowhere)
    game.listen(() => { throw new Error('lost my voice') })
    game.attach({ ...hud([]), play() { throw new Error('fell off the stage') } })
    playOn(game, 1)
    expect(game.actions).toHaveLength(1)
    expect(errors).toEqual(['game: listener: Error: lost my voice', 'game: scene: Error: fell off the stage'])
  })

  it('remembers what happened before it was loaded, unless the rules have changed', () => {
    const { game } = open(nowhere)
    playOn(game, 30)
    const saved = { setup: game.setup, actions: [...game.actions], state: game.run }
    const other = open(nowhere, 1).game
    other.load(saved)
    expect(other.told()).toEqual(game.told())
    playOn(other, 1)
    expect(other.told()).toHaveLength(31)
    other.load({ ...saved, state: { ...saved.state, favours: 77 } })
    expect(other.told()).toEqual([])
    expect(other.run.favours).toBe(77)
  })

  it('gives the same week for the same seed', () => {
    expect(fresh(setupFor(5))).toEqual(fresh(setupFor(5)))
    const [five, six] = [5, 6].map((seed) => open(nowhere, seed).game)
    playOn(five!, 1)
    playOn(six!, 1)
    expect(five!.run.week!.door).not.toEqual(six!.run.week!.door)
  })
})
