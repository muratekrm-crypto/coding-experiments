import type { Run } from './run.ts';

type Range = readonly [least: number, most: number];

/** Design §7 and the task of the bots. Minutes, seconds, shares; per kind of player. */
interface Target {
  minutes?: Range;
  first?: Range;
  trip?: Range;
  shoves?: Range;
  /** Shoves and strokes. */
  actions?: Range;
  bursts?: Range;
  /** The longest stretch in minutes without a purchase, and without a new kind of passenger or behaviour. */
  dry?: Range;
  stale?: Range;
  choice?: Range;
  /** The longest stretch without a new record, in trips. */
  flat?: Range;
  tripsPerPart?: Range;
  /** Loads folded on a trip, by their own hand. */
  loads?: Range;
  /** For those who take all evening: this many aboard after three hours, and still climbing. */
  best?: Range;
}
const people: Target = { first: [0, 2], trip: [25, 60], shoves: [12, 25], stale: [0, 4], choice: [2, 4] };
const busy: Target = { trip: [25, 60], actions: [12, 25], stale: [0, 5], choice: [2, 4] };
const deep: Target = { stale: [0, 10], choice: [2, 6] };
const huge: Target = { stale: [0, 8], choice: [1, 9], trip: [25, 75] };
export const TARGETS: Readonly<Record<number, Readonly<Record<string, Target>>>> = {
  1: {
    careless: { ...people, choice: [1, 4], minutes: [38, 50], stale: [0, 6] },
    average: { ...people, minutes: [24, 31], bursts: [0.1, 0.2], dry: [0, 3], flat: [0, 7] },
    expert: { ...people, minutes: [19, 25], dry: [0, 3] },
    gentle: { minutes: [30, 45] },
    deaf: { minutes: [25, 45] },
    // Whoever keeps buying gets there, however they play.
    masher: { minutes: [32, 65] },
    timid: { minutes: [33, 65] },
    burster: { minutes: [45, 100] },
    // No faster than the one who plays the same and does not wait.
    haggler: { minutes: [20, 180] },
  },
  2: {
    careless: { ...busy, choice: [1, 4], minutes: [50, 75], stale: [0, 11] },
    average: { ...busy, minutes: [39, 49], dry: [0, 3], stale: [0, 4.3], flat: [0, 7], tripsPerPart: [1, 3] },
    expert: { ...busy, minutes: [30, 42], dry: [0, 4] },
    gentle: { minutes: [40, 65] },
    deaf: { minutes: [32, 60] },
    masher: { minutes: [45, 100] },
    timid: { minutes: [50, 110] },
    // Never pulls the cord, and gets on.
    burster: { minutes: [90, 200] },
    // Clearly slower than the average, but there.
    dry: { minutes: [50, 90] },
    // Never shoves, and gets on.
    masseur: { best: [600, 2500] },
  },
  3: {
    careless: { ...deep, choice: [1, 4], minutes: [75, 110], stale: [0, 12] },
    average: { ...deep, minutes: [48, 63], dry: [0, 4.5], tripsPerPart: [1, 3], loads: [1.5, 5], trip: [60, 150] },
    expert: { ...deep, minutes: [35, 46], dry: [0, 5], loads: [2, 7], trip: [60, 160] },
    gentle: { minutes: [46, 80] },
    deaf: { minutes: [34, 60] },
    masher: { minutes: [60, 110] },
    timid: { minutes: [70, 130] },
    burster: { minutes: [90, 260] },
    dry: { minutes: [48, 80] },
    // Shoves nobody and folds nobody, and gets on.
    masseur: { best: [5000, 50_000] },
    // Clearly slower than whoever dives; and whoever will not come out is thrown out, and learns it that way.
    landlubber: { minutes: [54, 90] },
    mole: { minutes: [70, 130] },
  },
  4: {
    careless: { ...huge, minutes: [65, 105], stale: [0, 10] },
    average: { ...huge, minutes: [55, 70], dry: [0, 6], loads: [0.02, 0.5] },
    expert: { ...huge, minutes: [45, 66], dry: [0, 7] },
    gentle: { minutes: [55, 90] },
    deaf: { minutes: [50, 90] },
    // Hammering is the worst that one can do in every district. It gets there.
    masher: { minutes: [100, 160] },
    timid: { minutes: [60, 110] },
    burster: { minutes: [55, 120] },
    dry: { minutes: [55, 90] },
    // Never folds anything by hand, or never understands any district: slower, and there.
    landlubber: { minutes: [55, 95] },
    stubborn: { minutes: [66, 100] },
    waiter: { minutes: [90, 160] },
    mole: { minutes: [55, 100] },
    // Leaves it all to the parts, as nobody else shoves here, and gets on.
    masseur: { best: [100_000, 1_000_000] },
  },
};

