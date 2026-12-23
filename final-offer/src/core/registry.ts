import type { AlleyDef, CustomerDef, GoodsDef, KeeperDef, LetterDef, RibbonDef, Rule, SeasonDef, TrickDef } from './defs.ts'
import type { By } from './types.ts'

/** What content hands to the core. The core never imports content; it looks things up here. */
export interface Content {
  tricks?: Record<string, TrickDef>
  customers?: Record<string, CustomerDef>
  goods?: Record<string, GoodsDef>
  ribbons?: Record<string, RibbonDef>
  keepers?: Record<string, KeeperDef>
  seasons?: Record<string, SeasonDef>
  alley?: Record<string, AlleyDef>
  letters?: Record<string, LetterDef>
}

const known = {
  tricks: new Map<string, TrickDef>(),
  customers: new Map<string, CustomerDef>(),
  goods: new Map<string, GoodsDef>(),
  ribbons: new Map<string, RibbonDef>(),
  keepers: new Map<string, KeeperDef>(),
  seasons: new Map<string, SeasonDef>(),
  alley: new Map<string, AlleyDef>(),
  letters: new Map<string, LetterDef>(),
}
const rules = new Map<By, Rule>()

/** Adds definitions. A later one replaces an earlier one of the same id. */
export function register(content: Content): void {
  for (const area of Object.keys(known) as (keyof typeof known)[]) {
    for (const def of Object.values(content[area] ?? {})) (known[area] as Map<string, unknown>).set(def.id, def)
  }
  for (const t of Object.values(content.tricks ?? {})) file(`trick:${t.id}`, t.rule)
  for (const g of Object.values(content.goods ?? {})) file(`goods:${g.id}`, g.rule)
  for (const r of Object.values(content.ribbons ?? {})) file(`ribbon:${r.id}`, r.rule)
  for (const k of Object.values(content.keepers ?? {})) file(`keeper:${k.id}`, k.rule)
  for (const s of Object.values(content.seasons ?? {})) file(`season:${s.id}`, s.rule)
  for (const a of Object.values(content.alley ?? {})) a.choices.forEach((choice, i) => file(alleyBy(a.id, i), choice.rule))
  for (const c of Object.values(content.customers ?? {})) {
    file(`cust:${c.id}`, c.rule)
    file(`soft:${c.id}`, c.soft.rule)
    file(`gift:${c.id}`, c.gift.rule)
  }
}

function file(by: By, rule: Rule | undefined): void {
  if (rule) rules.set(by, rule)
  else rules.delete(by)
}

/** What one of the two choices of an encounter is called. */
export const alleyBy = (id: string, choice: number): By => `alley:${id}:${choice}`

function find<T>(area: Map<string, T>, name: string, id: string): T {
  const def = area.get(id)
  if (!def) throw new Error(`no ${name} "${id}"`)
  return def
}

export const trickDef = (id: string): TrickDef => find(known.tricks, 'trick', id)
export const customerDef = (id: string): CustomerDef => find(known.customers, 'customer', id)
export const goodsDef = (id: string): GoodsDef => find(known.goods, 'goods', id)
export const ribbonDef = (id: string): RibbonDef => find(known.ribbons, 'ribbon', id)
export const keeperDef = (id: string): KeeperDef => find(known.keepers, 'keeper', id)
export const seasonDef = (id: string): SeasonDef => find(known.seasons, 'season', id)
export const alleyDef = (id: string): AlleyDef => find(known.alley, 'encounter', id)
export const letterDef = (id: string): LetterDef => find(known.letters, 'letter', id)
/** Everything there is of a kind, in the order in which it was registered. */
export const every = {
  tricks: (): TrickDef[] => [...known.tricks.values()],
  customers: (): CustomerDef[] => [...known.customers.values()],
  goods: (): GoodsDef[] => [...known.goods.values()],
  ribbons: (): RibbonDef[] => [...known.ribbons.values()],
  alley: (): AlleyDef[] => [...known.alley.values()],
  letters: (): LetterDef[] => [...known.letters.values()],
}
export const ruleOf = (by: By): Rule | undefined => rules.get(by)
