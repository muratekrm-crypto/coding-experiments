/**
 * Plays whole days without pictures and shows in tables what people see and buy:
 *
 *   node tools/lab-attention.mjs
 *   node tools/lab-attention.mjs --only height,light --days 20
 *   node tools/lab-attention.mjs --only layout --set points.notice=8 --set whims.chance=0.5
 *
 * Every row is the same shop on the same days with the same visitors; only what the row says is different. `--days` is
 * the number of days for each row, `--set` changes a number of src/data/{attention,minds}.ts for this run, `--serving`
 * says who stands at the till: well, average, badly or clerk. A day takes about a second.
 */
import { parseArgs } from 'node:util';
import { importGame } from './lib/sim.mjs';

const text = (value) => ({ type: 'string', default: value });
const { values } = parseArgs({
  options: { days: text('6'), only: text(''), serving: text('average'), seed: text('100'), set: { type: 'string', multiple: true, default: [] } },
});
const game = await importGame(
  'tests/sim/minds-lab.ts', 'tests/sim/minds-places.ts', 'src/data/index.ts', 'src/data/attention.ts', 'src/data/minds.ts', 'src/data/kinds.ts', 'src/sim/state/prices.ts', 'src/sim/state/displays.ts',
  'src/sim/look/light.ts', 'src/sim/look/shelves.ts', 'src/test/presets.ts',
);
const { CHEWS, TEA, carelessGoods, carelessLamps, findIn, labShop, limits, places: spots, products, quietGoods, salesOf, shareOf, swapStands, thoughtfulGoods, tryDays, tryOut } = game;

for (const change of values.set) {
  const [path, value] = change.split('=');
  const keys = path.split('.');
  const last = keys.pop();
  const at = keys.reduce((found, key) => found?.[key], game);
  if (!at || !(last in at)) throw new Error(`There is no number called ${path}`);
  at[last] = JSON.parse(value);
}

const options = { days: Number(values.days), seed: Number(values.seed), serving: values.serving };
const chosen = values.only.split(',').filter(Boolean);
const begin = process.cpuUsage();
let played = 0;

/** The days for one row of a table. */
function days(goods, { shelves, lamps, ...more } = {}) {
  const totals = tryOut(labShop(goods, { shelves, lamps }), { ...options, ...more });
  played += totals.days;
  return totals;
}

const round = (value, places = 1) => Number(value.toFixed(places));
const guilders = (cents, places = 2) => round(cents / 100, places);

/** A table with a title, unless other ones were asked for. */
function section(name, title, rows) {
  if (chosen.length > 0 && !chosen.includes(name)) return;
  console.log(`\n${title}`);
  console.table(rows());
}

/** What happened to some goods, compared with the row that is called `usual`. `more` can add columns. */
function compare(variants, wanted, { of = 'sold', more = () => ({}) } = {}) {
  const all = Object.entries(variants).map(([name, make]) => [name, salesOf(make(), ...wanted)]);
  const usual = all.find(([name]) => name.includes('usual')) ?? all[0];
  return Object.fromEntries(all.map(([name, sales]) => [name, {
    looked: sales.looks, noticed: sales.noticed, taken: sales.taken, ...more(sales), 'to adults': sales.adults, 'to children': sales.children,
    'compared with usual': round(sales[of] / Math.max(1, usual[1][of]), 2),
  }]));
}

/* ------------------------------------------------------------------ whole days */

const visits = (sums) => ({
  visits: sums.visits, 'buy something': round(sums.buyers / sums.visits, 2), units: round(sums.units / sums.visits), 'ƒ each': guilders(sums.cents / sums.visits),
  'of it whims': guilders(sums.whims / sums.visits), 'found of list': round(sums.got / Math.max(1, sums.needs), 2), seconds: round(sums.seconds / sums.visits, 0),
  score: round(sums.score.total / sums.visits, 0), good: round(sums.good / sums.visits, 2), bad: round(sums.bad / sums.visits, 2),
});
const day = (totals) => ({ 'ƒ a day': guilders(totals.cents / totals.days, 0), ...visits(totals), 'left after closing': `${round(totals.after)} s` });

