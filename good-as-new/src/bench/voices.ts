/** Bench page for the voices: twenty people to talk to, their cars to be imitated, and a mouth to play by hand. */
import { Loop } from '../app/loop.ts';
import { AudioGraph } from '../audio/graph.ts';
import { QUEUE } from '../audio/machine.ts';
import { written } from '../audio/dsp/mumble-words.ts';
import { MOODS, mumble } from '../audio/dsp/mumble.ts';
import { OwnMouth, Speaker } from '../audio/voice.ts';
import type { HabitId, Mood, Moment } from '../audio/voice.ts';
import { voices, yours } from '../content/voices.ts';
import type { VoiceId } from '../content/voices.ts';
import type { Impression } from '../sim/people/lines.ts';
import { installTestApi, provide } from '../test/api.ts';
import { Original } from '../../tools/audio/cars.ts';
import { Strip } from './engine-strip.ts';
import { drawHead } from './voices-heads.ts';
import { Pad } from './voices-pad.ts';

type Kind = Impression['kind'];
type Rhythm = Impression['rhythm'];

const PEOPLE: Readonly<Record<VoiceId, readonly [name: string, ...lines: string[]]>> = {
  sabri: ['Sabri', "I don't need you to be clever. I need you to be quiet.", 'Good. Now find out why.', 'Who is talking about tea?'],
  melek: ['Melek', 'He says it was stolen. The boy would have given me the ring and stolen the soup.', 'Eat something first.', 'Did he shout at you?'],
  zeyno: ['Zeyno', "That's not a tick, that's a tock.", 'Can I?', 'Yes, usta.'],
  cengiz: ['Cengiz', 'Ears are very moving. I have a printer.', 'Nothing of yours.', 'And how is the old man?'],
  seref: ['Şeref', 'I never repeat gossip. So listen properly the first time.', 'Three sugars, and I saw nothing.', 'Have you heard?'],
  nurten: ['Nurten', 'Original, forty. The other one, twelve. The difference is January.', 'Four-four-one, or do you want the cheap one?', "It's a scarf."],
  riza: ['Rıza', 'I have never lied about a part. I tell stories near them.', 'It fell off something German.', 'What do you need it for?'],
  vahit: ['Vahit', 'New is easy. Any fool with money can do new.', 'Hold this. Not there.', 'Who welded that?'],
  hayri: ['Hayri', 'Tuesday, ten past two, light wind from the south.', 'I have written it down.', 'Would you like to see the table?'],
  fikret: ['Fikret', "I've had passengers push. Passengers. One of them was a judge.", 'It goes when I turn left, but only with a fare.', 'How much? For that?'],
  bayram: ['Bayram', 'She was steaming! Like a hamam! Two hundred kilos of melons, watching!', 'Take a melon.', 'Will she make it to the market?'],
  perihan: ['Perihan', 'I know nothing about cars.', 'How interesting. And what would that cost, a valve?', 'My husband never let anyone open it.'],
  rustu: ['Rüştü', 'Noise. Type: intermittent. Annoyance: moderate. Sign here.', 'Form nine.', 'Is this your signature?'],
  gulizar: ['Gülizar', "You haven't slept. The car's fine, is it? You're not.", "It's a noise. Cars are noise.", 'Breathe.'],
  anahit: ['Anahit', 'It is not ugly. It is in the wrong piece.', 'G, a little flat, in a slow three.', 'Do you hear it as well?'],
  onur: ['Onur', "My cousin says it's the gearbox. My cousin says it's always the gearbox.", 'Is it expensive?', 'I can pay some of it.'],
  adem: ['Adem', "The brakes are… no, they're fine. The boss says they're fine.", 'I have to be back by six.', "Don't tell him I came."],
  nevzat: ['Nevzat', "I didn't ask what's wrong. I asked what it costs to be quiet.", 'Six buses. Think about it.', 'Is it moving or not?'],
  salih: ['Salih', 'Bad.', 'Bad since Thursday.', 'Fish?'],
  zeki: ['Zeki', "She must arrive. Leaving is the band's problem.", 'I know you know me.', 'Did you hear the last note?'],
  bride: ['The bride', "It does it when I drive. When I drive it. As soon as I stop, it stops. It stops.", 'I have thirty minutes. Thirty.', 'Can you hear me? Can you hear me?'],
  bride_father: ['Her father', "I was going to… I'd have driven her… the clutch is heavy.", 'Nothing. Something in my eye.', 'Is that the water pump?'],
};
const everybody = Object.keys(PEOPLE) as VoiceId[];

