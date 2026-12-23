/**
 * Every number of the shop rules that one may want to tune: shop, slots, cartons, orders, prices, money, day.
 * Money is in cents. Costs and fair prices of single products are in products/, fees of suppliers in lines.ts,
 * prices of furniture in specs/furniture.
 */
import type { GroupId, RoomId } from './types';

export const economy = {
  /** What Dot left in the till. */
  startCashCents: 40_000,

  furniture: {
    /** Part of its price that a piece still brings when it is sold. */
    resalePart: 0.6,
  },

  /** What it costs to take a room over, wall and all. null: it was ours from the beginning. */
  roomCents: {
    shop: null, back: null, tailor: 40_000, workroom: 50_000, yard: 70_000, terrace: 25_000, corner: 120_000, cornerback: 90_000,
    loft: 100_000, bay: 90_000, shed: 110_000, cold: 130_000,
  } satisfies Record<RoomId, number | null>,

  surfaces: {
    floorCentsPerSquareMetre: 100,
    /** Paint and paper for the walls of a room, by the size of its floor. */
    wallCentsPerSquareMetre: 60,
    shopfrontCents: 6_000,
  },

  /** Due on Sunday evening. The first shop with its back room comes to 60 florins. */
  weeklyRentCentsPerSquareMetre: { sales: 100, storage: 50, outside: 30 },

  power: {
    centsPerKilowattHour: 20,
    /** Appliances run day and night, lamps while the shop is open. */
    applianceHoursPerDay: 24,
  },

  orders: {
    /** Goods for one morning below this sum cost the fee. */
    minimumCents: 1_500,
    feeCents: 150,
    /** Cartons on one order form. */
    mostCartons: 80,
  },

  /** Cousin Bram brings one carton at a time. */
  express: { feeCents: 250, leastMinutes: 25, mostMinutes: 55 },

  prices: {
    /** The tag face: bargain at this part of the fair price or below, dear at this part or above. */
    bargainUpTo: 0.9,
    dearFrom: 1.1,
    highestTagCents: 9_995,
    /** Percent a rule may add to the fair price or take from it. */
    ruleLeastPercent: -50,
    ruleMostPercent: 100,

    /** On Mondays suppliers change the cost of some products by a few percent. */
    costChangeChance: 0.35,
    costChangeLeastPart: 0.03,
    costChangeMostPart: 0.08,
    /** They never get further away from the usual cost than this. */
    costRangePart: 0.18,

    /** The fair price goes this part of the way to where season and cost want it, every morning. */
    fairStepPart: 0.12,
    /** How much of a change of cost people come to accept. */
    fairFollowsCostPart: 0.6,
    /** What people think wanders by up to this part from one morning to the next. */
    fairWanderPart: 0.006,
    fairRangePart: 0.25,
  },

  cartons: {
    /** Top of the highest carton of a stack one builds by hand. */
    stackMetres: 1.75,
    /** Stacks from the van are lower, so that one gets at the top one. */
    deliveryStackMetres: 1.2,
    /** Hours of steady rain until cardboard is soft. */
    soakHours: 3,
    /** Flat cartons under one arm. */
    cardsUnderArm: 8,
    /** What the paper man pays for one from the cage. */
    cardCents: 5,
  },

  forecast: {
    /** Takings of a day before there is any day to go by. */
    firstTakingsCents: 4_000,
    /** Part of the takings that goes into new goods, before there are sales to go by. */
    goodsPart: 0.69,
  },
};

/**
 * What the season does to the fair price, in spring, summer, autumn and winter. The change creeps in over
 * about a week. Groups that are not named cost the same all year.
 */
export const seasonOfPrices: Record<GroupId, [number, number, number, number]> = {
  soups: [1, 0.94, 1.03, 1.08],
  baking: [1, 0.96, 1.04, 1.06],
  sugar: [1, 1.05, 1, 1.02],
  tea: [1, 0.95, 1.02, 1.07],
  coffee_and_cocoa: [1, 0.95, 1.02, 1.07],
  spreads: [1.03, 1, 0.95, 1],
  tinned_vegetables: [1.04, 0.95, 0.96, 1.05],
  chocolate: [1, 0.93, 1, 1.08],
  crisps_and_nuts: [1, 1.05, 1, 1],
  fruit: [1.06, 0.92, 0.95, 1.08],
  salad: [1.05, 0.9, 1, 1.12],
  cooking_vegetables: [1.05, 0.95, 0.92, 1.05],
  soda: [1, 1.08, 1, 0.95],
  juice: [1, 1.05, 0.98, 1],
  water: [1, 1.1, 1, 0.95],
  ice_cream: [1, 1.1, 0.96, 0.9],
  candles_and_matches: [0.97, 0.95, 1.04, 1.08],
  flowers: [0.95, 0.95, 1.05, 1.12],
  fresh_fish: [1, 0.95, 1, 1.08],
};
