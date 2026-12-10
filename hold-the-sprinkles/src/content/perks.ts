// Gold Stars and perks (docs/SPEC.md, "Gold Stars and perks"). Stars come from
// milestones, zone completions, order tickets and finds; they buy perks, each
// of which changes a rule rather than a number. Perks are refunded for free at
// the Pass at any time, so no choice is a trap.
//
// Prices: all the perks together cost exactly what a complete run earns (every
// ticket, every find, every milestone and every zone; tests/content/systems.test.ts
// keeps the two equal), and the reference run is meant to earn two thirds to
// three quarters of that, which the balance simulator measures once stars
// exist (M4).
//
// `id` names the rule the simulation switches on; `params` are the numbers that
// rule reads; `needs` holds a perk back until the system it changes exists, so
// none is offered that could not do anything yet. Planned (M4): text in both
// languages is written when the system is built; `note` is a designer's draft.

export interface PerkDef {
  id: string;
  /** Price in Gold Stars. */
  price: number;
  /** A catalog item and level that must be owned before the perk is offered. */
  needs?: readonly [string, number];
  params?: Readonly<Record<string, number>>;
  note: string;
  planned?: boolean;
}

const CANDY: readonly [string, number] = ['paper.cert', 2];

export const PERKS: readonly PerkDef[] = [
  { id: 'colourChain', price: 10, note: 'A pluck also takes every sprinkle of the same colour touching it, and every one touching those.', planned: true },
  { id: 'earlySweep', price: 8, params: { sweepShare: 0.06 }, note: 'Clean Sweep finishes a tile at 6% left instead of 3%.', planned: true },
  { id: 'candyJump', price: 8, needs: CANDY, params: { gapCells: 3 }, note: 'Popping-candy chains jump gaps of up to three cells to the next vein.', planned: true },
  { id: 'nightShift', price: 8, needs: ['crew.ants', 1], params: { awayMinutes: 60 }, note: 'Crew keep working for an hour while you are away, not half an hour.', planned: true },
  { id: 'pourOnTheMove', price: 5, note: 'The pouch pours while you walk past an inlet; there is no need to stop.', planned: true },
  { id: 'wideChute', price: 4, params: { rangeMult: 2 }, note: 'Inlets take a pour from twice as far away.', planned: true },
  { id: 'tubeDeposit', price: 8, needs: ['legs.tubePass', 1], note: 'Riding a tube empties the pouch into it, paid at once.', planned: true },
  { id: 'crewReports', price: 6, needs: ['crew.ants', 1], note: 'A find the crew uncovers gets a map marker at once.', planned: true },
  { id: 'forkCandy', price: 5, needs: ['fork.unlock', 1], note: 'The fork also ticks near popping-candy veins.', planned: true },
  { id: 'stragglerGlow', price: 5, params: { share: 0.1 }, note: 'Stragglers glow in every tile with 10% or less left, not only at Last Call.', planned: true },
  { id: 'thirdHand', price: 9, params: { slots: 1 }, note: 'One more ticket on the rail.', planned: true },
  { id: 'ticketRadar', price: 4, note: 'The compass marks the nearest place each active ticket can be worked.', planned: true },
  { id: 'swapAnytime', price: 3, note: 'Tickets can be swapped with no wait.', planned: true },
  { id: 'chainSweep', price: 9, needs: CANDY, params: { share: 0.1 }, note: 'A chain finishes every tile it passes through that has 10% or less left.', planned: true },
  { id: 'handChains', price: 6, needs: CANDY, note: 'A chain set off with the tweezers is paid as hand-plucked.', planned: true },
  { id: 'glintRange', price: 5, params: { metres: 30 }, note: 'Uncovered finds glint from 30 m instead of a few metres.', planned: true },
  { id: 'rideOnPour', price: 5, needs: ['ride.unlock', 1], note: 'The Glazier unloads at any inlet it drives past, without stopping.', planned: true },
  { id: 'fanBounce', price: 8, needs: ['fan.unlock', 1], note: 'A gust that reaches the frosting edge comes back once.', planned: true },
  { id: 'swarmSplit', price: 8, needs: ['crew.flag', 1], note: 'The swarm can split: half on the flag, half with you.', planned: true },
  { id: 'botFollow', price: 8, needs: ['crew.bots', 1], note: 'An idle busbot follows you and sweeps behind you.', planned: true },
  { id: 'colonyMove', price: 5, needs: ['crew.ants', 1], note: 'A colony whose area is done moves itself to the nearest unfinished tiles.', planned: true },
  { id: 'postCandy', price: 5, needs: ['crew.posts', 1], note: 'Suction posts set off the popping candy inside their circle.', planned: true },
  { id: 'luckyMug', price: 4, params: { cadenceMult: 0.5 }, note: 'The mug drips twice as often.', planned: true },
  { id: 'earlyLastCall', price: 8, params: { share: 0.02 }, note: 'Last Call starts with 2% left instead of 0.5%.', planned: true },
];

/** Stars paid for finishing a zone (each of the ten). */
export const ZONE_STARS = 2;
