import type { Content } from '../content.ts';

/**
 * Act I, The Stop: 10 → 100 people. A first set that works; prices, order and texts are for T11 and the balance bots.
 * One kind every few minutes, each at a round number that the road sign shows.
 */
export const ACT1 = {
  base: { room: 15, fare: 5 },
  openings: ['door', 'window'],

  kinds: [
    { id: 'regular', name: 'Regular', about: 'Going somewhere.', weight: 9 },
    { id: 'student', name: 'Student', about: 'Thin. Pays half.', weight: 3, room: 0.7, fare: 0.5, meet: { best: 12 } },
    {
      id: 'auntie', name: 'Auntie with bags', about: 'Takes two places, pays for three, and tells everybody to behave.', weight: 2.5, room: 2, fare: 3,
      meet: { best: 16 }, effects: [{ type: 'soothe', share: 0.65 }, { type: 'mod', stat: 'shock', times: 0.95, most: 4 }],
    },
    {
      id: 'sleeper', name: 'Sleeper', about: 'Goes in like a cushion. The whole bus slows down.', weight: 1.6, shock: 0, meet: { best: 21 },
      effects: [{ type: 'mod', stat: 'tempo', times: 0.93, most: 3 }],
    },
    {
      id: 'baker', name: 'Baker with a tray', about: 'Fresh bread! Everybody sighs: the next breath out is long.', weight: 1.4, fare: 1.5, meet: { best: 27 },
      effects: [{ type: 'sigh', longer: 1.9 }],
    },
    {
      id: 'wrestler', name: 'Oil wrestler', about: 'Enormous. The next three slide in on the oil.', weight: 1.4, room: 2.4, fare: 2, shock: 1.5, meet: { best: 34 },
      effects: [{ type: 'slick', shoves: 3, shock: 0.25 }],
    },
    {
      id: 'musician', name: 'Musician', about: 'Everybody breathes faster and pays more.', weight: 1.3, fare: 1.5, meet: { best: 43 },
      effects: [{ type: 'mod', stat: 'tempo', times: 1.08, most: 3 }, { type: 'mod', stat: 'fare', times: 1.1, most: 3 }],
    },
    {
      id: 'hiccupper', name: 'Hiccupper', about: 'Pays four fares. Hic! Always on the same beat.', weight: 1.2, fare: 4, meet: { best: 54 },
      effects: [{ type: 'hiccup', bars: 3, beat: 4, shock: 0.09 }],
    },
    {
      id: 'balloons', name: 'Balloon seller', about: 'Lifts the bus: more room, and every shove rocks it more.', weight: 1.1, fare: 2, meet: { best: 67 },
      effects: [{ type: 'mod', stat: 'room', times: 1.06, most: 2 }, { type: 'mod', stat: 'shock', times: 1.3, most: 2 }],
    },
    {
      id: 'cat', name: 'Cat', about: 'Pays nothing, counts for nobody. Everyone makes room for the cat.', weight: 0.7, people: 0, room: 0, fare: 0, shock: 0.5, meet: { best: 82 },
      effects: [{ type: 'mod', stat: 'room', times: 1.05, most: 2 }],
    },
  ],

  parts: [
    { id: 'benches', name: 'No more benches', about: 'Out with them. Everybody stands.', price: [90], slot: 'belly.mid', effects: [{ type: 'mod', stat: 'room', times: 1.2 }] },
    {
      id: 'sill', name: 'Greased sill', about: 'Olive oil on the doorstep. The first four of every trip slide in.', price: [150], slot: 'door.bottom',
      effects: [{ type: 'slick', on: 'start', shoves: 4, shock: 0.4 }],
    },
    {
      id: 'weld', name: "Another hand's width", about: 'The welder makes the bus a little longer. Again.', price: [170], more: 1.27, slot: 'body',
      effects: [{ type: 'mod', stat: 'room', add: 2 }],
    },
    { id: 'roof-rack', name: 'Roof rack', about: 'Luggage first, then cousins.', price: [300], slot: 'roof.mid', effects: [{ type: 'mod', stat: 'room', add: 4 }] },
    {
      id: 'evil-eye', name: 'Evil-eye charm', about: 'Once a trip, when the bus should burst, it does not.', price: [380], shown: { bursts: 1 }, slot: 'cab.mirror',
      effects: [{ type: 'charm', saves: 1, room: 0.08 }],
    },
    { id: 'mint-gum', name: 'Mint gum', about: 'It is a pleasure to breathe out. They take their time.', price: [450], slot: 'cab.window', effects: [{ type: 'mod', stat: 'exhale', times: 1.25 }] },
    {
      id: 'second-hand', name: 'Second hand', about: 'Two at a time.', price: [650], shown: { best: 21 }, slot: 'hand', effects: [{ type: 'mod', stat: 'hands', add: 1 }],
    },
    {
      id: 'hatch', name: 'Roof hatch', about: 'One more way in, from above.', price: [850], needs: ['roof-rack'], slot: 'roof.rear',
      effects: [{ type: 'opening', opening: 'hatch' }, { type: 'mod', stat: 'room', add: 2 }],
    },
    { id: 'change-tray', name: 'Change tray', about: 'Nobody says "keep it" any more. A quarter more in fares.', price: [1050], slot: 'cab.hood', effects: [{ type: 'mod', stat: 'fare', times: 1.25 }] },
    {
      id: 'running-board', name: 'Running board', about: 'Some prefer to hang on outside.', price: [1300], shown: { best: 27 }, slot: 'skirt.mid',
      effects: [{ type: 'mod', stat: 'room', add: 6 }],
    },
    {
      id: 'tip-jar', name: 'Tip jar', about: 'Every third perfect shove in a row, they clap with coins.', price: [1600], shown: { streak: 3 }, slot: 'bumper',
      effects: [{ type: 'tip', on: { streak: 3 }, fares: 5 }],
    },
    {
      id: 'wide-door', name: 'Wider door', about: 'They get through quicker and stand on fewer feet.', price: [1900], shown: { best: 34 }, slot: 'door.top',
      effects: [{ type: 'mod', stat: 'sore', times: 0.5 }, { type: 'mod', stat: 'pace', times: 1.5 }],
    },
    {
      id: 'accordion', name: 'Accordion joint', about: 'The bus gets a waist, and the waist gives.', price: [2400], shown: { best: 34 }, slot: 'skirt.front',
      effects: [{ type: 'mod', stat: 'room', times: 1.2 }],
    },
    {
      id: 'megaphone', name: 'Megaphone', about: 'Once a trip: "Everybody breathe out!"', price: [2900], shown: { best: 43 }, slot: 'cab.roof', effects: [{ type: 'shout', times: 1 }],
    },
    {
      id: 'tea', name: 'Tea service', about: 'After every fifth shove there is tea, and everybody calms down.', price: [3400], shown: { best: 43 }, slot: 'cab.nose',
      effects: [{ type: 'soothe', on: { every: 5 }, share: 0.7 }],
    },
    {
      id: 'plunger', name: 'Plunger door', about: 'The door itself does the pushing. One more goes in with each shove.', price: [4000], needs: ['second-hand', 'wide-door'], slot: 'rear.top',
      effects: [{ type: 'mod', stat: 'hands', add: 1 }],
    },
    {
      id: 'suspenders', name: 'Suspenders', about: 'Hold the belly in. It swings only half as much with the breath.', price: [4800], shown: { best: 54 }, slot: 'skirt.rear',
      effects: [{ type: 'mod', stat: 'swing', times: 0.5 }, { type: 'mod', stat: 'room', times: 1.12 }],
    },
  ],

  milestones: [
    { id: 'corner', at: 12, name: 'The corner shop' },
    { id: 'school', at: 16, name: 'The school' },
    { id: 'tea-garden', at: 21, name: 'The tea garden' },
    { id: 'bakery', at: 27, name: 'The bakery' },
    { id: 'meadow', at: 34, name: 'The wrestling meadow' },
    { id: 'wedding', at: 43, name: 'The wedding' },
    { id: 'pickles', at: 54, name: 'The pickle shop' },
    { id: 'fair', at: 67, name: 'The fair' },
    { id: 'fish', at: 82, name: 'The fish market' },
    { id: 'hundred', at: 100, name: 'One hundred' },
  ],
} as const satisfies Content;