section('days', 'An ordinary shop of 48 m² in its second week, and who comes', () => {
  const totals = days(quietGoods());
  const kinds = Object.entries(totals.kinds).map(([kind, sums]) => [kind, visits(sums)]);
  const list = (counts) => Object.entries(counts).toSorted((a, b) => b[1] - a[1]).map(([name, count]) => `${name} ${count}`).join(', ');
  console.log(`Said: ${list(totals.remarks)}\nNot got: ${list(totals.missed)}`);
  return Object.fromEntries([['everybody', visits(totals)], ...kinds]);
});

section('serving', 'Who stands at the till', () =>
  Object.fromEntries(['well', 'average', 'badly', 'clerk'].map((serving) => {
    const totals = days(quietGoods(), { serving });
    return [serving, { ...day(totals), waited: totals.remarks.waiting ?? 0, 'points for waiting': round(totals.score.waiting / totals.visits), 'for service': round(totals.score.service / totals.visits) }];
  })));

section('growth', 'The shops one starts the tests with, and what the design hopes for on such days', () => {
  const shops = [
    ['day 1, poured where there was room', '10 people, ƒ40', (seed) => game.startShop(game.firstMorning(), { seed, day: 1 })],
    ['day 1, the same goods arranged well', '10 people, ƒ40', (seed) => game.startShop(game.goodFirstMorning(), { seed, day: 1 })],
    ['day 2 (slice)', '12 people, ƒ50', (seed) => game.startPreset('slice', { seed, bot: true })],
    ['day 12 (week2)', '35 people, ƒ210', (seed) => game.startPreset('week2', { seed, bot: true })],
    ['54 products, a good name', '55 people, ƒ430', (seed) => {
      const sim = game.startPreset('full_shop', { seed, bot: true });
      sim.state.town.reputation = 62;
      return sim;
    }],
  ];
  return Object.fromEntries(shops.map(([name, hope, start]) => {
    const totals = tryDays(start, options);
    played += totals.days;
    return [name, { people: round(totals.visits / totals.days), ...day(totals), hope, 'most at once': totals.most }];
  }));
});

/* ------------------------------------------------------------------ one factor at a time */

/** The boards of the shelf in the middle of the back wall. Tea stands on the fourth one from the floor. */
const MIDDLE = 2;
const onBoard = (shelf, from, to) => () => {
  const goods = quietGoods();
  for (const slot of [0, 1]) if (from !== to) swapStands(goods, [shelf, `${from}:${slot}`], [shelf, `${to}:${slot}`]);
  return days(goods);
};
const boards = ['on the floor', 'second', 'third', 'fourth', 'top board'];

const percent = (part) => Math.round(100 * part);

/** Seeds for each place. */
const PLACES = 12;

for (const [shop, where] of Object.entries({ first: 'the first shop', slice: 'the one after it' })) {
  section('places', `One slot on a tall shelf in ${where}: how many of the grown-ups who want the thing find it`, () => {
    const rows = Object.entries(spots).map(([name, place]) => {
      const found = findIn(shop, place, { seeds: PLACES });
      played += PLACES;
      const why = Object.entries(found.missed).toSorted(([, a], [, b]) => b - a).map(([reason, count]) => `${reason} ${percent(count / found.wanted)}`);
      return [name, { 'want it': found.wanted, 'find it, %': percent(shareOf(found)), 'as it should be': limits[name].map(percent).join(' to '), 'the others': why.join(', ') }];
    });
    return Object.fromEntries(rows);
  });
}

section('height', 'Tea by shelf height: 0.14, 0.52, 0.9, 1.28 and 1.66 m', () =>
  compare(Object.fromEntries(boards.map((name, i) => [i === 0 ? `${name} (usual)` : name, onBoard(MIDDLE, 3, i)])), [TEA], { of: 'adults' }));