const HABITS: Readonly<Record<HabitId, string>> = {
  tut: 'clicks the tongue', hum: 'hums', chuckle: 'chuckles', slurp: 'slurps tea', sigh: 'sighs', cough: 'clears the throat', shell: 'cracks a seed',
  sniff: 'sniffs', smack: 'smacks the lips', gasp: 'gasps', note: 'gives a note', grunt: 'grunts', puff: 'puffs',
};

/** How it is written, what it is, and how it goes in a car that has just been started. */
const NOISES: Readonly<Record<Kind, readonly [says: string, is: string, rhythm: Rhythm, rate: number, loud: number]>> = {
  tick: ['tık', 'a tick', 'even', 8.2, 0.6],
  knock: ['tok', 'a knock', 'even', 16.4, 0.55],
  squeal: ['cıyk', 'a squeal', 'drifts', 4.8, 0.6],
  growl: ['hırr', 'a growl', 'drifts', 95, 0.3],
  hiss: ['tıss', 'a hiss', 'steady', 0, 0.5],
  hum: ['vuuu', 'a hum', 'even', 23, 0.3],
  whine: ['vınn', 'a whine', 'drifts', 131, 0.5],
  clunk: ['tak!', 'a clunk', 'once', 0, 0.7],
  rattle: ['zangır', 'a rattle', 'even', 31.7, 0.6],
  scrape: ['gıırç', 'a scrape', 'drifts', 18.7, 0.5],
  pop: ['pat', 'a pop', 'once', 0, 0.8],
  miss: ['tek-tek', 'one missing', 'gap', 6.7, 0.8],
};
/** On the button, and in the mouth of somebody who repeats it. */
const RHYTHMS: Readonly<Record<Rhythm, readonly [button: string, said: string]>> = {
  even: ['regular', 'like a clock'], drifts: ['wandering', 'coming and going'], steady: ['all the time', 'without a stop'],
  gap: ['one missing', 'with a beat missing'], once: ['once', 'once'], ragged: ['ragged', 'whenever it likes'],
};
const CAR_SECONDS = 2.2;

const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no #${id}`);
  return element as T;
};
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, into: HTMLElement, text = ''): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  element.textContent = text;
  into.append(element);
  return element;
};

const graph = new AudioGraph();
graph.place('shop');
let who: VoiceId = 'fikret';
let speaker = new Speaker(graph, voices[who]);
const mine = new OwnMouth(graph, yours);
const wrong = graph.voice('noise');
const engine = graph.voice('engine');
/** The car itself, while it has its turn. */
let car: Original | null = null;

/** The very first press also has to wake the sound. */
function sounding(act: () => void): void {
  if (graph.state === 'running') act();
  else void graph.unlock().then(act);
}

interface Later { left: number; act: () => void }
let plans: Later[] = [];
const later = (left: number, act: () => void): void => { plans.push({ left, act }); };

// ---- What is said, syllable by syllable ----

let syllables: { at: number; element: HTMLElement }[] = [];
const words = find('words');

