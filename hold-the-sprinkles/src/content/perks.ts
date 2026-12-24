// Gold Stars and perks (docs/SPEC.md, "Gold Stars and perks"). Stars come from
// milestones, zone completions, order tickets and finds; they buy perks, each
// of which changes a rule rather than a number. Perks are put back for a full
// refund at the Pass at any time, so no choice is a trap.
//
// Prices: all the perks together cost exactly what a complete run earns (every
// ticket, every find, every milestone and every zone; tests/content/systems.test.ts
// keeps the two equal), and the reference run is meant to earn two thirds to
// three quarters of that, which the balance simulator measures. The party
// orders' stars (content/tickets.ts) are what a complete run earns and the
// reference does not; the prices were scaled up with them (D162). The two
// milestones D199 added pay a star each; the prices were scaled up the same
// way (by 228/226, the two stars to the largest remainders: the colour chain
// and, first of the two at 13 in the table, the third hand).
//
// `sets` names the stats (content/stats.ts) the perk sets while it is held: the
// rules read those stats and know nothing about single perks, as with the
// catalog. `needs` holds a perk back until the system it changes exists, so
// none is offered that could not do anything yet. A planned perk belongs to a
// system that is not built yet; its `note` is a designer's draft, never shown.

import type { StatKey } from './stats.ts';

export interface PerkDef {
  id: string;
  /** Price in Gold Stars. */
  price: number;
  /** A catalog item and level that must be owned before the perk is offered. */
  needs?: readonly [string, number];
  /** Stats this perk sets while it is held. */
  sets?: Readonly<Partial<Record<StatKey, number>>>;
  note: string;
  planned?: boolean;
}

const CANDY: readonly [string, number] = ['paper.cert', 2];

export const PERKS: readonly PerkDef[] = [
  { id: 'colourChain', price: 15, sets: { colourChain: 1 }, note: 'A pluck also takes every sprinkle of the same colour touching it, and every one touching those.' },
  { id: 'earlySweep', price: 12, sets: { sweepShare: 0.06 }, note: 'Clean Sweep finishes a tile at 6% left instead of 3%.' },
  { id: 'candyJump', price: 12, needs: CANDY, sets: { candyGap: 3 }, note: 'Popping-candy chains jump gaps of up to three cells to the next vein.' },
  { id: 'nightShift', price: 12, needs: ['crew.ants', 1], sets: { awayMinutes: 60 }, note: 'Crew keep working for an hour while you are away, not half an hour.' },
  { id: 'sweepSpread', price: 8, sets: { sweepSpread: 0.1 }, note: 'When Clean Sweep finishes a tile, every tile beside it with 10% or less left goes too.' },
  { id: 'wideChute', price: 5, sets: { inletReach: 2 }, note: 'Inlets take a pour from twice as far away, and the hookup reaches twice as far.' },
  { id: 'glazeSkate', price: 12, sets: { glazeSkate: 1.5 }, note: 'On finished tiles you skate: half as fast again.' },
  { id: 'crewReports', price: 9, needs: ['crew.ants', 1], sets: { crewReports: 1 }, note: 'A find the crew uncovers gets a map marker at once.' },
  { id: 'forkCandy', price: 8, needs: ['fork.unlock', 1], sets: { forkCandy: 1 }, note: 'The fork also ticks near popping candy still in place, and points at the nearest piece.' },
  { id: 'stragglerGlow', price: 7, sets: { stragglerGlow: 0.1 }, note: 'Stragglers glow in every tile with 10% or less left, not only at Last Call.' },
  { id: 'thirdHand', price: 14, sets: { ticketSlots: 1 }, note: 'One more ticket on the rail.' },
  { id: 'ticketRadar', price: 5, sets: { ticketRadar: 1 }, note: 'The compass marks the nearest place each active ticket can be worked.' },
  { id: 'swapAnytime', price: 4, sets: { ticketSwapFree: 1 }, note: 'Tickets can be swapped with no wait.' },
  { id: 'chainSweep', price: 13, needs: CANDY, sets: { chainSweep: 0.1 }, note: 'A chain finishes every tile it passes through that has 10% or less left.' },
  { id: 'handChains', price: 9, needs: CANDY, sets: { handChains: 3 }, note: 'A chain set off with the tweezers pays three times as much.' },
  { id: 'glintRange', price: 8, sets: { glintRange: 30 }, note: 'Uncovered finds glint from 30 m instead of a few metres.' },
  { id: 'rideOnPour', price: 8, needs: ['ride.unlock', 1], sets: { rideOnPour: 1 }, note: 'The Glazier empties its whole hopper at any inlet it drives past, without slowing down.' },
  { id: 'fanBounce', price: 12, needs: ['fan.unlock', 1], sets: { fanBounce: 1 }, note: 'A gust that reaches the frosting edge comes back once.' },
  { id: 'swarmSplit', price: 12, needs: ['crew.flag', 1], sets: { swarmSplit: 1 }, note: 'With the flag planted, the swarm works the flag and stays with you as well.' },
  { id: 'botFollow', price: 12, needs: ['crew.bots', 1], sets: { botFollow: 1 }, note: 'Your first busbot, whenever it runs out of work, comes over to the block you are in.' },
  { id: 'colonyMove', price: 7, needs: ['crew.ants', 1], sets: { colonyMove: 1 }, note: 'A colony whose area is done moves itself to the nearest unfinished tiles.' },
  { id: 'postCandy', price: 8, needs: ['crew.posts', 1], sets: { postCandy: 1 }, note: 'Suction posts set off the popping candy inside their circle.' },
  { id: 'luckyMug', price: 5, sets: { dripRate: 2 }, note: 'The mug drips twice as often.' },
  // offered once the last zone is certified: before that the end is hours away and the perk would do nothing
  { id: 'earlyLastCall', price: 11, needs: ['paper.cert', 9], sets: { lastCallShare: 0.02 }, note: 'Last Call starts with 2% left instead of 0.5%.' },
];

/** Stars paid for finishing a zone (each of the ten). */
export const ZONE_STARS = 2;

/**
 * Where stars come from, in the order GameState.starsBy keeps them. 'kept':
 * a Second Helping brings the perks held at the end of the shift it follows,
 * with the stars they cost, so that each can still be put back for them.
 */
export const STAR_SOURCES = ['milestone', 'zone', 'ticket', 'find', 'kept'] as const;
export type StarSource = (typeof STAR_SOURCES)[number];
/** The index of 'kept' in STAR_SOURCES: the stars a Second Helping's kept perks cost. */
export const STAR_KEPT = STAR_SOURCES.indexOf('kept');

/**
 * The numbers inside the perks' rules. colourChain: two sprinkles touch when
 * their centres lie within `touch` of their topping's length; one pluck takes
 * at most `cap` more (docs/DECISIONS.md D128).
 */
export const PERK_TUNING = {
  colourChain: { touch: 1, cap: 24 },
} as const;

export function perkIndex(id: string): number {
  return PERKS.findIndex((p) => p.id === id);
}
