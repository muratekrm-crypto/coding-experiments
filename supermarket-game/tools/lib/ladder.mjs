/**
 * The ladder of the first year: what there is to buy, from which day on, and for how much. It is the plan that all
 * departments, rooms, shelves and tools keep to, so that a hundred tasks end in one economy. As soon as a line, a room
 * or a piece of furniture exists in src/data, tests/tools/ladder.test.mjs holds its price and day against this list.
 */

/**
 * Supplier lines: day of the offer, fee in florins, number of products. The first line of a department (`opens`) brings
 * the piece of furniture it needs, and the fee covers it: Ivo's fridge, Otto's display case, a scale, a chest, an oven.
 * For all others the player needs places on shelves; `place` is what one costs where it is not a plain shelf.
 */
export const lines = {
  baking: { day: 1, fee: 10, goods: 4 },
  soups_and_sauces: { day: 1, fee: 15, goods: 4 },
  every_morning: { day: 3, fee: 40, goods: 5, opens: 'Dairy', place: 4 },
  from_the_sea: { day: 4, fee: 15, goods: 3 },
  breakfast: { day: 5, fee: 25, goods: 6 },
  pots: { day: 7, fee: 15, goods: 5, place: 4, after: 'every_morning' },
  bars: { day: 10, fee: 40, goods: 5, opens: 'Sweets and snacks' },
  crunch: { day: 11, fee: 15, goods: 5, after: 'bars' },
  biscuit_tin: { day: 12, fee: 20, goods: 5, after: 'bars' },
  from_the_ground: { day: 15, fee: 60, goods: 5, opens: 'Produce', place: 4 },
  from_the_tree: { day: 16, fee: 20, goods: 6, place: 4, after: 'from_the_ground' },
  soda: { day: 17, fee: 50, goods: 5, opens: 'Drinks' },
  salad: { day: 18, fee: 20, goods: 5, place: 4, after: 'from_the_ground' },
  cool_things: { day: 19, fee: 20, goods: 5, after: 'soda' },
  papers: { day: 20, fee: 40, goods: 4, opens: 'Kiosk' },
  juice: { day: 21, fee: 20, goods: 4, after: 'soda' },
  pias_stove: { day: 22, fee: 20, goods: 4 },
  frozen_garden: { day: 22, fee: 100, goods: 4, opens: 'Frozen', place: 5 },
  ices: { day: 23, fee: 25, goods: 4, place: 5, after: 'frozen_garden' },
  post_and_travel: { day: 24, fee: 20, goods: 4, after: 'papers' },
  frozen_suppers: { day: 26, fee: 25, goods: 4, place: 5, after: 'frozen_garden' },
  jar_sweets: { day: 30, fee: 15, goods: 5, after: 'bars' }, // Otto's favour: whenever he owes one
  breads: { day: 30, fee: 160, goods: 5, opens: 'Bakery', place: 4 },
  sweet_bakes: { day: 31, fee: 35, goods: 5, place: 5, after: 'breads' },
  suds: { day: 32, fee: 60, goods: 4, opens: 'Household' },
  paper_goods: { day: 33, fee: 25, goods: 4, after: 'suds' },
  light_and_power: { day: 34, fee: 25, goods: 4, after: 'suds' },
  home_and_pets: { day: 35, fee: 25, goods: 4, after: 'suds' },
  fine_pantry: { day: 36, fee: 30, goods: 5 },
  cold_cuts: { day: 36, fee: 240, goods: 3, opens: 'Deli and fish', place: 6 },
  todays_catch: { day: 37, fee: 60, goods: 4, place: 6, after: 'cold_cuts' },
  counter_bowls: { day: 38, fee: 40, goods: 3, place: 6, after: 'cold_cuts' },
  bathroom: { day: 39, fee: 90, goods: 4, opens: 'Health and beauty' },
  doctors_shelf: { day: 41, fee: 40, goods: 4, after: 'bathroom' },
  cheeses: { day: 43, fee: 25, goods: 6, place: 4, after: 'every_morning' },
  buckets: { day: 43, fee: 80, goods: 4, opens: 'Flowers and seasonal', place: 4 },
  season_table: { day: 44, fee: 40, goods: 6, after: 'buckets' },
  from_the_hold: { day: 51, fee: 200, goods: 6, opens: 'Imports' },
};

