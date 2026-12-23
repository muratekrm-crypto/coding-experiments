/** Bench page for the sound of hands: a button and a slider for every event, and a bolt to pull on. */
import { Loop } from '../app/loop.ts';
import { AudioGraph } from '../audio/graph.ts';
import type { Spot } from '../audio/graph.ts';
import { Foley, STRIPPED, crackLead } from '../audio/foley.ts';
import type { MaterialId, SurfaceId } from '../audio/foley.ts';
import { Strip } from './engine-strip.ts';

const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no #${id}`);
  return element as T;
};

/** Leaning over an engine, the tray to the right. */
const EAR: Spot = [0, 1.35, 0.6];
const BOLT: Spot = [-0.05, 0.85, 0];
const TRAY: Spot = [0.45, 0.8, 0.15];

const graph = new AudioGraph();
const foley = new Foley(graph);
graph.listen(EAR, [0, -0.55, -0.83], [0, 0.83, -0.55]);
graph.place('shop');
foley.at(BOLT);

const SIZES = [10, 13, 17, 19, 24] as const;
let size = 13;
for (const mm of SIZES) {
  const label = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'size', checked: mm === size });
  input.addEventListener('change', () => { size = mm; });
  const text = document.createElement('span');
  text.textContent = String(mm);
  label.append(input, text);
  find('sizes').append(label);
}

/** Runs every frame until it says that it is over. */
type Task = (dt: number) => boolean;
let tasks: Task[] = [];

/** Things that happen one after the other, in seconds from now. */
function story(...steps: [at: number, act: () => void][]): void {
  let time = 0;
  let next = 0;
  tasks.push((dt) => {
    time += dt;
    while (next < steps.length && steps[next]![0] <= time) steps[next++]![1]();
    return next >= steps.length;
  });
}

/** Pulls from one torque to another. */
function pull(from: number, to: number, seconds: number, then: () => void): void {
  let time = 0;
  const mm = size;
  tasks.push((dt) => {
    time = Math.min(seconds, time + dt);
    foley.bolt.creak(from + ((to - from) * time) / seconds, mm);
    if (time < seconds) return false;
    then();
    return true;
  });
}

let lying = 0;
function loosen(tight: number): void {
  const mm = size;
  foley.spanner.fit(mm);
  // The crack comes a moment after its first tick, so the tick comes that much earlier.
  story([0.3, () => pull(0, tight, 0.35 + 0.45 * tight - crackLead(tight), () => {
    foley.bolt.crack(mm, tight);
    let out = 0;
    story([0.13, () => { out = foley.bolt.spin(mm, 6); story([out + 0.12, () => {
      foley.bolt.tray(mm, lying / 12, TRAY);
      lying = Math.min(12, lying + 1);
    }]); }]);
  })]);
}

