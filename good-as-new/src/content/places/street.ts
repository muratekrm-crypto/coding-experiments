/**
 * 7th Street in numbers: who has which door, what can be walked into, where people stand and how they
 * get from one to the other. No. 14 and its forecourt are in shop.ts. The drawing and the reasons are
 * in docs/shop.md, "The street". Metres, Y up; the arch is at −X, our side looks towards +Z.
 */
import type { PersonId } from '../../sim/people/types.ts';
import type { Area, Mark, Place } from './shop.ts';
import { STREET } from './shop.ts';

/** Where the walls stand that look at the street. */
export const FRONTS = { ours: 5, theirs: STREET.across } as const;

export interface Plot {
  readonly side: keyof typeof FRONTS;
  readonly from: number;
  readonly to: number;
  /** What the sign says they do. */
  readonly trade: string;
  /** Whom you know by name there. */
  readonly who?: PersonId;
  /** Opening in the front, from x to x, and the hours it stands open. */
  readonly door?: readonly [number, number];
  readonly open?: readonly [number, number];
  /** Five of them can be walked into. The yard goes round a corner. */
  readonly inside?: readonly Area[];
}

export const PLOTS = {
  hut: { side: 'ours', from: -36, to: -32.4, trade: 'the watchman, two dogs, a barrier that no longer comes down' },
  cook: { side: 'ours', from: -32.2, to: -25, trade: 'lunch, from noon until it is gone' },
  wiring: { side: 'ours', from: -24.8, to: -17.4, trade: 'batteries and wiring' },
  tyres: { side: 'ours', from: -17.2, to: -6.5, trade: 'tyres', door: [-14, -10], open: [8.05, 19.05] },
  shop: { side: 'ours', from: -6.3, to: 3.2, trade: 'repairs', who: 'sabri', door: [-1.9, 1.5] },
  seats: { side: 'ours', from: 3.4, to: 8.6, trade: 'upholstery', door: [4.4, 7.4], open: [8.5, 18] },
  panel: { side: 'ours', from: 8.8, to: 16.4, trade: 'dents', door: [9.4, 12.8], open: [7.85, 18.55] },
  paint: { side: 'ours', from: 16.6, to: 23.8, trade: 'paint, always behind closed doors' },
  office: { side: 'ours', from: 24, to: 32, trade: 'the office of the estate, a notice board, a tap', door: [27.4, 28.6], open: [9, 17] },

  springs: { side: 'theirs', from: -36, to: -29.6, trade: 'leaf springs' },
  pipes: { side: 'theirs', from: -29.4, to: -19.6, trade: 'radiators and silencers', door: [-26.6, -23.4], open: [8.4, 18.8] },
  tea: {
    side: 'theirs', from: -19.4, to: -9.6, trade: 'tea', who: 'seref', door: [-15.6, -13], open: [6.5, 19.6],
    inside: [[-19, -10, 20.1, 27.4]],
  },
  scrap: {
    side: 'theirs', from: -9.4, to: -3.8, trade: 'scrap', who: 'riza', door: [-8.8, -4.4], open: [8, 18.7],
    inside: [[-9.2, -4, 20.1, 28], [-19, -4, 28, 39]],
  },
  rival: {
    side: 'theirs', from: -3.6, to: 4.4, trade: 'computer diagnosis', who: 'cengiz', door: [-0.4, 1.2], open: [8.7, 19.25],
    inside: [[-3.4, 4.2, 20.1, 28.6]],
  },
  ghost: { side: 'theirs', from: 4.6, to: 9.8, trade: 'shut for years, the letters still show' },
  lathe: {
    side: 'theirs', from: 10, to: 16.8, trade: 'lathe and welding', who: 'vahit', door: [11, 15], open: [8.25, 18.35],
    inside: [[10.2, 16.6, 20.1, 28]],
  },
  parts: {
    side: 'theirs', from: 17, to: 24.6, trade: 'parts', who: 'nurten', door: [20, 21.4], open: [8.5, 18.5],
    inside: [[17.2, 24.4, 20.1, 26.6]],
  },
  corner: { side: 'theirs', from: 24.8, to: 32, trade: 'a wall with posters, and the road goes round it' },
} as const satisfies Record<string, Plot>;

export type PlotId = keyof typeof PLOTS;

/** The mulberry tree on our side. Its crown hangs over the road, and in June nobody parks under it. */
export const TREE: Place = [7.6, 0, 7.9];