section('height', 'Caramel chews by shelf height', () =>
  compare(Object.fromEntries(boards.slice(0, 4).map((name, i) => [i === 3 ? `${name} (usual)` : name, onBoard(6, 0, i)])), [CHEWS], { of: 'children' }));

const others = [{ x: 1.25, z: -1.75 }, { x: 3.75, z: -1.75 }, { x: 6.25, z: -2.25 }];
section('light', 'Tea by light: 1 is what a lamp gives right below it', () => {
  const variants = {
    'no lamp near it': [...others, { x: 6.25, z: -4 }],
    'a lamp 2 m away': [...others, { x: 4.5, z: -4.75 }],
    'between two lamps (usual)': undefined,
    'a lamp right above': [...others, { x: 6.25, z: -4 }, { x: 2.5, z: -5.1 }],
  };
  const levels = Object.entries(variants).map(([name, lamps]) => {
    const sim = game.startShop(labShop(quietGoods(), { lamps }));
    const shelf = game.shelvesOf(sim).all.find(({ place }) => game.slotAt(sim.state.shop, place)?.product === TEA);
    return [name, { light: round(game.lightsNow(sim)(shelf), 2) }];
  });
  const rows = compare(Object.fromEntries(Object.entries(variants).map(([name, lamps]) => [name, () => days(quietGoods(), { lamps })])), [TEA]);
  return Object.fromEntries(levels.map(([name, level]) => [name, { ...level, ...rows[name] }]));
});

const teaIn = (places, stand = TEA) => {
  const goods = quietGoods();
  for (const slot of ['3:0', '3:1']) delete goods[MIDDLE][slot];
  for (const [shelf, slot] of places) goods[shelf][slot] = stand;
  return goods;
};
section('facings', 'Tea by facings: packages side by side', () =>
  compare({
    'one slot': () => days(teaIn([[MIDDLE, '3:0']])),
    'two slots side by side (usual)': () => days(quietGoods()),
    'two slots above each other': () => days(teaIn([[MIDDLE, '3:0'], [MIDDLE, '2:0']])),
    'four slots, two and two': () => days(teaIn([[MIDDLE, '3:0'], [MIDDLE, '3:1'], [MIDDLE, '2:0'], [MIDDLE, '2:1']])),
  }, [TEA]));

const BISCUITS = 'dunkerby_butter_biscuits';
section('door', 'Biscuits, which people do not look for but take if they see them, on a low shelf of their own', () => {
  const goods = () => {
    const rest = quietGoods();
    for (const place of ['0:1', '1:1']) delete rest[4][place];
    return [...rest, { '1:0': BISCUITS, '1:1': BISCUITS, '2:0': BISCUITS, '2:1': BISCUITS }];
  };
  const usual = { ...game.doorway };
  const standing = (x, z, change = {}) => () => {
    Object.assign(game.doorway, change);
    try {
      return days(goods(), { shelves: [...game.labShelves, { kind: 'low_aisle_shelf', x, z, rot: 1 }] });
    } finally {
      Object.assign(game.doorway, usual);
    }
  };
  return compare({
    'right behind the door (usual)': standing(5, -1.25),
    'there, if people had eyes for it at once': standing(5, -1.25, { factor: 1, stops: 0 }),
    'two metres further in': standing(4, -3.25),
  }, [BISCUITS]);
});

const both = [[MIDDLE, '3:0'], [MIDDLE, '3:1']];
section('order', 'Tea by order', () =>
  compare({
    'full (usual)': () => days(quietGoods()),
    'half full, faced up': () => days(teaIn(both, [TEA, 0.5])),
    'half full, the front rows gone': () => days(teaIn(both, [TEA, 0.5, 0.5])),
    'a few left, faced up': () => days(teaIn(both, [TEA, 0.15])),
    'a few left at the back': () => days(teaIn(both, [TEA, 0.15, 0.85])),
  }, [TEA]));

