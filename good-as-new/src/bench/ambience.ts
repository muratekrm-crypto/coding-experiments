/** Bench page for the street, the weather and the shop: a day to turn by hand, and a button for every sound. */
import { Loop } from '../app/loop.ts';
import { Foley } from '../audio/foley.ts';
import type { DripId, GroundId, VesselId } from '../audio/foley.ts';
import { AudioGraph } from '../audio/graph.ts';
import type { PlaceId, Spot } from '../audio/graph.ts';
import { Surroundings } from '../audio/room.ts';
import type { Around } from '../audio/room.ts';
import { Street } from '../audio/street.ts';
import { installTestApi, provide } from '../test/api.ts';
import { Strip } from './engine-strip.ts';

const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no #${id}`);
  return element as T;
};

const graph = new AudioGraph();
const foley = new Foley(graph);
const room = new Surroundings(graph, { foley });
const news = find('news');
const street = new Street(graph, room, {
  seed: Math.floor(performance.now()),
  heard: (who, what) => {
    if (graph.state !== 'running') return;
    const line = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = who;
    line.append(name, what);
    news.prepend(line);
    while (news.childElementCount > 11) news.lastElementChild!.remove();
  },
});

const STANDS: readonly { name: string; at: Spot; place: PlaceId }[] = [
  { name: 'at the bonnet', at: [0.3, 1.62, -1.9], place: 'shop' },
  { name: 'by the door', at: [0.3, 1.62, 4.3], place: 'shop' },
  { name: 'on the street', at: [0.3, 1.62, 8.4], place: 'outside' },
  { name: 'in the car', at: [-0.35, 1.15, 0.4], place: 'cabin' },
];
let ear: Spot = STANDS[1]!.at;
function stand(where: (typeof STANDS)[number]): void {
  ear = where.at;
  graph.place(where.place);
  graph.listen(ear, [0, 0, 1]);
  // The hands are always in front of whoever has them.
  foley.at([ear[0], ear[1] - 0.6, ear[2] + 0.7]);
}
for (const [k, where] of STANDS.entries()) {
  const label = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'stand', checked: k === 1 });
  input.addEventListener('change', () => stand(where));
  const text = document.createElement('span');
  text.textContent = where.name;
  label.append(input, text);
  find('stands').append(label);
}
stand(STANDS[1]!);

const percent = (value: number): string => String(Math.round(value * 100));

interface Slider {
  from: number;
  to: number;
  at: number;
  step?: number;
  say?: (value: number) => string;
}

function slide(name: string, { from, to, at, step = 0.01, say = percent }: Slider, into: HTMLElement, tell: (value: number) => void): (value: number) => void {
  const input = document.createElement('input');
  const output = document.createElement('output');
  Object.assign(input, { type: 'range', min: from, max: to, step, value: at });
  input.setAttribute('aria-label', name);
  const show = (): void => {
    const value = Number(input.value);
    output.textContent = say(value);
    input.style.setProperty('--fill', `${((value - from) / (to - from)) * 100}%`);
    tell(value);
  };
  input.addEventListener('input', show);
  into.append(input, output);
  show();
  return (value) => {
    input.value = String(value);
    show();
  };
}

