/**
 * Twenty days (docs/design/days.md) as data: who comes when, in which car, with what. It is a seed and
 * not a script: whatever the player did takes a place in it, and what had been planned moves or never
 * happened. `scenes` are names for whoever builds them. Nights are counted from the first morning.
 * What exactly is broken is in `day-causes.ts`.
 */
import type { CauseId } from '../sim/car/types.ts';
import type { Look, PartOfDay, Plan, PlannedVisit, Sky } from '../sim/day/types.ts';
import { instead, passing, WRONG } from './day-causes.ts';

type More = Partial<Pick<PlannedVisit, 'how' | 'only' | 'just' | 'sure' | 'clock' | 'corner'>>;

const visit = (who: string | null, car: string | null, at: PartOfDay, causes: readonly CauseId[], since: number, more: More = {}): Omit<PlannedVisit, 'id'> =>
  ({ who, car, at, causes, since, ...more });

const fikret = (at: PartOfDay, causes: readonly CauseId[], since: number, more?: More) => visit('fikret', 'taxi', at, causes, since, more);
const hayri = (at: PartOfDay, causes: readonly CauseId[], since: number, more?: More) => visit('hayri', 'cream', at, causes, since, more);
const bayram = (at: PartOfDay, causes: readonly CauseId[], since: number, more?: More) => visit('bayram', 'pickup', at, causes, since, more);
const perihan = (at: PartOfDay, causes: readonly CauseId[], since: number) => visit('perihan', 'deluxe', at, causes, since);
const rustu = (at: PartOfDay, causes: readonly CauseId[], since: number) => visit('rustu', 'seven', at, causes, since);
const gulizar = (at: PartOfDay, causes: readonly CauseId[], since: number) => visit('gulizar', 'red', at, causes, since);
const anahit = (at: PartOfDay, causes: readonly CauseId[], since: number) => visit('anahit', 'blue', at, causes, since);
const onur = (at: PartOfDay, causes: readonly CauseId[], since: number, more?: More) => visit('onur', 'patchwork', at, causes, since, more);
const zeki = (at: PartOfDay, causes: readonly CauseId[], since: number) => visit('zeki', 'airliner', at, causes, since);
/** At five she gets married. Until ten past eleven there was nothing wrong with the car that anybody knew of. */
const bride = visit('bride', 'ribbon', 'afternoon', [], 0, { corner: WRONG.tinsOverHose, clock: 14 * 60 + 30, sure: true });

interface Written {
  visits: readonly Omit<PlannedVisit, 'id'>[];
  scenes?: readonly string[];
  inspector?: string;
  room?: number;
}

/** Gives every visit a name that says when it was meant to be. */
const days = (rent: number, weeks: readonly { monday: number; days: readonly Written[] }[]): Plan['days'] => {
  let number = 0;
  return weeks.flatMap(({ monday, days: week }) => week.map(({ visits, scenes = [], inspector, room }, i) => {
    number++;
    // Monday to Thursday, and Saturday.
    const saturday = i === 4;
    return {
      on: monday + (saturday ? 5 : i),
      room: room ?? (saturday ? 2 : 3),
      visits: visits.map((one, n) => ({ id: `day ${number}, ${n + 1}`, ...one })),
      scenes,
      ...(inspector === undefined ? {} : { inspector }),
      // On the last evening it isn't the rent that is on the table.
      ...(saturday && number < 20 ? { rent } : {}),
    };
  }));
};

/** So many days alike: warmest, coldest, how much of it falls down, and what it looks like. */
const spell = (nights: number, day: number, night: number, rain: number, look: Look): Sky[] =>
  Array.from({ length: nights }, () => ({ day, night, rain, look }));