export interface Summary {
  bot: string;
  runs: number;
  done: number;
  best: number;
  /** Medians over the runs, unless it says otherwise. */
  minutes: number;
  spread: Range;
  /** Minutes until the first part. The slowest of all runs. */
  first: number;
  trips: number;
  /** Seconds from one open door to the next, and of that at the door. */
  trip: number;
  atDoor: number;
  shoves: number;
  strokes: number;
  actions: number;
  pffts: number;
  crew: number;
  /** Act III, a trip: share of the time spent inside, times gone in, loads folded by their own hand and by apprentices, bursts in there. A load: seconds, shoves, squeeze. */
  inside: number;
  dives: number;
  loads: number;
  helped: number;
  pops: number;
  /** In the whole act: lifted and slid off, folded twice, in time and rung. */
  tricks: { lifts: number; slides: number; doubles: number; express: number; rings: number };
  packed: { seconds: number; shoves: number; cram: number };
  /** Act IV, a trip: giants folded; and in the whole act: jams, people who were outside again after a burst, and minutes in each district. */
  giants: number;
  jams: number;
  lost: number;
  districts: { id: string; minutes: number }[];
  /** Share of the room that is air as the bus leaves. */
  air: number;
  people: number;
  pace: number;
  perfect: number;
  dull: number;
  streak: number;
  cram: number;
  bursts: number;
  saves: number;
  purchases: number;
  /** Minutes between purchases: usual, and the longest of a run. The same between new things. */
  gap: number;
  dry: number;
  dryMost: number;
  tripsPerPart: number;
  news: number;
  stale: number;
  staleMost: number;
  staleAt: number;
  choice: number;
  /** The most people so far at the end of every three minutes: medians over the runs that were still going. */
  climb: { minute: number; best: number }[];
  /** Trips from one record to the next: usual, the longest of a run, and the minute in which the worst of all began. */
  step: number;
  flat: number;
  flatMost: number;
  flatAt: number;
  /** Things that hang on the wall at the end of the act. */
  wall: number;
  /** Share of purchases at a lower price than the full one. */
  haggled: number;
  /** Coins a minute in the last third, against the average player. */
  income: { plain: number; squeeze: number; applause: number; tips: number; laughs: number; salvage: number };
  milestones: { id: string; minutes: number }[];
  order: { id: string; minutes: number; bought: number }[];
  warnings: string[];
}

export const median = (list: readonly number[]): number => {
  if (list.length === 0) return Number.NaN;
  const s = [...list].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2;
};
const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const gaps = (times: readonly number[], end: number): { long: number; at: number }[] => [...times, end].map((t, i) => ({ long: (t - (times[i - 1] ?? 0)) / 60, at: (times[i - 1] ?? 0) / 60 }));

