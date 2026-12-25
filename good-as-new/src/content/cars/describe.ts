/**
 * What a test shows, in one or two sentences: what somebody hears, sees, feels and smells, and never
 * what it means. For bots and blind readers, who diagnose from these words alone, and wherever the
 * game needs them. The same thing is always called the same, so that one clue has one meaning.
 */
import type { Stop, Stopped } from '../../sim/car/observe/stops.ts';
import type {
  Air, Beat, Cranking, Dash, Heard, Lying, Mood, Observation, Smoke, Spot, Stain,
} from '../../sim/car/observe/types.ts';
import type { OnTheWay } from '../../sim/drive/lap.ts';
import type { NoiseKind } from '../../sim/car/signals.ts';
import type { PlaceKind, Sign } from '../../sim/car/types.ts';

/** The first word whose limit the value stays under, or else the last. */
function grade(value: number, last: string, ...steps: readonly (readonly [number, string])[]): string {
  return steps.find(([limit]) => value < limit)?.[1] ?? last;
}

function list(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** Sentences out of loose words. Whatever is empty is left out. */
function say(...sentences: readonly string[]): string {
  return sentences.filter((one) => one !== '').map((one) => `${one.charAt(0).toUpperCase()}${one.slice(1)}.`).join(' ');
}

const lower = (name: string): string => `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
/** Parts with a number go by it: 'plug lead 2', but 'the fan belt'. */
const the = (name: string): string => (/\d$/.test(name) ? lower(name) : `the ${lower(name)}`);

const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (n: number): string => NUMBERS[Math.round(n)] ?? `${Math.round(n)}`;
const minutes = (n: number): string => `${count(n)} minute${Math.round(n) === 1 ? '' : 's'}`;

// ---------------------------------------------------------------------------------------------
// Ears
// ---------------------------------------------------------------------------------------------

const BEATS: Record<Beat, string> = {
  'every mark': 'one for every mark',
  'every second mark': 'one for every two marks',
  'many a mark': 'several to each mark',
  drifts: 'drifting against the marks',
  steady: 'without a beat',
  rapid: 'rapid as a sewing machine',
  once: 'just once',
  'with the wheels': 'in time with the wheels',
};

const KINDS: Record<NoiseKind, string> = {
  tick: 'tick', knock: 'knock', squeal: 'squeal', growl: 'growl', hiss: 'hiss', hum: 'hum', whine: 'whine', clunk: 'clunk',
  rattle: 'rattle', scrape: 'scrape', pop: 'pop', miss: 'hole in the beat',
};

/** What the Scribbler's needle makes of them. */
const SHAPES: Record<NoiseKind, string> = {
  tick: 'white chips', knock: 'dark round blots', squeal: 'yellow zigzags', growl: 'brown crumbs', hiss: 'thin curls',
  hum: 'a long grey ribbon', whine: 'a thin wavy line', clunk: 'black starbursts', rattle: 'grey flakes',
  scrape: 'a torn grey strip', pop: 'red bursts', miss: 'empty outlines',
};

/** What a noise full of grit is like. Most are gritty. */
const GRIT: Partial<Record<NoiseKind, string>> = { tick: 'fuzzy', hiss: 'bubbling' };

function noise({ kind, loud, bright, rough }: Heard): string {
  // Each word is less than twice the one before, so that the rod can find the louder of two neighbours.
  const much = grade(loud, 'loud', [0.09, 'faint'], [0.16, 'light'], [0.28, 'clear'], [0.5, 'strong']);
  if (kind === 'miss') return `a ${KINDS[kind]}`;
  const colour = rough > 0.6 ? GRIT[kind] ?? 'gritty' : grade(bright, 'dry', [0.35, 'low'], [0.7, ''], [0.9, 'sharp']);
  return `a ${much}${colour === '' ? '' : `, ${colour}`} ${KINDS[kind]}`;
}

const heard = (one: Heard): string => `${noise(one)} from ${one.from}, ${BEATS[one.beat]}`;

function engine({ runs, rpm, uneven }: Mood): string {
  if (!runs) return "the engine isn't running";
  const pace = grade(rpm, 'roars', [620, 'only just keeps turning,'], [930, 'idles'], [1400, 'idles fast and'], [2600, 'runs fast and']);
  return `the engine ${pace} ${grade(uneven, 'with a beat missing', [0.15, 'evenly'], [0.45, 'not quite evenly'], [0.9, 'roughly'])}`;
}

const NOTHING_RUNS = "The engine can't be got to run, so this shows nothing.";

/** The loudest two or three. More than that nobody keeps apart. */
const noises = (all: readonly Heard[], most = 2): string => all.slice(0, most).map(heard).join('; ');

/** What a change does to the noises. The ones that changed most come first. */
function changes(before: readonly Heard[], after: readonly Heard[]): string {
  const both = new Map<string, { was: Heard | null; is: Heard | null }>();
  const key = ({ kind, beat }: Heard) => `${kind}, ${beat}`;
  for (const was of before) if (!both.has(key(was))) both.set(key(was), { was, is: null });
  for (const is of after) {
    const same = both.get(key(is));
    if (same === undefined) both.set(key(is), { was: null, is });
    else same.is ??= is;
  }
  const told = [...both.values()].map(({ was, is }) => {
    const [from, to] = [was?.loud ?? 0, is?.loud ?? 0];
    const how = was === null ? 'which is new'
      : is === null ? 'now gone'
        : grade(to / from, 'much louder now', [0.4, 'almost gone now'], [0.75, 'quieter now'], [1.3, 'unchanged'], [2, 'louder now']);
    return { how: `${heard((from > to ? was : is)!)}, ${how}`, much: Math.abs(to - from) + 0.1 * Math.max(from, to) };
  });
  if (told.length === 0) return 'nothing stands out, neither before nor after';
  return told.sort((a, b) => b.much - a.much).slice(0, 2).map(({ how }) => how).join('; ');
}

/** Noises that somebody drives in time with don't need telling so. */
const ONCE_MORE = [[2, ''], [4, ', two or three times']] as const;

/** How one noise behaves on the way: where it is worst, and what it needs to be there at all. */
function onTheWay(all: Record<string, OnTheWay[]>, where: Record<string, string>): string[] {
  const by = new Map<string, { worst: OnTheWay; at: { place: string; loud: number }[] }>();
  for (const [place, noises] of Object.entries(all)) {
    for (const one of noises) {
      const key = `${one.kind}, ${one.beat}`;
      const told = by.get(key) ?? { worst: one, at: [] };
      if (one.loud > told.worst.loud) told.worst = one;
      // Something that goes on is told of where it goes on for longest.
      if (!told.at.some((there) => there.place === place)) told.at.push({ place, loud: one.loud * (one.times > 0 ? 1 : one.share) });
      by.set(key, told);
    }
  }
  const alone = Object.keys(all).length === 1;
  return [...by.values()].sort((a, b) => b.worst.loud - a.worst.loud).slice(0, 2).map(({ worst, at }) => {
    const { between: { rpm, kmh }, times, beat, from } = worst;
    const places = at.sort((a, b) => b.loud - a.loud).filter(({ loud }) => loud > 0.5 * at[0]!.loud).slice(0, 3).map(({ place }) => where[place]!);
    const middle = ([low, high]: readonly [number, number], to: number) => Math.round((low + high) / 2 / to) * to;
    const often = beat === 'once' ? grade(times, ', again and again', ...ONCE_MORE) : '';
    const only = rpm !== null ? `, only round about ${middle(rpm, 100)} revs`
      : kmh !== null ? `, only round about ${middle(kmh, 5)} kilometres an hour`
        : alone ? '' : at.length > 5 ? ', all the way round' : `, ${list(places)}`;
    return `${noise(worst)} from ${from}${only}${often}`;
  });
}

// ---------------------------------------------------------------------------------------------
// Eyes, nose and hands
// ---------------------------------------------------------------------------------------------

/** Just showing, and plain to see. */
const SIGNS: Record<Sign, readonly [string, string]> = {
  glazed: ['starting to shine', 'polished shiny as glass'],
  frayed: ['a few loose threads at the edge', 'frayed, with threads hanging off'],
  perished: ['gone hard, with fine cracks', 'brittle with age, cracked all over'],
  split: ['a small split in it', 'split wide open'],
  cracked: ['a hairline crack', 'cracked right through'],
  furred: ['a little green-white fur', 'thick green-white fur'],
  sooty: ['a thin coat of soot', 'black with soot'],
  corroded: ['spots of corrosion', 'eaten away by corrosion'],
  worn: ['a little worn', 'worn down'],
  burnt: ['burnt at the edge', 'burnt through'],
  holed: ['a pinhole in it', 'a hole in it'],
  clogged: ['dust and flies in it', 'clogged solid'],
  gone: ['a piece missing from its rubber ring', 'nothing left of its rubber ring'],
  torn: ['a tear in it', 'torn in two'],
  bent: ['a little bent', 'badly bent'],
  bulged: ['bulging a little', 'bulging like a cushion'],
  greasy: ['a smear of old grease', 'a thick ring of old grease'],
  rusty: ['a bloom of rust', 'rust all over'],
};

const STAINS: Record<Stain['of'], string> = {
  water: 'water', crust: 'white crust', oil: 'oil', soot: 'black dust', dust: 'dust',
};

const SMELLS: Record<keyof Air, string> = {
  rubber: 'hot rubber', petrol: 'petrol', sweet: 'something sweet', oil: 'burnt oil', exhaust: 'exhaust gas', paint: 'hot paint',
};

const PLACES: Record<PlaceKind, string> = {
  tube: 'round it', hole: 'over the hole', link: 'holding it together', joint: 'in the joint', gap: 'in the gap', contact: 'on the contact',
};

const FROM: Record<Spot, string> = {
  front: 'in front of it', left: 'on its left', right: 'on its right', cabin: 'at the wheel', under: 'underneath', rear: 'behind it',
};

/** What the idle does when a hand is laid on something. */
function answers(was: Mood, is: Mood, sinks: number): string {
  const [turns, evener] = [grade(sinks, 'drops', [-40, 'rises'], [40, '']), was.uneven > is.uneven + 0.12];
  if (turns === '') return evener ? 'the engine runs more evenly at once' : "the idle doesn't mind";
  return `the idle ${turns} at once${evener ? ', and the engine runs more evenly' : ''}`;
}

/** 'a spanner, with a C scratched into it' */
const thing = ({ name, whose }: Lying): string =>
  `${name}${whose === null ? '' : whose === 'you' ? ', with your own mark on it' : `, marked with the letter ${whose.charAt(0).toUpperCase()}`}`;

/** The most striking ones, place by place. */
function stained(all: readonly Stain[], most = 3): string[] {
  const places = new Map<string, string[]>();
  for (const { of, where, much } of all.slice(0, most)) {
    places.set(where, [...(places.get(where) ?? []), `${grade(much, 'plenty of ', [0.3, 'a little '], [0.75, ''])}${STAINS[of]}`]);
  }
  return [...places].map(([where, what]) => `${list(what)} ${where}`);
}

function smells(all: Air): string {
  const there = (Object.keys(SMELLS) as (keyof Air)[]).filter((one) => all[one] > 0.1).sort((a, b) => all[b] - all[a]);
  return there.length === 0 ? '' : `it smells ${list(there.map((one) => `${grade(all[one], 'strongly of', [0.25, 'faintly of'], [0.6, 'of'])} ${SMELLS[one]}`))}`;
}

function smoke({ white, blue, black }: Smoke): string[] {
  const out = [[white, 'white vapour'], [blue, 'blue smoke'], [black, 'black smoke']] as const;
  return out.filter(([much]) => much > 0.2).map(([much, what]) => `${much > 0.65 ? 'thick ' : ''}${what} from the exhaust`);
}

function dials({ temp, charge, lamps, heater }: Dash, mood: Mood): string[] {
  const lamp = (much: number, name: string) => (much < 0.12 ? [] : [`the ${name} lamp ${much < 0.7 ? 'glowing' : 'on'}`]);
  return [
    `the needle for the water ${grade(temp, 'in the red', [0.05, 'at the bottom'], [0.35, 'low'], [0.65, 'in the middle'], [0.85, 'high'])}`,
    `the one for the battery ${grade(charge, 'high', [0.45, 'low'], [0.85, 'in the middle'])}`,
    ...lamp(lamps.charge, 'charge'), ...lamp(lamps.oil, 'oil'),
    ...(mood.runs && temp > 0.4 && heater < 35 ? ['the heater blowing cold'] : []),
  ];
}

const warmth = (degrees: number): string => grade(
  degrees, 'so hot that water dances on it', [16, 'cold'], [30, 'neither cold nor warm'], [44, 'hand-warm'],
  [58, 'hot, but a hand can stay on it'], [78, 'too hot to hold'], [115, 'too hot to touch'],
);

/** For hands. */
const behind = (front: readonly string[]): string => `no hand gets at it past ${list(front.map(the))}`;

const wetness = (what: string, much: number, ...words: readonly [string, string]): string[] =>
  (much < 0.12 ? [] : [`${much < 0.5 ? words[0] : words[1]} ${what}`]);

/** What the key brings, seen from the driver's seat. */
function key({ starts, seconds, rpm, clicks, dims }: Cranking): string {
  const lights = grade(dims, 'the lights all but go out', [0.25, 'the lights stay bright'], [0.7, 'the lights go dim']);
  if (clicks > 0) return `the starter only clicks, rapid as a sewing machine, and ${lights}`;
  if (rpm < 15) return `there is one click at most, nothing turns, and ${lights}`;
  const turns = `the starter turns ${grade(rpm, 'briskly', [90, 'slowly, groaning'], [150, 'a little lazily'])}`;
  const then = starts
    ? `the engine catches ${grade(seconds, 'only after a long time', [0.8, 'at once'], [2.2, 'after a second or two'], [3.5, 'after some seconds'])}`
    : 'the engine never catches';
  return `${turns}, ${lights}, and ${then}`;
}

const same = (a: Cranking, b: Cranking): boolean => a.starts === b.starts && a.clicks > 0 === b.clicks > 0 && Math.abs(a.rpm - b.rpm) < 40;

/** Which cylinders, by their numbers. */
const cylinders = (which: readonly number[]): string => `lead${which.length === 1 ? '' : 's'} ${list(which.map(String))}`;

const OVER: Record<Seen<'jump'>['over'], string> = {
  clamps: 'a jump lead past the battery clamps', strap: 'a jump lead from the engine to the battery',
  battery: 'a jump lead from another battery',
};

const REASONS: Record<Stop, string> = {
  charge: 'the charge lamp has come on', needle: 'the needle stands in the red', steam: 'it steams', oil: 'the oil lamp has come on',
  iron: 'the iron ticks and smells of hot paint', knock: 'something knocks deep down', labours: 'the engine labours', thump: 'something has given way inside', died: 'it has gone quiet',
};

/** Why whoever stood beside it thought that this was enough. */
const enough = (stopped: Stopped | null): string => (stopped === null ? ''
  : `${stopped.after < 0.5 ? 'you stop right away' : `after ${minutes(stopped.after)} you stop`}: ${REASONS[stopped.by]}`);

// ---------------------------------------------------------------------------------------------
// Test by test
// ---------------------------------------------------------------------------------------------

type Seen<T extends Observation['test']> = Extract<Observation, { test: T }>;

/** Tests that say nothing about an engine that stands still. */
const awake = <T extends { mood: Mood }>(tell: (seen: T) => string) => (seen: T): string => (seen.mood.runs ? tell(seen) : NOTHING_RUNS);

const WORDS: { [T in Observation['test']]: (seen: Seen<T>) => string } = {
  stand({ from, mood, heard: all, smells: air, stains, smoke: out, steam, dash, trails = [] }) {
    const sights = [
      ...trails.map(({ name }) => name),
      ...steam.map(({ name, much }) => `${much > 0.6 ? 'a jet of ' : ''}steam from ${the(name)}`), ...smoke(out),
      ...stained(stains), ...(dash === null ? [] : dials(dash, mood)),
    ];
    const [sight, smell] = [sights.length === 0 ? '' : `you see ${list(sights)}`, smells(air)];
    return say(
      `${FROM[from]}: ${[engine(mood), noises(all)].filter((one) => one !== '').join('; ')}`,
      sight === '' && smell === '' ? 'there is nothing to see or smell' : [sight, smell].filter((one) => one !== '').join('; '),
    );
  },
  listen: ({ from, mood, heard: all }) =>
    say(`${FROM[from]}: ${engine(mood)}`, all.length === 0 ? 'nothing else stands out' : noises(all, 3)),
  rod: ({ where, mood, heard: all }) => say(
    `the rod on the ${where}: ${all.length === 0 ? 'nothing but a hum' : all.slice(0, 3).map((one) => `${noise(one)}, ${BEATS[one.beat]}`).join('; ')}`,
    engine(mood),
  ),
  strip: ({ where, mood, heard: all, dead }) => say(
    `the needle on the ${where} draws ${all.length === 0
      ? 'a quiet line'
      : all.slice(0, 3).map(({ kind, loud, beat }) => `${grade(loud, 'big ', [0.1, 'tiny '], [0.4, ''])}${SHAPES[kind]}, ${BEATS[beat]}`).join('; ')}`,
    !mood.runs ? engine(mood)
      : dead === 0 ? 'every beat of the engine leaves its puff' : `${count(dead)} beat${dead === 1 ? '' : 's'} in four ${dead === 1 ? 'is' : 'are'} only an empty outline`,
  ),
  tea: awake(({ ripples, pattern }) => say(
    pattern === 'one corner' ? 'the tea trembles in one corner of the glass, and lies still in the others' :
    pattern === 'in threes' ? 'the tea ripples in threes, with a gap after every third ring'
      : pattern === 'wild' ? 'the tea slops about without any order'
        : `the tea trembles in even rings, ${grade(ripples, 'deep ones', [0.35, 'very fine ones'], [0.7, 'clear ones'])}`,
  )),
  heat: ({ name, degrees, puffs, hiddenBy }) =>
    say(`${name}: ${hiddenBy.length === 0 ? '' : `${behind(hiddenBy)}, and that is `}${warmth(degrees)}${puffs < 0.06 ? '' : `, and ${puffs < 0.3 ? 'small hot puffs brush' : 'hot puffs hit'} the palm`}`),
  buzz: ({ name, buzz, gritty, hiddenBy }) => say(`${name}: ${hiddenBy.length === 0 ? '' : `${behind(hiddenBy)}, and that `}${gritty > 0.1
    ? `buzzes under the hand, ${gritty > 0.45 ? 'as if it were full of gravel' : 'with some grit in it'}`
    : grade(buzz, 'shakes hard', [0.03, 'lies still'], [0.25, 'trembles a little with the engine'], [0.6, 'shakes with the engine'])}`),
  wet({ name, water, oil, crust }) {
    const all = [
      ...wetness('', water, 'damp', 'dripping wet'), ...wetness('', oil, 'a little oily', 'thick with oil'),
      ...wetness('white crust', crust, 'a little', 'plenty of'),
    ].map((one) => one.trim());
    return say(`${name}: ${all.length === 0 ? 'dry' : list(all)}`);
  },
  play: ({ name, mm, hiddenBy }) =>
    say(`${name}: ${hiddenBy.length > 0 ? behind(hiddenBy) : grade(mm, `rocks by ${count(mm)} millimetres`, [0.25, 'sits firmly'], [1.3, 'gives by a hair'])}`),
  smell: ({ smells: air }) => say(smells(air) || 'it smells of nothing in particular'),
  look({ name, fitted, hiddenBy, signs, stains, missing, patch, things }) {
    if (hiddenBy.length > 0) return say(`${name}: out of sight behind ${list(hiddenBy.map(the))}`);
    const all = [
      ...(fitted ? [] : ['lying on the cloth']),
      ...signs.map(({ sign, much }) => SIGNS[sign][much < 0.5 ? 0 : 1]),
      ...(missing === 0 ? [] : [`${count(missing)} of its bolts missing`]),
      ...(patch === null ? [] : [`${patch.name} ${PLACES[patch.place]}, ${{ good: 'holding well', tired: 'near its end', gone: 'no longer holding' }[patch.state]}`]),
    ];
    return say(`${name}: ${all.length === 0 ? 'nothing wrong to see' : all.join('; ')}`, [
      stains.length === 0 ? '' : `there is ${list(stained(stains))}`,
      things.length === 0 ? '' : `somebody has left something there: ${list(things.map(thing))}`,
    ].filter((one) => one !== '').join('; '));
  },
  wipe: awake(({ shows, stopped }) => {
    if (shows.length === 0) return say('wiped dry and run hot, everything stays dry', enough(stopped));
    const told = shows.map(({ of, where, minutes: after }) => `after ${minutes(after)}: ${STAINS[of]} ${where}`);
    return say(`wiped dry and run hot, the first thing shows ${told[0]}`, [told.length === 1 ? '' : `the next ${told[1]}`, enough(stopped)].filter((one) => one !== '').join('; '));
  }),
  splash: awake(({ before, after }) => say(`with water on the belt: ${changes(before, after)}`)),
  mist: awake(({ mood, after, heard: all, sparks }) => say(
    sparks.length === 0 ? 'mist on the leads, in the dark: not a spark to be seen'
      : `mist on the leads, in the dark: blue sparks jump from ${list(sparks.map(({ name }) => the(name)))}`,
    after.uneven > mood.uneven + 0.2 || !after.runs ? `then ${engine(after)}` : all.length === 0 ? "the engine doesn't mind" : noises(all, 1),
  )),
  pull: awake(({ drops }) => {
    const matter = (yes: boolean) => drops.flatMap((drop, i) => (drop > 40 === yes ? [i + 1] : []));
    const [some, none] = [matter(true), matter(false)];
    return say(none.length === 0 ? 'whichever lead comes off, the engine sinks by about as much'
      : some.length === 0 ? 'whichever lead comes off, it makes no difference'
        : `with ${cylinders(some)} off, one at a time, the engine sinks, but pulling ${cylinders(none)} makes no difference`);
  }),
  swap: awake(({ what, before, after }) => say(
    before === 0 && after === 0 ? `two ${what}s change places, and all four cylinders work, before and after`
      : before === 0 ? `two ${what}s change places, and now cylinder ${after} is dead`
        : after === 0 ? `cylinder ${before} was dead, and once two ${what}s have changed places all four work`
          : after === before ? `cylinder ${before} is dead, and stays dead with its neighbour's ${what}`
            : `cylinder ${before} was dead, and with the ${what} it moves to cylinder ${after}`,
  )),
  press: ({ mm, hangs }) => say(hangs !== null ? `the belt hangs loose: ${hangs === 'free' ? 'nothing holds the alternator' : 'it is too long for where the alternator stands'}` : mm >= 44 ? 'there is no belt' : `the belt gives by ${count(mm)} millimetres under the thumb, ${
    grade(mm, 'more than two fingers', [5, 'hard as a board'], [9, 'less than a finger'], [14, "about a finger's breadth"], [22, 'nearly two fingers'])}`),
  beltoff: awake(({ before, after }) => say(`with the belt off: ${changes(before, after)}`)),
  spin: ({ name, rough, coasts, hiddenBy }) => say(hiddenBy.length > 0 ? `${name}: ${behind(hiddenBy)}` : `${name}: ${grade(rough, 'grinds as if it were full of gravel', [0.12, 'turns like silk'], [0.4, 'turns with a little grit in it'])}, and ${
    grade(coasts, `goes on by itself for ${count(coasts)} turns`, [0.75, 'stops at once'], [1.5, 'stops after one turn'])}`),
  squeeze: ({ name, hard, perished, degrees }) => say(
    `${name}: ${warmth(degrees)}, ${grade(hard, 'hard as a tyre', [0.2, 'soft, with nothing pressing from inside'], [0.7, 'half hard'])}`,
    `the rubber is ${grade(perished, 'sticky and swollen', [0.35, 'firm and springy'], [0.6, 'a little soft'])}`,
  ),
  twist: ({ name, moves, before, after }) => say(
    `${name}: ${moves ? 'it turns on its post by hand' : 'it sits tight'}`,
    same(before, after) ? `the key brings the same as before: ${key(after)}` : `before, ${key(before)}; now ${key(after)}`,
  ),
  jump: ({ over, before, after }) => say(
    OVER[over],
    same(before, after) ? `it changes nothing: ${key(after)}` : `before, ${key(before)}; now ${key(after)}`,
  ),
  rev: awake(({ idle, blip, high, pops }) => {
    const only = blip.filter(({ kind, beat }) => !idle.some((one) => one.kind === kind && one.beat === beat));
    return say(
      `held at high revs: ${changes(idle, high)}`,
      [only.length === 0 ? '' : `a blip brings ${noise(only[0]!)} from ${only[0]!.from}`, pops > 0.15 ? 'it pops in the exhaust when the foot comes off' : '']
        .filter((one) => one !== '').join('; '),
    );
  }),
  overnight: ({ key: turned, heard: all, smoke: out }) => say(
    `after a cold night, ${key(turned)}`, [noises(all, 1), list(smoke(out))].filter((one) => one !== '').join('; '),
  ),
  dip: ({ oil, petrol, water, ring }) => say(
    `the oil stands ${grade(oil, 'above the upper mark', [0.05, 'nowhere on the dipstick'], [0.45, 'below the lower mark'], [1.08, 'between the marks'])}${
      petrol > 0.03 ? ' and smells of petrol' : ''}, the water ${grade(water, 'up to the neck', [0.5, 'out of sight'], [0.9, 'low in the radiator'])}`,
    `the rubber ring in the cap is ${grade(ring, 'sound', [0.3, 'gone'], [0.75, 'hard and chipped'])}`,
  ),
  clutch: awake(({ after, heard: all }) => say(`made to work against the handbrake, ${engine(after)}`, noises(all))),
  key: ({ key: turned }) => say(key(turned)),
  lights: awake(({ idle, high, lamp, heard: all }) => say(
    `the headlamps are ${grade(idle, 'bright', [0.55, 'dim'], [0.85, 'a little dull'])} at idle and ${high > idle + 0.12 ? 'brighten with the revs' : 'stay so with the revs'}${
      lamp > 0.12 ? ', and the charge lamp glows' : ''}`,
    noises(all),
  )),
  feeler: ({ mood, gaps, widest, quieter }) => {
    const sorted = [...gaps].sort((a, b) => a - b);
    const [middle, most] = [sorted[Math.floor(gaps.length / 2)]!, sorted.at(-1)!];
    return say(
      most - middle < 0.12 ? `all the valve gaps are close to ${middle.toFixed(2)} mm`
        : `the gap at valve ${widest} is ${most.toFixed(2)} mm, the others are close to ${middle.toFixed(2)} mm`,
      !mood.runs ? "the engine can't be got to run, so there is nothing to hear" : quieter > 0.08 ? `with a blade in the gap at valve ${widest} the ticking goes away` : 'a blade in the gap changes nothing to the ear',
    );
  },
  wait({ mood, minutes: after, shows, heard: all, stopped }) {
    const sights = shows.map(({ of, where }) => `${STAINS[of]} ${where}`);
    return say(`after ${minutes(after)} beside it: ${engine(mood)}`, [sights.length === 0 ? '' : `there is ${list(sights)}`, noises(all, 1), enough(stopped)].filter((one) => one !== '').join('; '));
  },
  warm: awake(({ minutes: after, degrees, cold, hot, stopped }) =>
    say(`${after === 0 ? 'it is warm already' : `after ${minutes(after)} it is ${degrees > 75 ? 'hot' : 'no more than warm'}`}: ${changes(cold, hot)}`, enough(stopped))),
  drive: awake(({ home, pulls, where, places, stopped }) => {
    const [first, ...more] = Object.keys(places);
    const told = onTheWay(places, where);
    return say(
      `${more.length > 0 || first === undefined ? 'once round, at the wheel' : `${where[first]}, at the wheel`}: ${told.length === 0 ? 'nothing stands out' : told.join('; ')}`,
      stopped !== null ? enough(stopped) : !home ? "it doesn't get to the end by itself"
        : pulls === 0 ? '' : `with the foot down it ${grade(pulls, 'goes like a young one', [0.95, 'hardly gets away'], [1.4, 'feels tired and flat'], [3, 'pulls as it should'])}`,
    );
  }),
  shake: ({ name, gives, knocks }) => say(`${name}, shaken by hand: ${grade(gives, `swings by ${count(gives / 10)} centimetres`, [0.6, 'sits firmly'], [15, 'gives a little'])}${
    knocks > 0.3 ? ' and knocks against the floor' : knocks > 0.05 ? ' and rattles' : ''}`),
  finger: awake(({ name, rpm, before, after }) =>
    say(`at ${Math.round(rpm / 100) * 100} revs, with a finger on ${the(name)}: ${changes(before, after)}`)),
  boot: ({ things }) => say(things.length === 0 ? 'the boot is open: nothing lies about in it' : `the boot is open; something lies loose in it: ${list(things.map(thing))}`),
  soap: awake(({ name, mood, then, sinks, bubbles }) => say(`soapy water on ${the(name)}: ${
    bubbles > 0.05 ? 'it froths at every second mark, and ' : ''}${answers(mood, then, sinks)}`)),
  pinch: awake(({ name, mood, then, sinks, before, after }) => {
    const hisses = (all: readonly Heard[]) => all.find(({ kind }) => kind === 'hiss')?.loud ?? 0;
    return say(`${name}, pinched shut: ${answers(mood, then, sinks)}${
      hisses(before) > 0.05 && hisses(after) < 0.5 * hisses(before) ? ', and the hiss stops' : ''}`);
  }),
  dist: awake(({ early, late }) => {
    const does = (by: number) => grade(by, 'picks up', [-15, 'sags'], [25, 'stays about the same']);
    return say(`the distributor turned a little earlier: the engine ${does(early)}`, `a little later: it ${does(late)}`);
  }),
  dash: ({ mood, ...dash }) => say(engine(mood), `you see ${list(dials(dash, mood))}`),
};

export function describe(seen: Observation): string {
  return (WORDS[seen.test] as (seen: Observation) => string)(seen);
}
