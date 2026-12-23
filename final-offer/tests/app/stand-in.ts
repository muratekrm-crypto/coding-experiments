import type { Content, TrickDef } from '../../src/core/index.ts'
import { everyday, list } from '../core/fixtures/everyday.ts'

/** What the game is played with until `src/content` is complete: the everyday people, and tricks for every kind of choice. */
const choosing: TrickDef[] = [
  {
    id: 'another', name: 'And Another Thing', set: 'base', type: 'SCHEME', rarity: 'C', quick: true, choose: { of: 2 }, n: { steps: 1 },
    line: '[back] {steps} / [closer] {steps}', text: 'Quick. {steps} back or {steps} closer, you choose.',
    play(t) { if (t.pick[0] === 0) t.back('steps'); else t.closer('steps') },
  },
  {
    id: 'looks', name: 'He Looks Just Like Me', set: 'base', type: 'SCHEME', rarity: 'U', quick: true, choose: { hand: 1, min: 1 },
    line: '[copy] 1', text: 'Quick. Choose a trick in your hand; you now have two of it.',
    play(t) { if (t.pick[0] !== undefined) t.copy(t.pick[0], 'hand') },
  },
  {
    id: 'grounds', name: 'Read the Coffee Grounds', set: 'base', type: 'SCHEME', rarity: 'C', quick: true, n: { cards: 3 },
    line: '[eye] {cards}  [draw] 1', text: 'Quick. Look at the next {cards} tricks in your pile and take one.',
    play(t) { t.look('cards') },
  },
]

export const standIn: Content = { ...everyday, tricks: { ...everyday.tricks, ...list(choosing) } }

export const starters = ['special', 'special', 'special', 'special', 'silly', 'silly', 'tea', 'tea', 'tea', 'sit', 'loss', 'come', 'another', 'looks', 'grounds']