export function summarise(bot: string, runs: readonly Run[], act: number): Summary {
  const each = (f: (r: Run) => number): number => median(runs.map(f));
  const share = (f: (r: Run) => number, of: (r: Run) => number): number => each((r) => f(r) / Math.max(1, of(r)));
  const sum = (r: Run, f: (t: Run['trips'][number]) => number): number => r.trips.reduce((n, t) => n + f(t), 0);
  const longest = (r: Run, times: number[]) => gaps(times, r.seconds).reduce((a, b) => (b.long > a.long ? b : a));
  const dry = runs.map((r) => longest(r, r.bought.map((b) => b.at)).long);
  const stale = runs.map((r) => longest(r, r.news.filter((n) => n.what !== 'milestone').map((n) => n.at)));
  const all = (f: (t: Run['trips'][number]) => number): number => mean(runs.map((r) => sum(r, f)));
  const earned = all((t) => t.plain + t.squeeze + t.applause + t.tips + t.salvage) || 1;
  const cycle = (r: Run): number[] => r.trips.slice(1).map((t, i) => t.from - r.trips[i]!.from);
  const load = (f: (x: Run['packed'][number]) => number): number => median(runs.flatMap((r) => r.packed.map(f)));
  const worst = stale.reduce((a, b) => (b.long > a.long ? b : a));

  // The trips that brought a new record, and how long it took from one to the next.
  const climbs = runs.map((r) => {
    const trips = [...new Set(r.records.map((x) => x.trip))];
    return trips.slice(1).map((t, i) => ({ long: t - trips[i]!, at: (r.trips[trips[i]!]?.to ?? 0) / 60 }));
  });
  const flats = climbs.map((c) => c.reduce((a, b) => (b.long > a.long ? b : a), { long: 0, at: 0 }));
  const flattest = flats.reduce((a, b) => (b.long > a.long ? b : a));
  const bestAt = (r: Run, t: number): number => r.records.reduce((n, x) => (x.at <= t ? x.people : n), 0);
  const climb: Summary['climb'] = [];
  for (let minute = 3; ; minute += 3) {
    const still = runs.filter((r) => r.seconds >= minute * 60);
    if (still.length < runs.length / 2) break;
    climb.push({ minute, best: median(still.map((r) => bestAt(r, minute * 60))) });
  }

  const s: Summary = {
    bot, runs: runs.length, done: runs.filter((r) => r.done).length, best: each((r) => r.best),
    minutes: each((r) => r.seconds / 60), spread: [Math.min(...runs.map((r) => r.seconds)) / 60, Math.max(...runs.map((r) => r.seconds)) / 60],
    first: Math.max(...runs.map((r) => (r.bought[0]?.at ?? r.seconds) / 60)),
    trips: each((r) => r.trips.length), trip: median(runs.flatMap(cycle)), atDoor: median(runs.flatMap((r) => r.trips.map((t) => t.to - t.from))),
    shoves: median(runs.flatMap((r) => r.trips.map((t) => t.shoves))),
    strokes: median(runs.flatMap((r) => r.trips.map((t) => t.strokes))), actions: median(runs.flatMap((r) => r.trips.map((t) => t.shoves + t.strokes))),
    pffts: median(runs.flatMap((r) => r.trips.map((t) => t.pffts))), crew: median(runs.flatMap((r) => r.trips.map((t) => t.crew))), air: mean(runs.flatMap((r) => r.trips.map((t) => t.air))),
    inside: share((r) => sum(r, (t) => t.inside), (r) => sum(r, (t) => t.to - t.from)), dives: share((r) => sum(r, (t) => t.dives), (r) => r.trips.length),
    loads: share((r) => sum(r, (t) => t.loads), (r) => r.trips.length), helped: share((r) => sum(r, (t) => t.helped), (r) => r.trips.length), pops: share((r) => sum(r, (t) => t.pops), (r) => r.trips.length),
    tricks: { lifts: each((r) => sum(r, (t) => t.lifts)), slides: each((r) => sum(r, (t) => t.slides)), doubles: each((r) => sum(r, (t) => t.doubles)), express: each((r) => sum(r, (t) => t.express)), rings: each((r) => sum(r, (t) => t.rings)) },
    packed: { seconds: load((x) => x.seconds), shoves: load((x) => x.shoves), cram: load((x) => x.cram) },
    giants: share((r) => sum(r, (t) => t.giants), (r) => r.trips.length), jams: each((r) => sum(r, (t) => t.jams)), lost: each((r) => sum(r, (t) => t.lost)), districts: [],
    people: each((r) => r.trips.length > 0 ? r.trips.at(-1)!.people : 0),
    pace: each((r) => sum(r, (t) => t.shoves) / (sum(r, (t) => t.to - t.from) / 60)),
    perfect: share((r) => sum(r, (t) => t.perfect), (r) => sum(r, (t) => t.shoves)), dull: share((r) => sum(r, (t) => t.dull), (r) => sum(r, (t) => t.shoves)),
    streak: median(runs.flatMap((r) => r.trips.map((t) => t.streak))), cram: median(runs.flatMap((r) => r.trips.filter((t) => !t.burst).map((t) => t.cram))),
    bursts: share((r) => sum(r, (t) => +t.burst), (r) => r.trips.length), saves: share((r) => sum(r, (t) => +t.saved), (r) => r.trips.length),
    purchases: each((r) => r.bought.length), gap: median(runs.flatMap((r) => r.bought.slice(1).map((b, i) => (b.at - r.bought[i]!.at) / 60))),
    dry: median(dry), dryMost: Math.max(...dry), tripsPerPart: share((r) => r.trips.length, (r) => r.bought.length),
    news: each((r) => r.news.length), stale: median(stale.map((x) => x.long)), staleMost: worst.long, staleAt: worst.at,
    choice: median(runs.flatMap((r) => r.trips.slice(1).map((t) => t.choice))),
    climb, step: mean(climbs.flat().map((x) => x.long)), flat: median(flats.map((x) => x.long)), flatMost: flattest.long, flatAt: flattest.at, wall: each((r) => r.wall),
    haggled: share((r) => r.bought.filter((b) => b.share < 1).length, (r) => r.bought.length),
    income: {
      plain: all((t) => t.plain) / earned, squeeze: all((t) => t.squeeze) / earned, applause: all((t) => t.applause) / earned, tips: all((t) => t.tips) / earned, laughs: all((t) => t.laughs) / earned,
      salvage: all((t) => t.salvage) / earned,
    },
    milestones: [], order: [], warnings: [],
  };
  for (const { id } of runs[0]!.milestones) {
    s.milestones.push({ id, minutes: median(runs.map((r) => (r.milestones.find((m) => m.id === id)?.at ?? Number.NaN) / 60).filter((x) => !Number.isNaN(x))) });
  }
  for (const id of new Set(runs.flatMap((r) => r.bought.map((b) => b.id)))) {
    const firsts = runs.map((r) => r.bought.find((b) => b.id === id)?.at).filter((t) => t !== undefined);
    s.order.push({ id, minutes: median(firsts) / 60, bought: mean(runs.map((r) => r.bought.filter((b) => b.id === id).length)) });
  }
  for (const id of new Set(runs.flatMap((r) => r.districts.map((d) => d.id)))) {
    const stays = runs.flatMap((r) => r.districts.flatMap((d, i) => (d.id === id ? [((r.districts[i + 1]?.at ?? r.seconds) - d.at) / 60] : [])));
    s.districts.push({ id, minutes: median(stays) });
  }
  s.order.sort((a, b) => a.minutes - b.minutes);

  const target = TARGETS[act]?.[bot];
  if (target?.minutes && s.done < s.runs) s.warnings.push(`only ${s.done} of ${s.runs} runs got to the end of the act`);
  for (const [what, [least, most]] of Object.entries(target ?? {}) as [keyof Target, Range][]) {
    const x = s[what];
    if (!(x >= least && x <= most)) s.warnings.push(`${what} is ${x.toFixed(2)}, should be ${least} to ${most}`);
  }
  if (runs.some((r) => r.refused > r.trips.length)) s.warnings.push('many commands were refused: the bot does not understand the game');
  return s;
}

