import { inHand } from './cards.ts'
import type { Hand } from './hand.ts'
import { owners, plainHand } from './hooks.ts'
import { lookedAt } from './play.ts'
import { ruleOf, trickDef } from './registry.ts'
import type { Action, Haggle, RunState } from './types.ts'
import { isBetween, legalBetween } from './week.ts'

/** What the next favour on this customer costs. */
export const favourCost = (s: Haggle): number => 2 ** s.spent

/** Everything that may be done now. Never empty until the run is over. */
export function legal(run: RunState): Action[] {
  const s = run.haggle
  if (run.phase === 'end') return []
  if (isBetween(run)) return legalBetween(run)
  if (run.phase === 'seat') return [...run.stools.map((_, i): Action => ({ a: 'seat', i })), { a: 'thank' }]
  if (!s || s.phase === 'done') return [{ a: 'go' }]
  const h = plainHand(run, undefined)
  const again: Action[] = run.favours >= favourCost(s) ? [{ a: 'again' }] : []
  switch (s.phase) {
    case 'talk': return [...tricks(s), ...gifts(h), ...(mayReach(h) ? [{ a: 'hand' } as const] : []), ...again]
    case 'look': return lookedAt(s).map((uid) => ({ a: 'take', uid }))
    case 'shake': return maySell(h) ? [{ a: 'shake' }, { a: 'sold' }] : [{ a: 'shake' }]
    case 'last': {
      if (s.last!.flips) return s.pile.length ? [{ a: 'letgo' }, ...again] : [{ a: 'letgo' }]
      return s.pile.length ? [{ a: 'call', for: 'half' }, { a: 'call', for: 'full' }] : [{ a: 'call', for: 'half' }]
    }
  }
}

function tricks(s: Haggle): Action[] {
  const hand = inHand(s)
  if (!hand.length) return [{ a: 'wait' }]
  const plays = hand.flatMap((uid) => picks(s, uid).map((pick): Action => (pick.length ? { a: 'play', uid, pick } : { a: 'play', uid })))
  return [...plays, ...hand.map((uid): Action => ({ a: 'swallow', uid }))]
}

const gifts = (h: Hand): Action[] => h.run.stools.flatMap((_, i): Action[] => (usable(h, i) ? [{ a: 'use', i }] : []))

export const mayReach = (h: Hand): boolean => h.canReach && h.s.all.played + h.s.all.swallowed > 0
export const maySell = (h: Hand): boolean => owners(h, 'maySell').every((owner) => owner.rule.maySell!(owner))

/** Every choice a trick offers. */
export function picks(s: Haggle, uid: number): number[][] {
  const { choose } = trickDef(s.cards[uid]!.id)
  if (!choose) return [[]]
  if (choose.of) return Array.from({ length: choose.of }, (_, i) => [i])
  const others = inHand(s).filter((other) => other !== uid)
  const { hand: most = 1, min = 0 } = choose
  let sets: number[][] = [[]]
  for (const other of others) sets = sets.concat(sets.filter((set) => set.length < most).map((set) => [...set, other]))
  return sets.filter((set) => set.length >= Math.min(min, others.length))
}

/** The gift with a button on this stool, if it can be pressed now. */
export function usable(h: Hand, i: number): Hand | undefined {
  const by = `gift:${h.run.stools[i]}`
  const actor = ruleOf(by)?.use && h.s.actors.find((a) => a.by === by)
  if (!actor) return undefined
  const gift = h.of(actor)
  return gift.rule.usable?.(gift) === false ? undefined : gift
}
