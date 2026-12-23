import { back } from '../../core/index.ts'
import type { CustomerDef, Hand } from '../../core/index.ts'

const CEILING = 3
const HIGHER = 2
const PASSED = 20

/** The first price of the day beyond so many times its worth. */
function real(h: Hand): void {
  if (h.keep.day === h.run.day || h.price <= PASSED * h.s.worth) return
  h.keep.day = h.run.day
  h.acts()
  h.mul(1.5)
}

/** Madam Carat: coins up to the ceiling, then home to lift it, and again. */
const carat: CustomerDef = {
  id: 'carat', name: 'Madam Carat, Appraiser', day: 0, big: true,
  habit: {
    line: 'Ceiling: 3 times the worth. [home]: ceiling ×2. [back] 1',
    text: 'She names a ceiling the price cannot pass: at first 3 times what the goods are worth. Every homecoming doubles the ceiling before the price is multiplied. Every move: 1 back.',
  },
  moves: [back(1, 'I have seen better.')],
  rule: {
    start(h) { h.cap(CEILING * h.s.worth) },
    bring(h) {
      h.acts()
      h.cap(HIGHER * h.s.cap)
    },
  },
  soft: {
    line: 'Touch her ceiling', text: 'Raise the price to her ceiling 3 times.', goal: 3,
    rule: { price(h, from, to) { if (from < h.s.cap && to >= h.s.cap) h.soft() } },
  },
  gift: {
    line: 'First past ×20 each day: ×1.5', text: 'The first time each day that a price passes 20 times what the goods are worth: ×1.5.',
    rule: { price: real, sold: real },
  },
}

export const customers: CustomerDef[] = [carat]