// As text

const clock = (minutes: number): string => (Number.isFinite(minutes) ? `${Math.floor(minutes)}:${String(Math.floor((minutes % 1) * 60)).padStart(2, '0')}` : '-');
const percent = (x: number): string => `${Math.round(x * 100)}%`;
const n1 = (x: number): string => x.toFixed(1);

const ROWS: [string, (s: Summary) => string][] = [
  ['got there', (s) => (s.done === s.runs ? 'all' : `${s.done}/${s.runs}, ${Math.round(s.best)}`)],
  ['time to the end', (s) => clock(s.minutes)],
  ['  fastest, slowest', (s) => `${clock(s.spread[0])}-${clock(s.spread[1])}`],
  ['first part (slowest)', (s) => clock(s.first)],
  ['trips', (s) => String(Math.round(s.trips))],
  ['seconds a trip', (s) => String(Math.round(s.trip))],
  ['  at the door', (s) => String(Math.round(s.atDoor))],
  ['shoves a trip', (s) => String(s.shoves)],
  ['  strokes, pffffts', (s) => `${s.strokes}, ${s.pffts}`],
  ['  by conductors', (s) => String(s.crew)],
  ['  air as it leaves', (s) => `${n1(s.air * 100)}%`],
  ['inside, of the trip', (s) => (s.dives > 0 ? percent(s.inside) : '-')],
  ['  dives, loads', (s) => `${n1(s.dives)}, ${n1(s.loads)}`],
  ['  by apprentices', (s) => n1(s.helped)],
  ['  bursts in there', (s) => s.pops.toFixed(2)],
  ['  to the roof, slid off', (s) => `${s.tricks.lifts}, ${s.tricks.slides}`],
  ['  folded twice', (s) => String(s.tricks.doubles)],
  ['  ticking: in time, rung', (s) => `${s.tricks.express}, ${s.tricks.rings}`],
  ['  a load: seconds', (s) => (s.loads > 0 ? String(Math.round(s.packed.seconds)) : '-')],
  ['  shoves, squeeze', (s) => (s.loads > 0 ? `${s.packed.shoves}, ${n1(s.packed.cram)}` : '-')],
  ['giants a trip, jams', (s) => (s.giants > 0 ? `${n1(s.giants)}, ${Math.round(s.jams)}` : '-')],
  ['  lost by bursts', (s) => (s.giants > 0 ? String(Math.round(s.lost)) : '-')],
  ['shoves a minute', (s) => String(Math.round(s.pace))],
  ['  perfect / dull', (s) => `${percent(s.perfect)} / ${percent(s.dull)}`],
  ['longest streak', (s) => String(s.streak)],
  ['cram bonus', (s) => n1(s.cram)],
  ['bursts', (s) => percent(s.bursts)],
  ['saved in the scream', (s) => percent(s.saves)],
  ['purchases', (s) => String(Math.round(s.purchases))],
  ['  trips for each', (s) => n1(s.tripsPerPart)],
  ['  usual gap', (s) => clock(s.gap)],
  ['  longest gap, worst', (s) => `${clock(s.dry)}, ${clock(s.dryMost)}`],
  ['  after haggling', (s) => percent(s.haggled)],
  ['  on offer in 3 min', (s) => n1(s.choice)],
  ['on the wall at the end', (s) => n1(s.wall)],
  ['trips for a record', (s) => n1(s.step)],
  ['  longest, worst', (s) => `${s.flat}, ${s.flatMost} at ${Math.floor(s.flatAt)}`],
  ['nothing new for', (s) => clock(s.stale)],
  ['  worst, when', (s) => `${clock(s.staleMost)} at ${Math.floor(s.staleAt)}`],
  ['income: fares', (s) => percent(s.income.plain)],
  ['  squeeze', (s) => percent(s.income.squeeze)],
  ['  applause', (s) => percent(s.income.applause)],
  ['  tips', (s) => percent(s.income.tips)],
  ['  for pffffts', (s) => percent(s.income.laughs)],
  ['  after bursts', (s) => percent(s.income.salvage)],
];

