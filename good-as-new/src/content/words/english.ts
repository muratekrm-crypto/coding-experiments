/** The grammar the lines need, and the only file besides the lines themselves that a translation replaces. */
import type { KindId, MaterialId, RegionId } from '../../sim/car/types.ts';
import type { Smell, SignKind, When } from '../../sim/people/notice.ts';
import { kinds } from '../cars/kinds.ts';

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function below100(n: number): string {
  if (n < 20) return SMALL[n]!;
  const ones = n % 10;
  return `${TENS[Math.floor(n / 10)]}${ones === 0 ? '' : `-${SMALL[ones]}`}`;
}

/** 140: "a hundred and forty". */
export function number(n: number): string {
  if (n >= 1000) {
    const rest = n % 1000;
    return `${n < 2000 ? 'a' : number(Math.floor(n / 1000))} thousand${rest === 0 ? '' : rest < 100 ? ` and ${number(rest)}` : ` ${number(rest)}`}`;
  }
  if (n < 100) return below100(n);
  const rest = n % 100;
  return `${n < 200 ? 'a' : SMALL[Math.floor(n / 100)]} hundred${rest === 0 ? '' : ` and ${below100(rest)}`}`;
}

/** 140: "one-forty", the way somebody says it who has a queue behind them. */
export function brisk(n: number): string {
  const rest = n % 100;
  if (n < 100 || n >= 1000 || rest === 0) return number(n);
  return rest < 10 ? number(n) : `${SMALL[Math.floor(n / 100)]}-${below100(rest).replace('-', ' ')}`;
}

export const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${number(n)} times`);
/** Only somebody who is counting says seven days. */
export const days = (n: number): string => (n === 1 ? 'one day' : n === 7 ? 'a week' : n === 14 ? 'two weeks' : `${number(n)} days`);
export const ago = (n: number): string =>
  (n <= 0 ? 'earlier today' : n === 1 ? 'yesterday' : n === 7 ? 'a week ago' : n === 14 ? 'two weeks ago' : `${number(n)} days ago`);

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const weekday = (day: number): string => WEEK[(((day - 1) % 7) + 7) % 7]!;

/** So many days from today: "on Saturday". */
export const until = (n: number, today: number): string =>
  (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : n < 7 ? `on ${weekday(today + n)}` : `next ${weekday(today + n)}`);

const PAST = ['', 'five past', 'ten past', 'a quarter past', 'twenty past', 'twenty-five past', 'half past'];
const TO = ['', 'five to', 'ten to', 'a quarter to', 'twenty to', 'twenty-five to'];
const hour = (h: number): string => SMALL[((h + 11) % 12) + 1]!;

/** 850: "ten past two". */
export function clock(minute: number): string {
  const fives = Math.round(minute / 5);
  const h = Math.floor(fives / 12);
  const past = fives % 12;
  if (past === 0) return `${hour(h)} o'clock`;
  return past <= 6 ? `${PAST[past]} ${hour(h)}` : `${TO[12 - past]} ${hour(h + 1)}`;
}

/** Parts that only come as several. */
const MANY: readonly KindId[] = ['points', 'pads', 'shoes'];

/** Every shape a part takes in a sentence, for `{part}` and `{part.the}` and so on. */
export function part(kind: KindId): Record<'' | 'a' | 'the' | 'it' | 'is' | 'was', string> {
  const name = kinds[kind]!.name;
  const many = MANY.includes(kind);
  return {
    '': name, the: `the ${name}`, a: many ? `new ${name}` : `${/^[aeio]/.test(name) ? 'an' : 'a'} ${name}`,
    it: many ? 'them' : 'it', is: many ? 'are' : 'is', was: many ? 'were' : 'was',
  };
}

/** What somebody calls it who has found it on their engine. */
export const materials: Record<MaterialId, string> = {
  tape: 'tape', tube: 'a bit of inner tube', wire: 'wire', tie: 'a cable tie', tights: 'a pair of tights', rope: 'rope',
  soap: 'soap', gum: 'chewing gum', tin: 'a tin can', card: 'cardboard', foil: 'kitchen foil', egg: 'an egg',
  putty: 'putty', honey: 'some sort of syrup',
};

/** Where somebody's hands have been, as they let it slip. */
export const slips: Record<RegionId, string> = {
  filler: 'up at the front, where it gets hot', radiator: 'down at the front', hose_top: 'at the front, high up',
  pump: 'at the front, behind the fan', hose_bottom: 'at the front, right at the bottom', belt: 'at the front, where it all turns',
  alternator: 'at the front, down on the side', rocker: 'on top, under the lid', plugs: 'on the side, among the wires',
  carb: 'on top, where the petrol goes in', left: 'on the left, underneath', manifold: 'on the side where you burn yourself',
  block: 'down the side', sump: 'underneath', battery: 'in the corner, with the thick wires', bulkhead: 'right at the back',
  gearbox: 'underneath, in the middle', pipe: 'underneath, along the pipe', tail: 'at the very back, underneath',
  prop: 'underneath, in the middle', rear: 'underneath, at the back', tank: 'at the back, where you fill it',
  hub_fl: 'behind the front left wheel', hub_fr: 'behind the front right wheel', hub_rl: 'behind the back left wheel',
  hub_rr: 'behind the back right wheel', cabin: 'under the dashboard', boot: 'in the boot', body: 'along the side',
};

/** After "it does it": when something is there, for people without a voice. Whoever watched the road knows as far as where. */
export function when(at: When | 'sometimes', place: string | null): string {
  if (place !== null) return at === 'cold' ? `until ${place}` : `from ${place} on`;
  return {
    always: 'all the time', start: 'when it starts', cold: "while it's cold", warm: "once it's warm", lights: 'with the lights on',
    revs: 'when I put my foot down', hill: 'uphill', road: 'on the open road', standing: "when I'm standing still",
    rain: 'when it rains', sometimes: 'now and then',
    bends: 'in every bend', bumps: 'over every bump', stopping: 'whenever I stop or set off', speed: 'at one speed and no other',
    lifting: 'when I take my foot off', rolling: 'as long as it rolls',
  }[at];
}

/** After "it stopped": where something was that happened once, for people without a voice. */
export function where(at: When | 'sometimes', place: string | null): string {
  if (place !== null) return at === 'cold' ? `before ${place}` : `just past ${place}`;
  return {
    always: 'on the road', start: 'as soon as it started', cold: 'just after I set off', warm: 'when it was good and hot',
    lights: 'with the lights on', revs: 'when I put my foot down', hill: 'on the hill', road: 'out on the open road',
    standing: 'at the crossing', rain: 'in the rain', sometimes: 'on the road',
    bends: 'in a bend', bumps: 'on a bad road', stopping: 'at the light', speed: 'on the way', lifting: 'when I took my foot off',
    rolling: 'on the way',
  }[at];
}

export const smells: Record<Smell, string> = {
  rubber: 'hot rubber', petrol: 'petrol', sweet: 'something sweet', oil: 'hot oil', exhaust: 'exhaust',
};

/** "And there's …" */
export const signs: Record<SignKind, string> = {
  noise: 'a noise', start: 'trouble with the starting', steam: 'steam', thirst: 'missing water', smell: 'a smell',
  limp: 'a kind of shaking', flat: 'no strength in it', lamp: 'a red lamp', died: 'the time it stopped',
};

/** "I turn the key and …" */
export const keys: Record<'clicks' | 'nothing' | 'slow' | 'long', string> = {
  clicks: 'it clicks', nothing: 'nothing happens', slow: 'it barely turns', long: 'it takes forever',
};