function fasten(torque: number): void {
  const mm = size;
  const run = foley.bolt.spin(mm, 6);
  story([run, () => foley.bolt.seat(mm)], [run + 0.35, () => foley.spanner.fit(mm)], [run + 0.6, () => {
    pull(0.15, torque, 0.3 + torque * 0.75, () => { if (torque >= STRIPPED) foley.bolt.strip(mm); });
  }]);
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

const stories = find('stories');
press('Undo it', () => loosen(1), stories);
press('Undo a rusty one', () => loosen(1.4), stories);
press('Do it up', () => fasten(1), stories);
press('Do it up until it strips', () => fasten(STRIPPED), stories);
press('Six in a row', () => {
  for (let k = 0; k < 6; k++) {
    story([k * 0.24, () => foley.bolt.crack(size, 0.8 + 0.1 * (k % 3), [BOLT[0] + 0.08 * (k - 3), BOLT[1], BOLT[2]])],
      [0.55 + k * 0.24, () => foley.bolt.tray(size, k / 12, TRAY)]);
  }
}, stories);

const wrench = find<HTMLInputElement>('pull');
let gone = false;
wrench.addEventListener('input', () => {
  const torque = Number(wrench.value);
  if (torque >= STRIPPED && !gone) {
    gone = true;
    sounding(() => foley.bolt.strip(size));
  }
});
wrench.addEventListener('pointerdown', () => sounding(() => foley.spanner.fit(size)));
wrench.addEventListener('change', () => {
  wrench.value = '0';
  gone = false;
});

interface Row {
  name: string;
  /** Lowest, highest, step and first value of the slider, and how to say it. */
  slider?: { from: number; to: number; step?: number; at: number; say?: (value: number) => string };
  act: (value: number) => void;
  /** Called every frame while the button is held, instead of once. */
  hold?: boolean;
}

const percent = (value: number): string => String(Math.round(value * 100));
const metres = (value: number): string => `${Math.round(value * 100)} cm`;
const plain = { from: 0, to: 1, at: 0.5 };
const pace = { from: 0.02, to: 1, at: 0.5 };
/** A slider that picks from a list. */
const list = <T extends string>(names: readonly T[], first: T) => ({
  from: 0, to: names.length - 1, step: 1, at: names.indexOf(first), say: (value: number) => names[value]!,
});
const MATERIALS: readonly MaterialId[] = ['iron', 'steel', 'brass', 'aluminium', 'sheet', 'enamel', 'glass', 'plastic', 'wood', 'concrete', 'rubber'];
const SURFACES: readonly SurfaceId[] = ['cloth', 'bench', 'floor', 'tray', 'engine', 'car'];
const THINGS: readonly [name: string, material: MaterialId, length: number][] = [
  ['spanner', 'steel', 0.2], ['screw', 'steel', 0.04], ['pump', 'iron', 0.2], ['cover', 'sheet', 0.3], ['lid', 'plastic', 0.1],
  ['mallet', 'wood', 0.25], ['hose', 'rubber', 0.25], ['jar', 'glass', 0.09],
];

const BOARD: [title: string, rows: Row[]][] = [
  ['Bolt, with the spanner chosen above', [
    { name: 'Crack', slider: { from: 0, to: 1.4, at: 1 }, act: (v) => foley.bolt.crack(size, v) },
    { name: 'Creak', slider: { from: 0, to: 1.4, at: 0.8 }, act: (v) => foley.bolt.creak(v, size, 0.6), hold: true },
    { name: 'Spin', slider: { from: 1, to: 14, step: 1, at: 6, say: (v) => `${v} turns` }, act: (v) => foley.bolt.spin(size, v) },
    { name: 'Into the tray', slider: { from: 0, to: 20, step: 1, at: 0, say: (v) => `${v} in it` }, act: (v) => foley.bolt.tray(size, v / 20, TRAY) },
    { name: 'Seat', act: () => foley.bolt.seat(size) },
    { name: 'Strip the thread', act: () => foley.bolt.strip(size) },
    { name: 'Spanner on', act: () => foley.spanner.fit(size) },
    { name: 'Spanner slips', act: () => foley.spanner.slip(size) },
    { name: 'Ratchet', slider: { ...plain, at: 0.4 }, act: ratchet, hold: true },
  ]],
  ['Parts', [
    { name: 'Stuck part', slider: { from: 0.05, to: 0.6, at: 0.25, say: metres }, act: (v) => foley.part.stick(v, 'aluminium') },
    { name: 'Part comes off', slider: { from: 0.05, to: 0.6, at: 0.25, say: metres }, act: (v) => foley.part.pop(v, 'aluminium') },
    { name: 'Steel part off', slider: { from: 0.05, to: 0.6, at: 0.15, say: metres }, act: (v) => foley.part.pop(v, 'steel') },
    { name: 'Lay it on', slider: list(SURFACES, 'cloth'), act: (v) => foley.part.set(SURFACES[v]!, 0.22, 'aluminium') },
    { name: 'Hand against', slider: list(MATERIALS, 'iron'), act: (v) => foley.knock(MATERIALS[v]!, 0.6) },
    { name: 'Drop on concrete', slider: list(THINGS.map(([name]) => name), 'spanner'), act: (v) => foley.drop(THINGS[v]![1], THINGS[v]![2], 'floor') },
    { name: 'Drop a spanner on', slider: list(SURFACES, 'bench'), act: (v) => foley.drop('steel', 0.2, SURFACES[v]!) },
    { name: 'Glass of tea', act: () => foley.tea.set() },
    { name: 'Stir it', slider: { from: 1, to: 6, step: 1, at: 3, say: (v) => `${v} rounds` }, act: (v) => foley.tea.spoon(v) },
  ]],
  ['Rag, tape, wire, rubber', [
    { name: 'Wipe paint', slider: pace, act: (v) => foley.wipe(stroke(v), 'paint'), hold: true },
    { name: 'Wipe grease', slider: pace, act: (v) => foley.wipe(stroke(v), 'grease'), hold: true },
    { name: 'Cloth', slider: plain, act: (v) => foley.cloth(v) },
    { name: 'Pull tape', slider: pace, act: (v) => foley.tape.pull(v), hold: true },
    { name: 'Press tape', act: () => foley.tape.press() },
    { name: 'Twist wire', slider: plain, act: (v) => foley.wire.twist(v) },
    { name: 'Scrape a gasket', slider: pace, act: (v) => foley.scrape(stroke(v)), hold: true },
    { name: 'Walk a belt on', slider: pace, act: (v) => foley.belt(v), hold: true },
    { name: 'Twist a hose', slider: { ...plain, at: 0.6 }, act: (v) => foley.hose(stroke(0.6), v), hold: true },
  ]],
];

let clock = 0;
/** To and fro, as an arm goes. */
function stroke(speed: number): number {
  return speed * Math.abs(Math.sin(clock * (2.5 + 5 * speed))) ** 0.7;
}

let tooth = 0;
function ratchet(speed: number): void {
  if (clock < tooth) return;
  tooth = clock + 0.2 - 0.155 * speed;
  foley.ratchet.click(speed);
}

let held: { button: HTMLButtonElement; act: () => void } | null = null;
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
    let value = slider?.at ?? 0;
    const button = press(name, () => {
      if (hold) held = { button, act: () => act(value) };
      else act(value);
    }, row);
    if (hold) {
      button.classList.add('hold');
      button.addEventListener('pointerdown', () => button.classList.add('held'));
      // The one pressed before loses the focus only after this one has been pressed.
      button.addEventListener('blur', () => { if (held?.button === button) letGo(); });
      // Enter and Space repeat by themselves; letting go of them ends it.
      button.addEventListener('keyup', letGo);
    }
    if (!slider) continue;
    const input = document.createElement('input');
    const output = document.createElement('output');
    const { from, to, at, say = percent, step = 0.01 } = slider;
    Object.assign(input, { type: 'range', min: from, max: to, step, value: at });
    input.setAttribute('aria-label', name);
    const show = () => {
      value = Number(input.value);
      output.textContent = say(value);
      input.style.setProperty('--fill', `${((value - from) / (to - from)) * 100}%`);
    };
    input.addEventListener('input', show);
    // Sounds again when the slider comes to rest, so that settings are quick to compare.
    if (!hold) input.addEventListener('change', () => sounding(() => act(value)));
    row.append(input, output);
    show();
  }
  find('board').append(section);
}
for (const event of ['pointerup', 'pointercancel', 'blur'] as const) addEventListener(event, letGo);

