import type { BusId } from '../engine.ts';
import type { Sfx } from './index.ts';

/** The list of sounds as data: for the lab page, the render tool and tests. Ids are the names of the functions of `Sfx`. */
export type SoundId = Exclude<keyof Sfx, 'silence'>;

export type ParamInfo =
  | { kind: 'number'; min: number; max: number; value: number; step?: number }
  | { kind: 'choice'; options: readonly string[]; value: string }
  | { kind: 'flag'; value: boolean };

export interface SoundInfo {
  id: SoundId;
  label: string;
  group: 'Shove' | 'People' | 'Strain' | 'Burst' | 'Fares' | 'Bus' | 'Garage';
  bus: BusId;
  /** shot: plays and ends. hold: from press to release. state: goes on until its value is 0 (motor: null). */
  kind: 'shot' | 'hold' | 'state';
  about: string;
  params: Record<string, ParamInfo>;
}

const num = (value: number, min = 0, max = 1, step?: number): ParamInfo => ({ kind: 'number', min, max, value, ...(step && { step }) });
const choice = (options: readonly string[], value = options[0]!): ParamInfo => ({ kind: 'choice', options, value });
const flag = (value: boolean): ParamInfo => ({ kind: 'flag', value });
const who = choice(['anyone', 'dede', 'usta', 'abi', 'genc', 'abla', 'teyze', 'nine', 'cocuk']);
const size = num(1, 0.6, 1.8);

type Row = Omit<SoundInfo, 'id'>;
const row = (group: Row['group'], kind: Row['kind'], label: string, about: string, params: Row['params'] = {}, bus: BusId = 'effects'): Row =>
  ({ label, group, bus, kind, about, params });

const LIST = {
  squeeze: row('Shove', 'hold', 'Squeeze', 'Wet rubber that tightens', { force: num(0.5), strain: num(0.3), size }),
  pop: row('Shove', 'shot', 'Pop', 'In, on the exhale', { grade: choice(['perfect', 'good']), streak: num(1, 1, 9, 1), size }),
  thud: row('Shove', 'shot', 'Thud and oof', 'In, on the inhale', { force: num(0.6), size, oof: flag(true), who }),
  ripple: row('Shove', 'shot', 'Squelch ripple', 'The push runs through the crowd', { force: num(0.6), count: num(5, 1, 9, 1) }),
  step: row('Shove', 'shot', 'Footstep', 'One slipper', { size }),
  patter: row('Shove', 'shot', 'Boarding patter', 'People walk in by themselves', { count: num(6, 1, 12, 1), time: num(1, 0.3, 3) }),
  crowd: row('People', 'state', 'Crowd', 'Talks out, breathes in', { people: num(30, 0, 150, 1), mood: num(0) }, 'crowd'),
  applause: row('People', 'shot', 'Applause', 'For a streak, or for a price that falls', { people: num(8, 1, 40, 1), time: num(0.9, 0.3, 3) }),
  oof: row('People', 'shot', 'Oof', 'Air pushed out', { who }),
  ay: row('People', 'shot', 'Ay!', 'Somebody stood on a foot', { who }),
  hmm: row('People', 'shot', 'Hmm', 'Not convinced', { who }),
  eh: row('People', 'shot', 'Eh!', 'Protest or question', { who }),
  giggle: row('People', 'shot', 'Giggle', 'Tickled', { who }),
  scold: row('People', 'shot', 'Scold', 'Finger up', { who: { ...who, value: 'teyze' } as ParamInfo }),
  sigh: row('People', 'shot', 'Sigh', 'Fresh bread', { who }),
  snore: row('People', 'shot', 'Snore', 'The sleeper'),
  hiccup: row('People', 'shot', 'Hiccup', 'The hiccupper', { who }),
  meow: row('People', 'shot', 'Meow', 'The cat', { cross: flag(false) }),
  creak: row('Strain', 'shot', 'Spring creak', 'Springs sag', { strain: num(0.4) }),
  stretch: row('Strain', 'shot', 'Seam stretch', 'Seams stretch', { strain: num(0.5) }),
  glass: row('Strain', 'shot', 'Glass squeak', 'A cheek on a window', { force: num(0.5) }),
  rivet: row('Strain', 'shot', 'Rivet ping', 'A rivet flies off'),
  tremble: row('Strain', 'state', 'Tremble', 'Loose parts', { strain: num(0.5) }),
  kettle: row('Strain', 'state', 'Kettle', 'Whistle, rising', { strain: num(0.5) }),
  scream: row('Strain', 'shot', 'Last-chance scream', '0.6 s to the top', { people: num(20, 1, 100, 1) }),
  burst: row('Burst', 'shot', 'Burst', 'All of it', { people: num(20, 1, 100, 1), strain: num(1), landings: flag(true) }),
  raspberry: row('Burst', 'shot', 'Raspberry', 'Air leaves rudely', { size: num(0.7) }),
  slideWhistle: row('Burst', 'shot', 'Slide whistle', 'People go up, people come down'),
  landing: row('Burst', 'shot', 'Landing', 'Soft, on asphalt', { size, grunt: flag(true), who }),
  hubcap: row('Burst', 'shot', 'Hubcap', 'Spins down, late'),
  coin: row('Fares', 'shot', 'Coin', 'Climbs the scale', { step: num(0, 0, 40, 1), value: num(0) }),
  total: row('Fares', 'shot', 'Total', 'Graded by the cram bonus', { cram: num(2, 1, 3) }),
  horn: row('Bus', 'shot', 'Horn', 'Two notes', { mood: choice(['happy', 'nervous', 'proud']) }),
  motor: row('Bus', 'state', 'Engine', 'Idles, or worse', { rev: num(0), load: num(0.3) }),
  driveOff: row('Bus', 'shot', 'Drive off', 'Two gears and gone', { load: num(0.5) }),
  brake: row('Bus', 'shot', 'Brake', 'Arrival', { load: num(0) }),
  purchase: row('Garage', 'shot', 'Purchase', 'Ratchet, clank, ta-da', { size: num(0.5) }),
  cannotAfford: row('Garage', 'shot', 'Cannot afford', 'Tongue click, ih-ih', { who }, 'ui'),
  hover: row('Garage', 'shot', 'Hover', 'Finger on a balloon', {}, 'ui'),
  press: row('Garage', 'shot', 'Button', 'Rubber, in and out', { down: flag(true) }, 'ui'),
  visor: row('Garage', 'shot', 'Sun visor', 'The pause menu', { what: choice(['open', 'close', 'hover', 'press', 'switch', 'turn', 'tear', 'no', 'yes']), k: num(0.5) }, 'ui'),
  fanfare: row('Garage', 'shot', 'Milestone', 'The street band', { tier: num(1, 1, 3, 1) }),
} as const satisfies Record<SoundId, Row>;

export const SOUND_IDS = Object.keys(LIST) as SoundId[];
export const SOUNDS: readonly SoundInfo[] = SOUND_IDS.map((id) => ({ id, ...LIST[id] }));

/** Parameters as the functions want them: 'anyone' becomes no speaker. */
export function defaults(info: SoundInfo, over: Record<string, unknown> = {}): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(info.params)) p[k] = v.value;
  Object.assign(p, over);
  if (p['who'] === 'anyone') delete p['who'];
  return p;
}
