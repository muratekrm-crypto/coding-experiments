import type { TrickDef } from '../../core/index.ts'

export const tricks: TrickDef[] = [
  {
    id: 'go', name: 'Fine. Go.', set: 'doorstep', type: 'SCHEME', rarity: 'C', quick: true,
    n: { back: 3 },
    line: '[back] {back}',
    text: 'Quick. {back} back.',
    play(t) { t.back('back') },
  },
  {
    id: 'holding', name: 'I Am Holding the Door', set: 'doorstep', type: 'PRICE', rarity: 'C',
    n: { near: 40, far: 120 },
    line: '+{near}  [tile] 4, 5: +{far}',
    text: '+{near}. On tile 4 or 5: +{far} instead, and this trick does not make them leave the doorstep.',
    play(t) {
      if (t.tile !== 4 && t.tile !== 5) return t.add('near')
      t.add('far')
      t.wait()
    },
  },
  {
    id: 'halfway', name: 'Halfway Back', set: 'doorstep', type: 'CHARM', rarity: 'C',
    n: { closer: { each: 0.5, per: (t) => t.tile, sign: 'tile' } },
    line: '[closer] half way (now {closer})',
    text: 'They come half the way home, rounded up (now {closer} closer).',
    play(t) { t.closer('closer') },
  },
  {
    id: 'slam', name: 'Slam the Counter', set: 'doorstep', type: 'PRICE', rarity: 'C',
    n: { add: 50, back: 2 },
    line: '+{add}  [back] {back}  [door]: [stay]',
    text: '+{add}. {back} back. If they then stand on the doorstep, they cannot leave on this string.',
    play(t) {
      t.add('add')
      t.back('back')
      if (t.onDoorstep) t.stay()
    },
  },
  {
    id: 'run', name: 'Run After Them', set: 'doorstep', type: 'CHARM', rarity: 'C', beads: 'string',
    line: '[home]  [bead] all',
    text: 'Home. Takes every bead left on this string.',
    play(t) { t.home() },
  },
  {
    id: 'goodbye', name: 'Long Goodbye', set: 'doorstep', type: 'SCHEME', rarity: 'U',
    n: { mul: 1.6, closer: 1 },
    line: '[door]: ×{mul}  [closer] {closer}',
    text: 'On the doorstep: ×{mul}. Then, wherever they are, {closer} closer.',
    play(t) {
      if (t.onDoorstep) t.mul('mul')
      t.closer('closer')
    },
  },
  {
    id: 'remember', name: 'I Will Remember You', set: 'doorstep', type: 'SCHEME', rarity: 'U', quick: true,
    n: { farther: 1 },
    line: 'Next [home] {farther} farther',
    text: 'Quick. The next homecoming brings the number {farther} tile farther than the one they carry, gone or not. Past the doorstep lies ×3 or more.',
    play(t) { t.farther('farther') },
  },
  {
    id: 'street', name: 'The Whole Street Heard', set: 'doorstep', type: 'SCHEME', rarity: 'U', once: true,
    line: 'Called back: [home]',
    text: 'Once. With this customer, a full-price shout that brings them back through the door does not sell: they come home, and the haggle goes on.',
    play(t) { t.stays() },
    rule: {
      back(h) {
        h.acts()
        return true
      },
    },
  },
  {
    id: 'out', name: 'And Don’t Come Back!', set: 'doorstep', type: 'SCHEME', rarity: 'R',
    n: { pays: 2 },
    line: 'Out the [door]  Last call ×{pays}',
    text: 'They go out the door, and nothing can stop them. This last call pays ×{pays}, half price too.',
    play(t) {
      t.callPays('pays')
      t.out()
    },
  },
]
