import type { GoodsDef } from '../../core/index.ts'

export const goods: GoodsDef[] = [
  { id: 'lamp', name: 'Brass Lamp', day: 0, worth: 60, twist: { line: 'Just a lamp', text: 'It has no rule of its own.' } },
  {
    id: 'pot', name: 'Copper Coffee Pot', day: 0, worth: 90,
    twist: { line: 'First [charm]: [quick]', text: 'The first CHARM trick that would take a bead is Quick.' },
    rule: {
      beads(h, b) {
        if (h.mem.used || !b.n || !b.types.includes('CHARM')) return
        h.mem.used = true
        h.acts()
        b.n = 0
      },
    },
  },
  { id: 'bowl', name: 'Very Plain Bowl', day: 0, worth: 110, twist: { line: 'Very plain', text: 'It has no rule of its own. It really is very plain.' } },
  {
    id: 'pillow', name: 'Feather Pillow', day: 0, worth: 80,
    twist: { line: '[back] 2 or more: 1 shorter', text: 'When something takes the customer 2 or more steps back at once, it is 1 step less.' },
    rule: { steps(_, s) { if (s.dir === 1 && s.n >= 2) s.n-- } },
  },
  {
    id: 'spoon', name: 'Silver Spoon, One of Six', day: 0, worth: 70, many: true,
    twist: { line: '[sold]: the next spoon counts double', text: 'Sell it, and the next one you meet in this run is worth twice as much.' },
    rule: {
      setup(h) {
        if (!h.keep.sold) return
        h.keep.sold = false
        h.worth(2)
      },
      over(h, result) { h.keep.sold = result.way !== 'lost' },
    },
  },
  {
    id: 'backgammon', name: 'Backgammon Set', day: 0, worth: 90,
    twist: { line: 'Risky [shake] rolls dice: doubles ×2', text: 'Every risky shake that holds rolls two dice. Doubles: it pays twice as much.' },
    rule: {
      hold(h, p) {
        if (!p.risky || h.dice(6) !== h.dice(6)) return
        h.acts()
        p.times *= 2
      },
    },
  },
  {
    id: 'slippers', name: 'Woollen Slippers', day: 0, worth: 60,
    twist: { line: 'First [closer] each string: 1 more', text: 'The first walk closer on every string is 1 step longer, whoever causes it.' },
    rule: {
      steps(h, s) {
        if (s.dir === 1 || !h.tile || h.mem.string === h.s.string) return
        h.mem.string = h.s.string
        s.n++
      },
    },
  },
]
