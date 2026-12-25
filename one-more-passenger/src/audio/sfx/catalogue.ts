import type { BusId } from '../engine.ts';
import { TRICK_SOUNDS } from './act3.ts';
import { GESTURES, GIANTS } from './act4.ts';
import { ALBUM_SOUNDS, NIGHT_SOUNDS } from './paper.ts';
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
  group: 'Shove' | 'People' | 'Strain' | 'Burst' | 'Fares' | 'Bus' | 'Garage' | 'Stops' | 'Dough' | 'Conductors and groups' | 'The bus inside' | 'The city' | 'Paper' | 'The end';
  bus: BusId;
  /** shot: plays and ends. hold: from press to release. state: goes on until its value is 0 (motor: null). */
  kind: 'shot' | 'hold' | 'state';
  about: string;
  /** What a hold or a state is swept through when it is shown. Default: force, or strain. */
  sweep?: string;
  params: Record<string, ParamInfo>;
}

const num = (value: number, min = 0, max = 1, step?: number): ParamInfo => ({ kind: 'number', min, max, value, ...(step && { step }) });
const choice = (options: readonly string[], value = options[0]!): ParamInfo => ({ kind: 'choice', options, value });
const flag = (value: boolean): ParamInfo => ({ kind: 'flag', value });
const who = choice(['anyone', 'dede', 'usta', 'abi', 'genc', 'abla', 'teyze', 'nine', 'cocuk']);
const size = num(1, 0.6, 1.8);
const deck = num(1, 0, 2, 1);
const kind = choice(GIANTS);

type Row = Omit<SoundInfo, 'id'>;
const row = (group: Row['group'], kind: Row['kind'], label: string, about: string, params: Row['params'] = {}, bus: BusId = 'effects', sweep?: string): Row =>
  ({ label, group, bus, kind, about, params, ...(sweep && { sweep }) });