function say(line: string): void {
  quiet();
  const mood = chosen<Mood>('moods');
  const din = Number(find<HTMLInputElement>('din').value);
  const said = speaker.say(line, { mood, din });
  // Loudness doesn't change the words, so the same ones can be asked for again to be written down.
  const { phrases } = mumble(line, voices[who], 0);
  words.replaceChildren();
  syllables = [];
  for (const phrase of phrases) {
    for (const word of phrase.words) {
      for (const syllable of word.syllables) {
        syllables.push({ at: said.beats[syllables.length]?.at ?? Infinity, element: make('span', words, written(syllable)) });
      }
      words.append(' ');
    }
  }
}

function noise(kind: Kind, rhythm: Rhythm, rate: number, loud: number): void {
  quiet();
  const showing = { pedal: find<HTMLInputElement>('pedal').checked };
  const act = (): void => { speaker.noise({ kind, rhythm, rate, loud, sure: 0.9 }, showing); };
  if (!find<HTMLInputElement>('real').checked) return act();
  car = new Original(kind);
  later(CAR_SECONDS, silence);
  later(CAR_SECONDS + 0.45, act);
}

function silence(): void {
  car = null;
  wrong.set({ notes: [] });
  engine.set({ rpm: 0 });
}

function quiet(): void {
  plans = [];
  silence();
  speaker.hush();
  words.replaceChildren();
  syllables = [];
  slide('revs', 1);
}

// ---- Controls ----

function chosen<T extends string>(id: string): T {
  return document.querySelector<HTMLInputElement>(`#${id} input:checked`)!.value as T;
}

function pick<T extends string>(id: string, options: Iterable<readonly [T, string]>, first: T, act: (value: T) => void = () => {}): void {
  for (const [value, text] of options) {
    const label = make('label', find(id));
    const input = Object.assign(make('input', label), { type: 'radio', name: id, value, checked: value === first });
    input.addEventListener('change', () => act(value));
    make('span', label, text);
  }
}

const sliders: Record<string, () => void> = {};
function slider(id: string, tell: (value: number) => string, act: (value: number) => void = () => {}): void {
  const input = find<HTMLInputElement>(id);
  const output = input.parentElement!.querySelector('output');
  const show = sliders[id] = () => {
    const value = Number(input.value);
    input.style.setProperty('--fill', `${(100 * (value - Number(input.min))) / (Number(input.max) - Number(input.min))}%`);
    if (output) output.textContent = tell(value);
  };
  input.addEventListener('input', () => { show(); act(Number(input.value)); });
  show();
}
function slide(id: string, value: number): void {
  find<HTMLInputElement>(id).value = String(value);
  sliders[id]!();
}

function press(button: HTMLButtonElement, act: () => void): void {
  // On the way down, as a hand would. A click without a pointer comes from the keyboard.
  button.addEventListener('pointerdown', (event) => { if (event.button === 0) sounding(act); });
  button.addEventListener('click', (event) => { if (event.detail === 0) sounding(act); });
}

function meet(id: VoiceId): void {
  quiet();
  speaker.stop();
  who = id;
  speaker = new Speaker(graph, voices[id]);
  const [name, ...lines] = PEOPLE[id];
  find('says').textContent = `${name} says`;
  find('habit').textContent = `${name} ${HABITS[voices[id].habit]}`;
  find('copies').textContent = `${name} does it back`;
  const list = find('lines');
  list.replaceChildren();
  for (const line of lines) press(make('button', list, line), () => say(line));
  const own = make('div', list);
  own.className = 'wide';
  const field = Object.assign(make('input', own), { type: 'text', placeholder: 'or write something', maxLength: 120 });
  field.setAttribute('aria-label', `Something for ${name} to say`);
  const send = (): void => { if (field.value.trim()) say(field.value); };
  field.addEventListener('keydown', (event) => { if (event.key === 'Enter') sounding(send); });
  press(make('button', own, 'Say it'), send);
  const throats = document.querySelector<HTMLInputElement>('#throats input[value=theirs]');
  if (throats) {
    throats.nextElementSibling!.textContent = `${name}'s throat`;
    if (throats.checked) mine.borrow(voices[id]);
  }
}