/** Where people of the street are to be found when nothing else happens. `turn` as in shop.ts. */
export const STREET_MARKS = {
  'seref.counter': { at: [-11.6, 0, 25], turn: 60 },
  'seref.door': { at: [-14.3, 0, 19], turn: 0 },
  'riza.table': { at: [-6.4, 0, 23.8], turn: 0 },
  'cengiz.desk': { at: [2.2, 0, 23.8], turn: 20 },
  'cengiz.door': { at: [0.4, 0, 18.9], turn: 0 },
  'vahit.lathe': { at: [12.4, 0, 24.8], turn: 0 },
  'nurten.counter': { at: [20.7, 0, 24], turn: 0 },
  /** The table under the tree. One can't see the dice, the other can't hear them. */
  'sabri.board': { at: [5.6, 0, 6.9], turn: -90 },
  'vahit.board': { at: [7, 0, 6.9], turn: 90 },
  'dogs.gate': { at: [-31, 0, 12], turn: 90 },

  'you.tea': { at: [-13, 0, 24], turn: 215 },
  'you.scrap': { at: [-6.4, 0, 22.1], turn: 180 },
  'you.rival': { at: [1.4, 0, 22.3], turn: 200 },
  'you.lathe': { at: [13.6, 0, 23.2], turn: 150 },
  'you.parts': { at: [20.7, 0, 22.2], turn: 180 },
} as const satisfies Record<string, Mark>;

/** Cars that live here. Customers' cars have their places in shop.ts. */
export const PARKED = {
  'tyres': { at: [-11.4, 0, 7.3], turn: 90 },
  'panel': { at: [11.4, 0, 7.4], turn: 90 },
  'ghost': { at: [7.2, 0, 18], turn: -90 },
  'pipes': { at: [-23, 0, 17.9], turn: -90 },
  'wiring': { at: [-21, 0, 7.2], turn: 90 },
} as const satisfies Record<string, Mark>;

/**
 * Ways on foot, x and z. People keep to these unless somebody steps into them; you go where you like.
 * Whoever only passes by walks along the edge of the road, on this side or on that.
 */
export const WAYS = {
  arch_ours: [-34, 9.3], tyres: [-13, 9.3], apron: [-0.2, 9.3], tree: [6.3, 9.3], panel: [13, 9.3], office: [28, 9.3], end_ours: [31.5, 9.3],
  arch_theirs: [-34, 16.6], pipes: [-25, 16.6], tea: [-14.3, 16.6], scrap: [-6.6, 16.6], rival: [0.4, 16.6], lathe: [13, 16.6],
  parts: [20.7, 16.6], end_theirs: [31.5, 16.6],

  forecourt: [1.9, 7.2], shop_door: [1.15, 5], board: [6.3, 8.1], office_door: [28, 5],
  tea_door: [-14.3, 19.8], tea_in: [-14.3, 22], tea_counter: [-12.8, 24.4],
  scrap_gate: [-6.6, 19.8], scrap_table: [-7.9, 22.6], scrap_lane: [-8, 28.6], scrap_yard: [-13, 33],
  rival_door: [0.4, 19.8], rival_in: [0.6, 22],
  lathe_door: [13, 19.8], lathe_in: [13.6, 22.8],
  parts_door: [20.7, 19.8], parts_in: [20.7, 22],
} as const satisfies Record<string, readonly [number, number]>;

export type WayId = keyof typeof WAYS;

export const STEPS: readonly (readonly [WayId, WayId])[] = [
  ['arch_ours', 'tyres'], ['tyres', 'apron'], ['apron', 'tree'], ['tree', 'panel'], ['panel', 'office'], ['office', 'end_ours'],
  ['arch_theirs', 'pipes'], ['pipes', 'tea'], ['tea', 'scrap'], ['scrap', 'rival'], ['rival', 'lathe'], ['lathe', 'parts'], ['parts', 'end_theirs'],
  // Across the road, where one always crosses it.
  ['arch_ours', 'arch_theirs'], ['tyres', 'tea'], ['apron', 'scrap'], ['apron', 'rival'], ['apron', 'lathe'], ['tree', 'lathe'], ['office', 'parts'],

  ['apron', 'forecourt'], ['forecourt', 'shop_door'], ['tree', 'board'], ['office', 'office_door'],
  ['tea', 'tea_door'], ['tea_door', 'tea_in'], ['tea_in', 'tea_counter'],
  ['scrap', 'scrap_gate'], ['scrap_gate', 'scrap_table'], ['scrap_table', 'scrap_lane'], ['scrap_lane', 'scrap_yard'],
  ['rival', 'rival_door'], ['rival_door', 'rival_in'],
  ['lathe', 'lathe_door'], ['lathe_door', 'lathe_in'],
  ['parts', 'parts_door'], ['parts_door', 'parts_in'],
];