/** Rooms: the day on which one can have them, and florins. */
export const rooms = {
  tailor: { day: 14, price: 100 },
  workroom: { day: 21, price: 130, after: 'tailor' },
  yard: { day: 25, price: 180 },
  terrace: { day: 28, price: 80 },
  corner: { day: 33, price: 360, after: 'tailor' },
  cornerback: { day: 38, price: 240, after: 'corner' },
  loft: { day: 41, price: 280, after: 'workroom' },
  bay: { day: 43, price: 280, after: 'yard' },
  shed: { day: 47, price: 340, after: 'cornerback' },
  cold: { day: 50, price: 360, after: 'loft' },
};

/** The 24 tools and upgrades of content.md G. */
export const upgrades = {
  'box knife': { day: 2, price: 12 }, 'hand truck': { day: 4, price: 35 }, 'step stool': { day: 6, price: 18 }, 'good shoes': { day: 8, price: 30 },
  'tag printer': { day: 9, price: 25 }, 'apron pockets': { day: 11, price: 30 }, 'shop bell': { day: 12, price: 20 }, 'price rules': { day: 13, price: 35 },
  'wide broom': { day: 17, price: 30 }, 'stock lamp': { day: 19, price: 40 }, 'tea flask': { day: 21, price: 35 }, 'second telephone line': { day: 23, price: 50 },
  'window squeegee': { day: 24, price: 30 }, 'coin plates': { day: 25, price: 45 }, 'picture keys': { day: 27, price: 60 }, 'long belt': { day: 29, price: 140 },
  'better scanner': { day: 32, price: 90 }, 'foot pedal': { day: 33, price: 70 }, 'standing orders': { day: 34, price: 90 }, 'quick imprinter': { day: 37, price: 80 },
  'Curlew forecasts': { day: 40, price: 110 }, 'big hand truck': { day: 42, price: 90 }, 'printing press': { day: 45, price: 300 }, 'sticker gun': { day: 3, price: 0 },
};

/** Furniture that exists already, in florins. A place on a shelf comes to 2.20. */
export const furniture = {
  wall_shelf: 22, wide_wall_shelf: 42, low_aisle_shelf: 28, aisle_end: 16, corner_shelf: 12,
  basket_stack: 10, old_fridge: 45, storage_rack: 18, wide_storage_rack: 32, cardboard_cage: 12,
  pendant_lamp: 12, globe_lamp: 14, tube_lamp: 9, department_sign: 8, blackboard: 6, bench: 18, big_plant: 9, wall_clock: 10,
};

/** Who gets a wage, from which day on, florins a day: Pip on Saturdays, then till, shelves, and so on (content.md D). */
const WAGES = [[6, 16 / 7], [18, 28], [27, 30], [38, 32], [47, 34], [51, 40]];

/** Takings a day that design.md 9 hopes for, and how the days of a week differ. */
const TAKINGS = [[1, 40], [7, 110], [14, 230], [28, 620], [42, 1100], [56, 1700]];
const WEEKDAYS = [0.95, 0.88, 1, 1.05, 1.2, 1.2, 0.55];

const PLACES_PER_PRODUCT = 2.5;
const SHELF_PLACE = 2.2;
/** One storage rack for so many new products. */
const PRODUCTS_PER_RACK = 12;
/** Of the takings, after goods and waste. */
const MARGIN = 0.325;
/** When takings grow, so many days of the difference are bound in more goods. */
const MORE_GOODS = 2;

export function takingsOn(day) {
  const after = Math.max(1, TAKINGS.findIndex(([on]) => on >= day));
  const [[a, from], [b, to]] = [TAKINGS[after - 1], TAKINGS[after]];
  return from + ((to - from) * (day - a)) / (b - a);
}

const area = ({ x, z }) => (x[1] - x[0]) * (z[1] - z[0]);