const clock = (hour: number): string => `${Math.floor(hour)}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
type Dial = 'hour' | 'month' | 'rain' | 'snow' | 'wind' | 'celsius' | 'shutter' | 'stove' | 'engine' | 'leak';
const DIALS: Record<Dial, Slider & { name: string }> = {
  hour: { name: 'Hour', from: 5, to: 23.99, at: 10, say: clock },
  month: { name: 'Month', from: 1, to: 12, step: 1, at: 9, say: String },
  rain: { name: 'Rain', from: 0, to: 1, at: 0 },
  snow: { name: 'Snow', from: 0, to: 1, at: 0 },
  wind: { name: 'Wind', from: 0, to: 1, at: 0.15 },
  celsius: { name: 'Degrees', from: -15, to: 40, step: 1, at: 22, say: (v) => `${v} °C` },
  shutter: { name: 'Shutter', from: 0, to: 1, at: 1 },
  stove: { name: 'Stove', from: 0, to: 1, at: 0 },
  engine: { name: 'Car runs', from: 0, to: 1, at: 0 },
  leak: { name: 'Roof leaks', from: 0, to: 1, at: 0 },
};
const turn = {} as Record<Dial, (value: number) => void>;
/** Hours go by at the pace of a clock, unless somebody turns it. */
let hour = 10;
let open = 1;
for (const id of Object.keys(DIALS) as Dial[]) {
  const row = document.createElement('div');
  row.className = 'dial';
  row.append(DIALS[id].name);
  find('dials').append(row);
  turn[id] = slide(DIALS[id].name, DIALS[id], row, (value) => {
    if (id === 'hour') hour = value;
    else if (id === 'shutter') open = value;
    else room.set({ [id]: value });
  });
}

const DRY = { rain: 0, snow: 0, wind: 0.15, celsius: 22, month: 9, stove: 0, shutter: 1, leak: 0, engine: 0 };
const MOMENTS: Record<string, Partial<Record<Dial, number>>> = {
  'First shutters': { ...DRY, hour: 7.8, shutter: 0 },
  'Half past ten': { ...DRY, hour: 10.5 },
  Noon: { ...DRY, hour: 12.8 },
  'Rain on the roof': { ...DRY, hour: 15, rain: 0.4, month: 10, celsius: 14, leak: 0.5 },
  Cloudburst: { ...DRY, hour: 16, rain: 1, wind: 0.55, celsius: 18, leak: 1 },
  Snow: { ...DRY, hour: 11, snow: 1, month: 12, celsius: -4, stove: 0.7, shutter: 0.3 },
  'Going home': { ...DRY, hour: 18.3 },
  Night: { ...DRY, hour: 22, wind: 0.45, shutter: 0 },
};
for (const [name, values] of Object.entries(MOMENTS)) {
  press(name, () => {
    for (const [id, value] of Object.entries(values) as [Dial, number][]) turn[id](value);
  }, find('moments'));
}

const SWITCHES: Record<string, (on: boolean) => Partial<Around>> = {
  'Tube lights': (on) => ({ tubes: on ? 1 : 0 }),
  Compressor: (on) => ({ compressor: on }),
  'Listening with the rod': (on) => ({ rod: on }),
  Sunday: (on) => ({ day: on ? 6 : 2 }),
};
for (const [name, tell] of Object.entries(SWITCHES)) {
  let on = false;
  const button = press(name, () => {
    on = !on;
    button.classList.toggle('held', on);
    button.setAttribute('aria-pressed', String(on));
    room.set(tell(on));
    if (name === 'Tube lights') foley.light.switch();
  }, find('switches'));
  button.setAttribute('aria-pressed', 'false');
}

function press(text: string, act: () => void, into: HTMLElement): HTMLButtonElement {
  const button = document.createElement('button');
  button.textContent = text;
  // On the way down, as a hand would. A click without a pointer comes from the keyboard.
  button.addEventListener('pointerdown', (event) => { if (event.button === 0) sounding(act); });
  button.addEventListener('click', (event) => { if (event.detail === 0) sounding(act); });
  into.append(button);
  return button;
}

/** The very first press also has to wake the sound. */
function sounding(act: () => void): void {
  if (graph.state === 'running') act();
  else void graph.unlock().then((works) => { if (works) act(); });
}

interface Row {
  name: string;
  slider?: Slider;
  /** `t` is how long the button has been held. */
  act: (value: number, t: number) => void;
  /** Called every frame while the button is held, instead of once. */
  hold?: boolean;
}

const plain = { from: 0, to: 1, at: 0.5 };
/** A slider that picks from a list. */
const list = <T extends string>(names: readonly T[], first: T): Slider => ({
  from: 0, to: names.length - 1, step: 1, at: names.indexOf(first), say: (value) => names[value]!,
});
const LANDS: readonly (DripId | 'water')[] = ['water', 'tin', 'concrete', 'wood', 'engine', 'rag', 'cardboard'];
const VESSELS: readonly VesselId[] = ['engine', 'radiator', 'bucket', 'tin', 'glass', 'kettle'];
const GROUNDS: readonly GroundId[] = ['concrete', 'grit', 'metal', 'wood', 'wet', 'snow'];
/** To and fro, as an arm goes. */
const stroke = (speed: number, t: number): number => speed * Math.abs(Math.sin(t * (2 + 4 * speed))) ** 0.7;

const BOARD: [title: string, rows: Row[]][] = [
  ['Liquids and air', [
    { name: 'A drop on', slider: list(LANDS, 'concrete'), act: (v) => foley.liquid.drip(4.5, LANDS[v]!) },
    { name: 'Splash', slider: plain, act: (v) => foley.liquid.splash(v) },
    { name: 'Pour tea', slider: { ...plain, at: 0.2 }, act: (v, t) => foley.tea.pour(v, Math.min(1, t * v)), hold: true },
    { name: 'Stir tea', slider: { ...plain, at: 0.6 }, act: (v) => foley.tea.stir(v), hold: true },
    { name: 'Pour water into', slider: list(VESSELS, 'radiator'), act: (v, t) => foley.liquid.pour(0.6, Math.min(1, t / 7), VESSELS[v]!), hold: true },
    { name: 'Pour oil', slider: plain, act: (v, t) => foley.liquid.pour(v, Math.min(0.9, t / 9), 'engine', 0.8), hold: true },
    { name: 'Gurgle', slider: plain, act: (v) => foley.liquid.gurgle(v), hold: true },
    { name: 'A hose lets go', slider: { ...plain, at: 0.8 }, act: (v, t) => { if (t < 4 * v) foley.liquid.gush(v * (1 - t / (4 * v))); }, hold: true },
    { name: 'Boil', slider: { ...plain, at: 1 }, act: (v) => foley.liquid.boil(v), hold: true },
    { name: 'Tap', slider: plain, act: (v) => foley.liquid.tap(v), hold: true },
    { name: 'Air leaks', slider: { from: 0.1, to: 6, at: 2, step: 0.1, say: (v) => `${v.toFixed(1)} bar` }, act: (v) => foley.air.hiss(v), hold: true },
    { name: 'Steam', slider: plain, act: (v) => foley.air.steam(v), hold: true },
    { name: 'Air gun', slider: { from: 2, to: 150, at: 80, step: 1, say: (v) => `${v} mm` }, act: (v) => { foley.air.gun(1, v); room.use(1 / 60); }, hold: true },
    { name: 'Breathe', slider: plain, act: (v, t) => { if (t % 3 < 2.5) foley.air.breath(v * Math.sin(((t % 1.5) / 1.5) * Math.PI), t % 3 > 1.5); }, hold: true },
  ]],
  ['Big things', [
    { name: 'Shutter', slider: { from: 0.1, to: 1, at: 0.5 }, act: roll },
    { name: 'Bonnet unlocks', act: () => foley.bonnet.latch() },
    { name: 'Bonnet up', slider: { ...plain, at: 0.4 }, act: (v, t) => foley.bonnet.lift(stroke(v, t)), hold: true },
    { name: 'Stay goes in', act: () => foley.bonnet.stay() },
    { name: 'Bonnet falls from', slider: { ...plain, at: 0.4, say: (v) => `${Math.round(v * 90)} cm` }, act: (v) => bang(v > 0.7, () => foley.bonnet.drop(v)) },
    { name: 'Good car door', slider: plain, act: (v) => foley.carDoor.shut(v, 1) },
    { name: 'Bad car door', slider: plain, act: (v) => foley.carDoor.shut(v, 0) },
    { name: 'Open a car door', slider: { from: 0, to: 1, at: 0.7, say: (v) => (v > 0.5 ? 'good' : 'bad') }, act: (v) => foley.carDoor.open(v) },
    { name: 'Steel door shuts', slider: plain, act: (v) => foley.door.shut(v) },
    { name: 'Steel door opens', act: () => foley.door.open() },
    { name: 'Jack up', slider: plain, act: (v) => foley.jack.pump(v) },
    { name: 'Jack down', slider: plain, act: (v) => foley.jack.down(v), hold: true },
    { name: 'Stove door', slider: plain, act: (v) => foley.stove.door(v) },
    { name: 'A log', act: () => foley.stove.log() },
  ]],
  ['Small things', [
    { name: 'Step on', slider: list(GROUNDS, 'concrete'), act: (v) => foley.step(GROUNDS[v]!) },
    { name: 'Walk on', slider: list(GROUNDS, 'grit'), act: walk, hold: true },
    { name: 'Drawer', slider: { ...plain, at: 0.6 }, act: (v, t) => foley.drawer.slide(stroke(v, t)), hold: true },
    { name: 'Drawer shuts', slider: plain, act: (v) => foley.drawer.shut(v, 0.7) },
    { name: 'Tube light, old', slider: plain, act: (v) => void foley.light.tube(v) },
    { name: 'Switch', act: () => foley.light.switch() },
    { name: 'Chair', slider: { ...plain, at: 0.4 }, act: (v, t) => foley.chair(stroke(v, t), 0.9), hold: true },
    { name: 'Chalk', slider: plain, act: (v, t) => foley.chalk.draw(stroke(v, t)), hold: true },
    { name: 'Chalk taps', act: () => foley.chalk.tap() },
    { name: 'Tear paper', slider: plain, act: (v) => foley.paper.tear(v), hold: true },
    { name: 'Paper snaps', act: () => foley.paper.snap() },
  ]],
];

/** What the whole street hears, sparrows first. */
function bang(loud: boolean, act: () => void): void {
  act();
  if (loud) street.startle();
}

let rolling: { to: number; speed: number } | null = null;
function roll(speed: number): void {
  rolling = { to: open > 0.5 ? 0 : 1, speed };
}

let stepped = 0;
let time = 0;
function walk(ground: number): void {
  if (time < stepped) return;
  stepped = time + 0.52;
  foley.step(GROUNDS[ground]!, 0.5);
}

let held: { button: HTMLButtonElement; since: number; act: (t: number) => void } | null = null;
function letGo(): void {
  held?.button.classList.remove('held');
  held = null;
}
for (const [title, rows] of BOARD) {
  const section = document.createElement('section');
  const head = document.createElement('h2');
  head.textContent = title;
  section.append(head);
  for (const { name, slider, act, hold } of rows) {
    const row = document.createElement('div');
    row.className = 'row';
    section.append(row);
    let value = 0;
    const button = press(name, () => {
      if (hold) held = { button, since: time, act: (t) => act(value, t) };
      else act(value, 0);
    }, row);
    if (hold) {
      button.classList.add('hold');
      button.addEventListener('pointerdown', () => button.classList.add('held'));
      // The one pressed before loses the focus only after this one has been pressed.
      button.addEventListener('blur', () => { if (held?.button === button) letGo(); });
      // Enter and Space repeat by themselves; letting go of them ends it.
      button.addEventListener('keyup', letGo);
    }
    if (slider) slide(name, slider, row, (next) => { value = next; });
  }
  find('board').append(section);
}
for (const event of ['pointerup', 'pointercancel', 'blur'] as const) addEventListener(event, letGo);

const volume = find<HTMLInputElement>('volume');
const setVolume = (): void => {
  graph.volume(Number(volume.value));
  volume.style.setProperty('--fill', `${Number(volume.value) * 100}%`);
};
volume.addEventListener('input', setVolume);
setVolume();
for (const event of ['pointerdown', 'keydown'] as const) addEventListener(event, () => void graph.unlock());
document.addEventListener('visibilitychange', () => graph.pause(document.hidden));

const strip = new Strip(find<HTMLCanvasElement>('strip'));
const loop = new Loop();
installTestApi(loop);
provide({ state: () => ({ sound: graph.state, hour, open, wet: room.wet, pumping: room.pumping, praying: street.praying }) });
/** The shutter hangs behind whoever stands at the bonnet. */
const SHUTTER: Spot = [-0.2, 2.2, 5];
loop.on('sim', (dt) => {
  // Before the first click there is nobody to hear it.
  if (graph.state !== 'running') return;
  time += dt;
  hour += dt / 3600;
  held?.act(time - held.since);
  if (rolling) {
    const { to, speed } = rolling;
    const way = Math.sign(to - open);
    // Hand over hand.
    const pull = 0.25 + 0.75 * Math.abs(Math.sin(time * 3.1));
    const next = open + way * dt * (0.12 + 0.75 * speed) * pull;
    const there = (to - next) * way <= 0;
    turn.shutter(there ? to : next);
    foley.shutter.move(open, SHUTTER);
    if (there) {
      if (to === 1) foley.shutter.stop(speed, SHUTTER);
      else bang(speed > 0.6, () => foley.shutter.land(speed, [SHUTTER[0], 0.1, SHUTTER[2]]));
      rolling = null;
    }
  }
  room.set({ hour, shutter: open });
  room.tick(dt, ear);
  street.tick(dt);
});
loop.on('render', (dt) => strip.draw(graph.tap, dt, 0));
loop.start();