function table(rows: readonly (readonly string[])[]): string {
  const wide = rows[0]!.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? '').length)));
  return rows.map((r) => r.map((x, i) => (i === 0 ? x.padEnd(wide[i]!) : x.padStart(wide[i]!))).join('  ').trimEnd()).join('\n');
}

export function asText(list: readonly Summary[]): string {
  const head = (first: string): string[] => [first, ...list.map((s) => s.bot)];
  const ids = (of: (s: Summary) => { id: string }[]): string[] => {
    const longest = [...list].sort((a, b) => of(b).length - of(a).length)[0];
    return longest ? of(longest).map((x) => x.id) : [];
  };
  const find = <T extends { id: string }>(l: T[], id: string, show: (x: T) => string): string => {
    const x = l.find((y) => y.id === id);
    return x ? show(x) : '-';
  };
  const human = list.find((s) => s.bot === 'average') ?? list[0]!;
  const parts = [...human.order.map((x) => x.id), ...ids((s) => s.order).filter((id) => !human.order.some((x) => x.id === id))];
  // Nobody needs three hours of the miser.
  const minutes = ([...list].filter((s) => s.done === s.runs).sort((a, b) => b.climb.length - a.climb.length)[0] ?? human).climb.map((c) => c.minute);
  const warnings = list.flatMap((s) => s.warnings.map((w) => `! ${s.bot}: ${w}`));
  return [
    table([head(''), ...ROWS.map(([name, f]) => [name, ...list.map(f)])]),
    table([head('Minutes until'), ...ids((s) => s.milestones).map((id) => [id, ...list.map((s) => find(s.milestones, id, (x) => clock(x.minutes)))])]),
    ...(list.some((s) => s.districts.length > 0) ? [table([head('Minutes in'), ...ids((s) => s.districts).map((id) => [id, ...list.map((s) => find(s.districts, id, (x) => clock(x.minutes)))])])] : []),
    table([head('Most aboard after'), ...minutes.map((m) => [`${m} min`, ...list.map((s) => String(Math.round(s.climb.find((c) => c.minute === m)?.best ?? Number.NaN)).replace('NaN', '-'))])]),
    table([head('Part: first bought, how many'), ...parts.map((id) => [id, ...list.map((s) => find(s.order, id, (x) => `${clock(x.minutes)} x${n1(x.bought)}`))])]),
    warnings.length > 0 ? warnings.join('\n') : 'Everything is within the targets.',
  ].join('\n\n');
}