/** Everything there is to buy, as one list. `house` are the rooms of src/data, for the rent; `rents` is economy.weeklyRentCentsPerSquareMetre. */
export function wares(house, rents) {
  const rent = (id) => (area(house[id]) * rents[house[id].use === 'either' ? 'storage' : house[id].use]) / 100;
  const shelves = (goods, place = SHELF_PLACE) => goods * PLACES_PER_PRODUCT * place + (goods / PRODUCTS_PER_RACK) * furniture.storage_rack;
  return [
    ...Object.entries(lines).map(([id, { day, fee, goods, place, opens, after }]) => ({ id, name: opens ?? id.replaceAll('_', ' '), kind: 'line', day, price: fee, more: opens ? 0 : shelves(goods, place), after, isBig: opens !== undefined })),
    ...Object.entries(rooms).map(([id, { day, price, after }]) => ({ id, name: `room: ${id}`, kind: 'room', day, price, more: 0, rent: rent(id), after, isBig: true })),
    ...Object.entries(upgrades).filter(([, { price }]) => price > 0).map(([id, { day, price }]) => ({ id, name: id, kind: 'upgrade', day, price, more: 0 })),
  ];
}

/**
 * A year of somebody who takes `skill` times the takings the design hopes for, keeps the money for the bills and the
 * next order, saves for the big things that are two days away, and otherwise buys what is cheapest.
 */
export function playYear(list, { skill = 1, start = 400, firstRent = 62, days = 56 } = {}) {
  const have = new Map();
  let cash = start - 40;
  let rent = firstRent;
  const rows = [];
  for (let day = 1; day <= days; day++) {
    const takings = takingsOn(day) * WEEKDAYS[(day - 1) % 7] * skill;
    const wages = WAGES.reduce((sum, [from, wage]) => sum + (day >= from ? wage : 0), 0);
    const power = 1 + have.size * 0.12;
    cash += takings * MARGIN - wages - power - (day > 1 ? (takingsOn(day) - takingsOn(day - 1)) * skill * MORE_GOODS * (1 - MARGIN) : 0);
    if (day % 7 === 0) cash -= rent;

    const isOffered = (thing, on) => !have.has(thing.id) && thing.day <= on && (!thing.after || have.has(thing.after));
    const cost = ({ price, more }) => price + more;
    let free = Math.max(0, cash - 20 - takingsOn(day) * skill * 0.15 - (rent * (day % 7)) / 7);
    const profit = Math.max(0, takingsOn(day) * skill * MARGIN - wages - power - rent / 7);
    const inReach = list.filter((thing) => isOffered(thing, day + 2) && cost(thing) <= free + 2 * profit);

    const bought = [];
    const buy = (thing) => {
      have.set(thing.id, day);
      cash -= cost(thing);
      free -= cost(thing);
      rent += thing.rent ?? 0;
      bought.push(thing);
    };
    // The big things in the order in which they come; whoever cannot pay the next one saves for it.
    const soon = list.filter((thing) => thing.isBig && isOffered(thing, day + 2)).toSorted((a, b) => a.day - b.day);
    for (const thing of soon) if (thing.day <= day && cost(thing) <= free) buy(thing);
    const wanted = soon.find((thing) => !have.has(thing.id));
    const saved = wanted ? Math.min(free, Math.max(0, cost(wanted) - profit * Math.max(1, wanted.day - day))) * 0.8 : 0;
    for (const thing of list.filter((other) => !other.isBig && isOffered(other, day)).toSorted((a, b) => cost(a) - cost(b))) {
      if (bought.length < 3 && cost(thing) <= free - saved) buy(thing);
    }
    rows.push({ day, takings, cash, rent, wages, inReach, bought });
  }
  return { rows, have, spent: list.reduce((sum, thing) => sum + (have.has(thing.id) ? thing.price + thing.more : 0), 0) };
}

/** The longest run of days without anything new. */
export function longestWait(rows) {
  let wait = 0;
  let longest = 0;
  for (const { bought } of rows) {
    wait = bought.length > 0 ? 0 : wait + 1;
    longest = Math.max(longest, wait);
  }
  return longest;
}