const LIST = {
  squeeze: row('Shove', 'hold', 'Squeeze', 'Wet rubber that tightens', { force: num(0.5), strain: num(0.3), size }),
  pop: row('Shove', 'shot', 'Pop', 'In, on the exhale', { grade: choice(['perfect', 'good']), streak: num(1, 1, 9, 1), size }),
  thud: row('Shove', 'shot', 'Thud and oof', 'In, on the inhale', { force: num(0.6), size, oof: flag(true), who }),
  ripple: row('Shove', 'shot', 'Squelch ripple', 'The push runs through the crowd', { force: num(0.6), count: num(5, 1, 9, 1) }),
  step: row('Shove', 'shot', 'Footstep', 'One slipper', { size }),
  patter: row('Shove', 'shot', 'Boarding patter', 'People walk in by themselves', { count: num(6, 1, 12, 1), time: num(1, 0.3, 3) }),
  crowd: row('People', 'state', 'Crowd', 'Talks out, breathes in', { people: num(30, 0, 2000, 1), mood: num(0) }, 'crowd'),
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
  scream: row('Strain', 'shot', 'Last-chance scream', '0.6 s to the top', { people: num(20, 1, 100, 1), seconds: num(0.6, 0.6, 4) }),
  burst: row('Burst', 'shot', 'Burst', 'All of it', { people: num(20, 1, 100, 1), strain: num(1), belly: num(0), landings: flag(true) }),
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
  umbrella: row('Stops', 'shot', 'Umbrella', 'Fwump', { size }),
  shutter: row('Stops', 'shot', 'Shutter', 'Ka-chick, and on to the next one'),
  bell: row('Stops', 'shot', 'School bell', 'Everybody out'),
  flap: row('Stops', 'shot', 'Wings', 'In a hurry', { count: num(1, 1, 4, 1) }),
  coo: row('Stops', 'shot', 'Coo', 'It means nothing by it'),
  boing: row('Stops', 'shot', 'Spring', 'Lets go of somebody', { size }),
  davul: row('Stops', 'shot', 'Wedding drum', 'Two sticks', { deep: flag(true), force: num(1) }),
  rain: row('Stops', 'state', 'Rain', 'On tin and stone', { force: num(1) }, 'effects', 'force'),
  // Act II
  knead: row('Dough', 'hold', 'Knead', 'Heavy and wet; deeper the deeper you go', { pressure: num(0.6), speed: num(0.6), strain: num(0.3), height: num(0.5) }, 'effects', 'pressure'),
  bubble: row('Dough', 'hold', 'Push a bubble', 'It would rather stay', { speed: num(0.6), size: num(0.4), near: num(0) }, 'effects', 'speed'),
  pocket: row('Dough', 'shot', 'Air pocket', 'Gulp', { size: num(0.4) }),
  pfft: row('Dough', 'shot', 'Pfffft', 'Out it goes', { size: num(0.6), through: choice(['vent', 'door']), character: choice(['anyone', 'plain', 'squeal', 'question', 'motor', 'lady', 'stutter', 'tune', 'lastWord']), react: flag(true) }),
  leak: row('Dough', 'shot', 'Tiny leak', 'A seam that does not quite hold', { size: num(0.3) }),
  wobble: row('Dough', 'shot', 'Belly wobble', 'Pudding on a tray', { size: num(0.5), force: num(0.6) }),
  slosh: row('Dough', 'shot', 'Slosh', 'Everybody to one side, and back', { force: num(0.6) }),
  rubber: row('Dough', 'shot', 'Rubber creak', 'Near its end', { strain: num(0.7) }),
  vent: row('Dough', 'shot', 'Vent', 'The plug comes out, or the flap falls shut', { open: flag(true) }),
  patch: row('Dough', 'shot', 'Patch', 'Smack, rub, rub, smack', { size: num(0.5) }),
  organ: row('Dough', 'shot', 'Organ pipes', 'The bigger the pocket, the lower the note', { size: num(0.5) }),
  whistle: row('Conductors and groups', 'shot', 'Whistle', 'With a pea in it', { mood: choice(['ready', 'go', 'stop', 'tired']) }),
  shout: row('Conductors and groups', 'shot', 'Shout', 'Three conductors', { call: choice(['hop', 'heave', 'go', 'full', 'pack']), who: num(0, 0, 2, 1) }),
  heft: row('Conductors and groups', 'shot', 'Conductor\'s shove', 'No finesse', { force: num(0.6), voice: flag(false) }),
  boards: row('Conductors and groups', 'shot', 'A group boards', 'One hears which', { group: choice(['family', 'team', 'wedding', 'brass']) }),
  // Act III
  dive: row('The bus inside', 'state', 'Dive', 'In through the window and out again; drag it', { depth: num(1, 0, 2) }, 'effects', 'depth'),
  hull: row('The bus inside', 'state', 'The belly from within', 'Breathes, groans, has a heart; only below depth 0', { strain: num(0.3), beyond: num(0) }, 'effects', 'strain'),
  arrives: row('The bus inside', 'shot', 'Tiny bus arrives', 'Sewing machine, brake, ting-ting', { bell: flag(true), level: deck }),
  folding: row('The bus inside', 'shot', 'Strapping up', 'A strap and three heaves', { seconds: num(1.222, 0.4, 2), tight: num(0.6), level: deck }),
  fold: row('The bus inside', 'shot', 'Fold', 'Fwupp, flaps, bow, and a tune that climbs', { size: num(0.4), tight: num(0.6), coins: flag(false), level: deck }),
  stack: row('The bus inside', 'shot', 'On the pile', 'Brown paper round something soft', { height: num(0.3), size: num(0.4), level: deck }),
  relief: row('The bus inside', 'shot', 'The belly sighs', 'All of a sudden there is room', { room: num(0.25, 0, 0.5) }),
  shaken: row('The bus inside', 'shot', 'Bus hiccup', 'Something has burst in there; or worse is to come', { shock: num(0.15, 0, 0.3), chain: flag(false) }),
  parcels: row('The bus inside', 'shot', 'Parcels roll out', 'Whole ones ring, others tear', { saved: num(3, 0, 7, 1), lost: num(2, 0, 4, 1) }),
  apprentice: row('The bus inside', 'shot', 'Apprentice', 'His little bell', { what: choice(['learnt', 'takes', 'masters']), skill: num(0.3), level: deck }),
  tube: row('The bus inside', 'shot', 'Speaking tube', 'Go! Thoomp, three bends, clonk', { call: flag(true), level: deck }),
  doorbell: row('The bus inside', 'shot', 'Doorbell', 'It gets tight out there', { urgent: flag(false) }),
  calling: row('The bus inside', 'shot', 'Somebody calls', 'Knuckles on the inside of the glass', { first: flag(false) }),
  trick: row('The bus inside', 'shot', 'Three tricks', 'The roof, the rope, the parcel that ticks', { what: choice(TRICK_SOUNDS, 'lands'), n: num(1, 0, 3, 1), force: num(0.5) }),
  // Act IV
  giant: row('The city', 'hold', 'A building in the door', 'Every kind out of its own stuff', { kind, force: num(0.6), strain: num(0.3), door: num(0.4) }),
  bite: row('The city', 'shot', 'Some of it is in', 'FWUMP, and what it says', { kind, part: num(0.4), grade: choice(['good', 'perfect', 'dull']), streak: num(1, 1, 9, 1), cry: flag(true), light: flag(false) }),
  rebound: row('The city', 'shot', 'It leans back', 'Not this time', { kind, force: num(0.6) }),
  wedged: row('The city', 'shot', 'Stuck', 'Three notes of door frame; or a cork', { free: flag(false) }),
  swallowed: row('The city', 'shot', 'Swallowed', 'Lips, throat, belly, coins', { size: num(0.6), coins: flag(true) }),
  packed: row('The city', 'shot', 'Packed', 'The biggest sigh of the game', { size: num(0.7) }),
  jam: row('The city', 'shot', 'Jam', 'The apprentices need you', { free: flag(false) }),
  spat: row('The city', 'shot', 'Spat out', 'A district comes out again; on top of a burst', { kind: choice(GIANTS, 'market'), size: num(0.7), back: flag(false) }),
  district: row('The city', 'shot', 'District', 'It opens in its own voice; the shutters go down', { what: choice(['opens', 'emptied']), kind }),
  rule: row('The city', 'state', 'The rule of the place', 'What one can hear of it all the time', {
    kind, held: flag(true), lean: num(0.6, -1, 1), carpet: num(0, -1, 1), laps: num(0, 0, 4, 1), wave: num(0), noise: num(0), awake: num(0, 0, 4), dry: num(0.4), sticks: flag(false), stack: num(0), whistle: num(1, 0, 3), lag: num(6, 0, 12), floors: num(0, 0, 7, 1),
    loose: flag(false),
  }),
  gesture: row('The city', 'shot', 'Gesture', 'What giants, districts and their parts do', { what: choice(GESTURES), n: num(0.5, 0, 12) }),
  stamp: row('The city', 'shot', 'Stamp', 'Twice on the short beats; dry', { on: flag(true), n: num(1, 0, 9, 1), dry: flag(false) }),
  // What lies over the game
  album: row('Paper', 'shot', 'Stamp album', 'A new stamp; and the book', { what: choice(ALBUM_SOUNDS, 'stamp'), n: num(0, 0, 54, 1) }, 'ui'),
  night: row('Paper', 'shot', 'Night Shift', 'A clock, three cards, a wish, a seal', { what: choice(NIGHT_SOUNDS, 'wish'), n: num(1, 0, 6, 1) }, 'ui'),
  // The ending
  breeze: row('The end', 'state', 'Wind', 'A street with nobody in it', { force: num(0.6) }, 'effects', 'force'),
  bag: row('The end', 'shot', 'Plastic bag', 'It has seen everything'),
  driver: row('The end', 'shot', 'The driver', 'Handbrake, seat, a door that has never been used', { what: choice(['brake', 'seat', 'door', 'down', 'step', 'jacket'], 'door'), n: num(0, 0, 9, 1) }),
  lastShove: row('The end', 'shot', 'The last shove', 'The first one'),
  million: row('The end', 'shot', 'A million', 'One breath'),
  rolling: row('The end', 'state', 'It rolls off', 'Nobody at the wheel', { speed: num(0.5) }, 'effects', 'speed'),
  inecekVar: row('The end', 'shot', 'Inecek var!', 'From very deep inside', { again: flag(false) }),
  sighOfAMillion: row('The end', 'shot', 'The sigh of a million', 'So be it'),
  pouring: row('The end', 'state', 'Everybody out', 'By one door', { flow: num(0.7) }, 'effects', 'flow'),
} as const satisfies Record<SoundId, Row>;

export const SOUND_IDS = Object.keys(LIST) as SoundId[];
export const SOUNDS: readonly SoundInfo[] = SOUND_IDS.map((id) => ({ id, ...LIST[id] }));

/** Parameters as the functions want them: 'anyone' becomes no speaker. */
export function defaults(info: SoundInfo, over: Record<string, unknown> = {}): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(info.params)) p[k] = v.value;
  Object.assign(p, over);
  for (const k of ['who', 'character']) if (p[k] === 'anyone') delete p[k];
  return p;
}
