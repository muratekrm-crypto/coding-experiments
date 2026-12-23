import { back, register } from '../../../src/core/index.ts'
import type { CustomerDef, GoodsDef, Rule, TrickDef } from '../../../src/core/index.ts'
import { nobody, thing } from '../../kit.ts'

/** Small tricks and rules that show one thing at a time, for tests of the rules themselves. */
export function trick(id: string, def: Partial<TrickDef> & Pick<TrickDef, 'play'>): void {
  register({ tricks: { [id]: { id, name: id, set: 'test', type: 'SCHEME', rarity: 'C', line: '', text: '', ...def } } })
}

/** A customer who takes one step back every move, with a rule. */
export function customer(id: string, rule: Rule = {}, def: Partial<CustomerDef> = {}): void {
  register({ customers: { [id]: { ...nobody, id, moves: [back(1)], rule, ...def } } })
}

export function goods(id: string, rule: Rule, def: Partial<GoodsDef> = {}): void {
  register({ goods: { [id]: { ...thing, id, rule, ...def } } })
}

export function regular(id: string, rule: Rule): void {
  register({ customers: { [id]: { ...nobody, id, gift: { line: '', text: '', rule } } } })
}

export function season(id: string, rule: Rule): void {
  register({ seasons: { [id]: { id, name: id, text: '', rule } } })
}

export function ribbon(id: string, def: object): void {
  register({ ribbons: { [id]: { id, name: id, text: '', ...def } } })
}