const still: Moment = { open: 0, round: 0, shape: 'closed', loud: 0, pitch: 0, stress: 0 };
for (const id of everybody) {
  const label = make('label', find('people'));
  const input = Object.assign(make('input', label), { type: 'radio', name: 'people', value: id, checked: id === who });
  const small = make('canvas', label);
  small.width = small.height = 116;
  drawHead(small.getContext('2d')!, id, 116, { ...still, blink: 0, look: [0, 0] }, 1, true);
  make('span', label, PEOPLE[id][0]);
  input.addEventListener('change', () => {
    meet(id);
    sounding(() => speaker.habit());
  });
}

pick<Mood>('moods', (Object.keys(MOODS) as (keyof typeof MOODS)[]).map((mood) => [mood, mood]), 'neutral');
pick<Rhythm>('rhythms', (Object.entries(RHYTHMS) as [Rhythm, readonly [string, string]][]).map(([rhythm, [button]]) => [rhythm, button]), NOISES.squeal[2]);
pick<'own' | 'theirs'>('throats', [['own', 'Your own throat'], ['theirs', '']], 'own', (throat) => mine.borrow(throat === 'own' ? yours : voices[who]));
slider('din', (v) => (v < 0.05 ? 'off' : v < 0.5 ? 'filling up' : 'roaring'));
// From a door to an alternator. Counted in octaves, or all the beats would sit in the first tenth of it.
slider('rate', (v) => `${(2 ** v).toFixed(v < 4 ? 1 : 0)} a second`);
slider('revs', (v) => `× ${v.toFixed(2)}`, (v) => speaker.revs(v));
slider('volume', () => '', (v) => graph.volume(v));
graph.volume(0.9);
press(find<HTMLButtonElement>('habit'), () => { quiet(); speaker.habit(); });

let last: Kind = 'squeal';
const buttons = new Map<Kind, HTMLButtonElement>();
for (const [kind, [says, is, rhythm, rate, loud]] of Object.entries(NOISES) as [Kind, (typeof NOISES)[Kind]][]) {
  const button = make('button', find('noises'));
  buttons.set(kind, button);
  make('b', button, says);
  make('small', button, is);
  press(button, () => {
    // A new noise comes with its own rhythm. The same one again keeps what was set by hand.
    if (last !== kind) {
      document.querySelector<HTMLInputElement>(`#rhythms input[value=${rhythm}]`)!.checked = true;
      slide('rate', Math.log2(rate || 4));
      buttons.get(last)!.classList.remove('on');
      button.classList.add('on');
      last = kind;
    }
    const steady = chosen<Rhythm>('rhythms');
    noise(kind, steady, steady === 'steady' || steady === 'once' ? 0 : 2 ** Number(find<HTMLInputElement>('rate').value), loud);
  });
}
buttons.get(last)!.classList.add('on');
slide('rate', Math.log2(NOISES[last][3]));
meet(who);

// ---- The mouth by hand ----

const surface = find<HTMLCanvasElement>('pad');
const pad = new Pad(surface);
const hand = { x: 0.5, y: 0.5, down: false, over: false };
const reach = (event: PointerEvent): void => {
  const box = surface.getBoundingClientRect();
  hand.x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
  hand.y = Math.min(1, Math.max(0, 1 - (event.clientY - box.top) / box.height));
};
surface.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  surface.setPointerCapture(event.pointerId);
  reach(event);
  if (speaker.now) quiet();
  plans = [];
  sounding(() => { hand.down = true; });
});
surface.addEventListener('pointermove', (event) => { hand.over = true; reach(event); });
surface.addEventListener('pointerleave', () => { hand.over = false; });
for (const event of ['pointerup', 'pointercancel'] as const) surface.addEventListener(event, () => { hand.down = false; });
addEventListener('blur', () => { hand.down = false; });

