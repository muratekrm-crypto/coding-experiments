import { customerDef, goodsDef, trickDef, type By } from '../../core/index.ts'

/** The words of a trick with its plain numbers filled in: '+60  [back] 2'. */
export function wordsOf(id: string, which: 'line' | 'text'): string {
  const { n = {}, [which]: words } = trickDef(id)
  return words.replace(/\{(\w+)\}/g, (hole, name: string) => {
    const number = (n as Record<string, unknown>)[name]
    return typeof number === 'number' ? String(number) : hole
  })
}

/** Who a receipt line names. */
export function nameOf(by: By | undefined): string {
  const [kind, id = ''] = (by ?? '').split(':')
  if (kind === 'trick') return trickDef(id).name
  if (kind === 'cust' || kind === 'gift') return customerDef(id).name
  if (kind === 'goods') return goodsDef(id).name
  return ''
}