const KINDS: Record<string, (speed: number) => void> = {
  'a rag on paint': (v) => foley.wipe(v, 'paint'),
  'a rag on grease': (v) => foley.wipe(v, 'grease'),
  'a rag on glass': (v) => foley.wipe(v, 'glass'),
  'a rag on cast iron': (v) => foley.wipe(v, 'iron'),
  'a scraper on a gasket': (v) => foley.scrape(v),
  'a belt over a pulley': (v) => foley.belt(v),
  'tape from the roll': (v) => foley.tape.pull(v),
  cardboard: (v) => foley.cardboard(v),
  'a rubber hose': (v) => foley.hose(v),
};
const kind = find<HTMLSelectElement>('kind');
kind.append(...Object.keys(KINDS).map((name) => new Option(name)));
const pad = find('pad');
let rubbing = false;
let way = 0;
let hurry = 0;
pad.addEventListener('pointerdown', (event) => {
  pad.setPointerCapture(event.pointerId);
  pad.classList.add('held');
  sounding(() => { rubbing = true; });
});
pad.addEventListener('pointermove', (event) => { way += Math.hypot(event.movementX, event.movementY); });
for (const event of ['pointerup', 'pointercancel'] as const) pad.addEventListener(event, () => {
  rubbing = false;
  pad.classList.remove('held');
});

const volume = find<HTMLInputElement>('volume');
const setVolume = () => {
  graph.volume(Number(volume.value));
  volume.style.setProperty('--fill', `${Number(volume.value) * 100}%`);
};
volume.addEventListener('input', setVolume);
setVolume();
for (const event of ['pointerdown', 'keydown'] as const) addEventListener(event, () => void graph.unlock());
document.addEventListener('visibilitychange', () => graph.pause(document.hidden));

const strip = new Strip(find<HTMLCanvasElement>('strip'));
const loop = new Loop();
/** Pixels per second of a fast hand. */
const FAST = 2600;
loop.on('sim', (dt) => {
  clock += dt;
  const now = tasks;
  tasks = [];
  tasks = [...now.filter((task) => !task(dt)), ...tasks];
  held?.act();
  const torque = Number(wrench.value);
  if (torque > 0 && !gone) foley.bolt.creak(torque, size);
  hurry += (way / Math.max(dt, 0.001) / FAST - hurry) * Math.min(1, dt * 25);
  way = 0;
  if (rubbing) KINDS[kind.value]!(Math.min(1.2, hurry));
});
loop.on('render', (dt) => strip.draw(graph.tap, dt, 0));
loop.start();