const times = (rate: number): string => (rate < 0.75 ? 'every other second' : rate < 1.4 ? 'once a second' : `${Math.round(rate)} times a second`);
function told({ kind, rhythm, rate }: Impression): string {
  const what = NOISES[kind][1];
  if (rhythm === 'once') return `“${what[0]!.toUpperCase()}${what.slice(1)}. Just once?”`;
  if (kind === 'miss') return '“There is a beat missing.”';
  return `“${what[0]!.toUpperCase()}${what.slice(1)}, ${RHYTHMS[rhythm][1]}${rate > 0 ? `, ${times(rate)}` : ''}?”`;
}

// ---- Every frame ----

for (const event of ['pointerdown', 'keydown'] as const) addEventListener(event, () => void graph.unlock());
document.addEventListener('visibilitychange', () => graph.pause(document.hidden));
const mouse = { x: 0, y: 0 };
addEventListener('pointermove', (event) => { mouse.x = event.clientX; mouse.y = event.clientY; });

const face = find<HTMLCanvasElement>('face');
const strip = new Strip(find<HTMLCanvasElement>('strip'));
const loop = new Loop();
installTestApi(loop);
let moment: Moment = still;
let look = mine.update(hand, 0);
let blink = 2;
let gaze: readonly [number, number] = [0, 0];

loop.on('sim', (dt) => {
  const due = plans.filter((plan) => (plan.left -= dt) <= 0);
  plans = plans.filter((plan) => plan.left > 0);
  for (const { act } of due) act();
  if (car) {
    const now = car.next(dt, graph.latency + QUEUE);
    wrong.set(now.noise);
    if (now.engine) engine.set(now.engine);
  }
  moment = speaker.update(dt);
  look = mine.update(hand, dt);
  if (mine.heard) {
    const heard = mine.heard;
    find('heard').textContent = told(heard);
    if (find<HTMLInputElement>('back').checked) later(0.35, () => speaker.noise(heard));
  }
  blink = blink < -0.12 ? 2.2 + 1.7 * Math.abs(Math.sin(loop.time * 5)) : blink - dt;
});

loop.on('render', (dt, time) => {
  // Paper cut anew twelve times a second while they talk, as in a film made by hand.
  const take = moment.loud > 0.01 || moment.open > 0.05 ? 2 + (Math.floor(time * 12) % 4) : 1;
  const dense = Math.min(2, devicePixelRatio);
  const size = Math.round(face.clientWidth * dense);
  if (face.width !== size) face.width = face.height = size;
  const box = face.getBoundingClientRect();
  const aim = [(mouse.x - box.left - box.width / 2) / 500, (mouse.y - box.top - box.height * 0.4) / 350].map((v) => Math.min(1, Math.max(-1, v))) as [number, number];
  gaze = [gaze[0] + (aim[0] - gaze[0]) * Math.min(1, dt * 14), gaze[1] + (aim[1] - gaze[1]) * Math.min(1, dt * 14)];
  drawHead(face.getContext('2d', { alpha: false })!, who, size, { ...moment, blink: blink < 0 ? 1 : 0, look: gaze }, take);
  for (const { at, element } of syllables) {
    const since = speaker.now ? speaker.clock - at : 1;
    element.className = since < -0.03 ? '' : since < 0.16 ? 'now' : 'said';
  }
  pad.draw(look, hand, mine.air, mine.rough, dt, 2 + (Math.floor(time * 12) % 4));
  strip.draw(graph.tap, dt, 0);
});

provide({
  state: () => ({ who, talking: speaker.now !== null, car: car?.told ?? null, moment, air: mine.air, heard: find('heard').textContent, sound: graph.state }),
  send: (command) => {
    const { meet: whom, line, kind } = command as { meet?: VoiceId; line?: string; kind?: Kind };
    if (whom) meet(whom);
    if (line) say(line);
    if (kind) noise(kind, NOISES[kind][2], NOISES[kind][3], NOISES[kind][4]);
  },
});
loop.start();