const sky: readonly Sky[] = [
  // Week 1: heat. The first drops fall on the tin roof on Saturday evening.
  ...spell(4, 30, 18, 0, 'sun'), ...spell(1, 28, 17, 0, 'sun'), ...spell(1, 25, 16, 0.1, 'grey'), ...spell(1, 22, 14, 0.15, 'grey'),
  // October is golden and dry until it isn't.
  ...spell(9, 23, 12, 0, 'sun'), ...spell(1, 19, 11, 0.15, 'grey'), ...spell(7, 21, 10, 0, 'sun'), ...spell(2, 17, 9, 0, 'grey'),
  ...spell(1, 15, 9, 0.3, 'rain'), ...spell(1, 13, 8, 0.6, 'rain'),
  // Week 2: a cloudburst on Monday, bunting and a low sun on Saturday.
  ...spell(1, 13, 9, 1, 'rain'), ...spell(1, 14, 8, 0.4, 'rain'), ...spell(1, 13, 7, 0.7, 'rain'), ...spell(1, 14, 8, 0.3, 'rain'),
  ...spell(1, 15, 7, 0.1, 'grey'), ...spell(1, 17, 7, 0, 'sun'), ...spell(1, 15, 6, 0, 'sun'),
  // November: every few days it rains, and in between nobody can see the end of the street.
  ...spell(4, 14, 6, 0, 'grey'), ...spell(2, 11, 6, 0.6, 'rain'), ...spell(4, 11, 4, 0, 'fog'), ...spell(1, 10, 5, 0.5, 'rain'),
  ...spell(5, 9, 2, 0, 'fog'), ...spell(2, 8, 2, 0.5, 'rain'), ...spell(3, 5, -3, 0, 'sun'),
  // Week 3: cold.
  ...spell(2, 3, -5, 0, 'fog'), ...spell(1, 4, -3, 0, 'grey'), ...spell(1, 3, -4, 0, 'fog'), ...spell(1, 2, -4, 0, 'grey'),
  ...spell(1, 2, -3, 0.2, 'snow'), ...spell(1, 2, -4, 0, 'grey'),
  // December.
  ...spell(5, 6, 1, 0, 'fog'), ...spell(2, 7, 2, 0.6, 'rain'), ...spell(5, 5, -1, 0, 'grey'), ...spell(2, 4, 0, 0.4, 'rain'),
  ...spell(5, 2, -5, 0, 'sun'), ...spell(3, 0, -5, 0.3, 'snow'), ...spell(4, 0, -7, 0, 'sun'), ...spell(1, 0, -5, 0.4, 'snow'), ...spell(1, 0, -6, 0, 'grey'),
  // Week 4: snow, and a clear night for the end.
  ...spell(1, 0, -6, 0.3, 'snow'), ...spell(1, -1, -7, 0, 'grey'), ...spell(1, 0, -6, 0.3, 'snow'), ...spell(1, 0, -8, 0, 'fog'),
  ...spell(1, -1, -8, 0.2, 'snow'), ...spell(1, 0, -9, 0, 'sun'),
];

const common = {
  begins: { day: 26, month: 9 },
  price: 2500,
  instead,
  passing,
  rival: 'cengiz',
  errand: { cause: 'oil is due', slot: 'oil_filter', price: 30 },
} as const satisfies Partial<Plan>;

const RENT = 130;