section('company', 'Tea by what else stands on the shelf, all of it at its usual height', () => {
  const among = (...swaps) => () => {
    const goods = quietGoods();
    for (const [shelf, level] of swaps) for (const slot of [0, 1]) swapStands(goods, [MIDDLE, `${level}:${slot}`], [shelf, `${level}:${slot}`]);
    return days(goods);
  };
  return compare({
    'coffee, cereal, oats (usual)': among(),
    'coffee, and three other kinds': among([5, 0], [3, 1], [0, 4]),
    'crisps, fish, chocolate, soups': among([5, 0], [3, 1], [6, 2], [0, 4]),
  }, [TEA]);
});

section('end', 'Biscuits on the low shelf in the middle, all of them on the third board', () => {
  const at = (shelf, slots) => {
    const goods = quietGoods();
    for (const slot of slots) goods[shelf][slot] = BISCUITS;
    for (const place of ['0:1', '1:1']) delete goods[4][place];
    return () => days(goods);
  };
  return compare({ 'on its long side (usual)': at(9, ['5:0', '5:1']), 'at its end': at(10, ['2:0', '2:1']) }, [BISCUITS]);
});

section('pairs', 'Butter biscuits on the second board, and where the tea stands', () => {
  // The same place for the biscuits each time, and no other ones that could be bought instead.
  const at = (...tea) => () => {
    const goods = quietGoods();
    goods[4] = {};
    for (const slot of ['3:0', '3:1']) delete goods[MIDDLE][slot];
    for (const slot of ['1:0', '1:1']) goods[MIDDLE][slot] = BISCUITS;
    for (const [shelf, slot] of tea) goods[shelf][slot] = TEA;
    // Only one in four has tea on the list and biscuits not: that takes more days to show.
    return days(goods, { days: options.days * 3 });
  };
  return compare({
    'no tea at all': at(),
    'tea in another corner (usual)': at([7, '3:0'], [7, '3:1']),
    'tea right above them': at([MIDDLE, '2:0'], [MIDDLE, '2:1']),
  }, [BISCUITS], { more: ({ paired }) => ({ 'because of the tea': paired }) });
});

section('price', 'Tea by price, compared with what people think is fair', () => {
  const rows = [0.8, 0.9, 1, 1.05, 1.1, 1.15, 1.2, 1.3, 1.4, 1.5].map((ratio) => {
    const totals = days(quietGoods(), {
      before: (sim) => {
        const fair = game.fairPriceOf(sim.state, TEA);
        sim.do({ type: 'price.set', product: TEA, price: Math.round((fair * ratio) / 5) * 5 });
      },
    });
    const sales = salesOf(totals, TEA);
    const cost = products.get(TEA).cost;
    return [`${ratio} of it`, {
      sold: sales.sold, 'ƒ': guilders(sales.cents), 'left of it after buying': guilders(sales.cents - cost * sales.sold),
      'points for prices': round(totals.score.price / totals.visits), 'ƒ a day': guilders(totals.cents / totals.days, 0),
    }];
  });
  return Object.fromEntries(rows);
});

/* ------------------------------------------------------------------ everything together */

section('layout', 'The same goods, the same furniture, the same people', () => {
  const rows = {
    careless: day(days(carelessGoods(), { lamps: carelessLamps })),
    'neither (usual)': day(days(quietGoods())),
    thoughtful: day(days(thoughtfulGoods())),
  };
  console.log(`thoughtful compared with careless: ${round(rows.thoughtful['ƒ a day'] / rows.careless['ƒ a day'], 2)}`);
  return rows;
});

const { user, system } = process.cpuUsage(begin);
console.log(`\n${played} days, ${round((user + system) / 1000 / Math.max(1, played), 0)} ms each`);
