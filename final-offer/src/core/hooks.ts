import type { Rule } from './defs.ts'
import type { Emit } from './events.ts'
import { Hand } from './hand.ts'
import { ruleOf } from './registry.ts'
import type { Actor, RunState } from './types.ts'

const nobody: readonly Hand[] = []

/**
 * Everybody at the table whose rule has this hook, in the order of rules.md 9; the ribbon of the trick itself comes last
 * and has no memory of its own.
 */
export function owners(h: Hand, hook: keyof Rule): readonly Hand[] {
  let found: Hand[] | undefined
  for (const actor of h.s.actors) {
    const rule = ruleOf(actor.by)
    if (rule?.[hook]) (found ??= []).push(new Hand(h.run, h.emit, actor, rule))
  }
  const ribbon = h.now?.card.ribbon
  if (ribbon) {
    const by = `ribbon:${ribbon}`
    const rule = ruleOf(by)
    if (rule?.[hook]) (found ??= []).push(new Hand(h.run, h.emit, { by, mem: {}, until: 'haggle' }, rule, h.now))
  }
  return found ?? nobody
}

const table: Actor = { by: '', mem: {}, until: 'haggle' }

/** A hand that belongs to nobody: the rules themselves. */
export function plainHand(run: RunState, emit: Emit | undefined): Hand {
  return new Hand(run, emit, table)
}