/** From the first squeal to New Year's Eve. */
export const whole: Plan = {
  ...common,
  tin: 120,
  sky,
  // On any day of the first three weeks, once the heat is over: at thirty degrees her car would steam on the way to you already.
  once: [{ visit: { id: 'the bride', ...bride }, days: [5, 15] }],
  days: days(RENT, [
    {
      monday: 1,
      days: [
        { scenes: ['first light', 'nurten shut'], visits: [hayri('morning', WRONG.slackBelt, 3, { sure: true }), bayram('noon', WRONG.weakCap, 1, { just: WRONG.splitHose, sure: true })] },
        { scenes: ['zeyno', 'the rod'], visits: [fikret('morning', WRONG.crackedLead, 2), visit(null, null, 'noon', WRONG.bootOnRoller, 4)] },
        { visits: [perihan('morning', WRONG.manifold, 2), hayri('afternoon', WRONG.sootyPlug, 1)] },
        { scenes: ['a puller from across'], visits: [bayram('morning', [], 0, { only: 'ill' }), rustu('noon', WRONG.falseAir, 6)] },
        { scenes: ['band'], visits: [fikret('morning', WRONG.points, 1, { how: 'pushed' })] },
      ],
    },
    {
      monday: 29,
      days: [
        { scenes: ['cloudburst'], visits: [fikret('morning', WRONG.dampCap, 1, { only: 'calm' }), gulizar('noon', WRONG.driveShaft, 6)] },
        { visits: [anahit('morning', WRONG.fan, 8), onur('afternoon', WRONG.brakes, 2)] },
        { visits: [perihan('morning', WRONG.silencer, 5), gulizar('evening', WRONG.damper, 3)] },
        { scenes: ['the tarp'], visits: [bayram('noon', WRONG.joint, 5), rustu('morning', WRONG.looseNuts, 2)] },
        { scenes: ['inspection', 'bunting'], inspector: 'rustu', visits: [] },
      ],
    },
    {
      monday: 57,
      days: [
        { visits: [hayri('morning', WRONG.dirtyClamp, 1, { how: 'foot' }), visit('adem', 'minibus', 'noon', WRONG.starter, 4)] },
        { visits: [visit('salih', 'van', 'morning', WRONG.earth, 6), anahit('afternoon', WRONG.choke, 3)] },
        { scenes: ['till new year'], visits: [fikret('morning', WRONG.clutch, 4), visit('nevzat', 'minibus', 'noon', WRONG.brakesAndPads, 1)] },
        { scenes: ['a page and a half', 'the ledgers'], visits: [hayri('morning', [], 0), gulizar('evening', WRONG.alternator, 3)] },
        { scenes: ['zeyno alone', 'the meeting', 'a birth'], visits: [onur('morning', WRONG.points, 2), visit('adem', 'minibus', 'evening', [], 0, { only: 'ill' })] },
      ],
    },
    {
      monday: 92,
      days: [
        { visits: [zeki('morning', WRONG.allAtOnce, 5), bayram('noon', WRONG.headGasket, 2)] },
        { scenes: ['a piece of engine in a bag', 'the nut'], visits: [onur('morning', WRONG.pieceInABag, 1, { how: 'foot' }), perihan('afternoon', WRONG.thermostat, 6)] },
        { scenes: ['the high notes', 'dusk'], visits: [anahit('morning', WRONG.valve, 8), visit('cengiz', 'black', 'evening', WRONG.looseTin, 4)] },
        { scenes: ['the turna'], room: 2, visits: [visit('sabri', 'turna', 'morning', WRONG.oneRing, 0, { how: 'here' })] },
        { scenes: ['the convoy', 'the sash', 'the last drive'], visits: [zeki('morning', WRONG.looseTin, 1)] },
      ],
    },
  ]),
};

/** The slice (docs/tasks/1.30.md): one long hot Monday, a week of weather, and the Monday after that in the rain. */
export const slice: Plan = {
  ...common,
  tin: 60,
  sky: [
    ...spell(1, 30, 18, 0, 'sun'), ...spell(3, 27, 16, 0, 'sun'), ...spell(1, 24, 15, 0, 'grey'), ...spell(1, 20, 13, 0.3, 'rain'),
    ...spell(1, 17, 11, 0.6, 'rain'), ...spell(1, 14, 10, 1, 'rain'),
  ],
  days: [
    {
      on: 1, room: 2, scenes: ['first light', 'the rod'],
      visits: [{ id: 'day 1, 1', ...hayri('morning', WRONG.slackBelt, 3, { sure: true }) }, { id: 'day 1, 2', ...fikret('noon', WRONG.crackedLead, 2, { sure: true }) }],
    },
    // One of them has something to say about last week, and whoever comes last is the bride (docs/tasks/1.29f.md).
    { on: 8, room: 2, scenes: ['cloudburst'], visits: [{ id: 'day 2, 1', ...bride }] },
  ],
};
