/**
 * Bench page for everything that can be wrong with a machine, in the air and at the end of a rod.
 * A real car of the simulation runs behind it. The page tells it what to break and listens, no more.
 */
import { Loop } from '../app/loop.ts';
import { AudioGraph } from '../audio/graph.ts';
import type { PlaceId, Spot } from '../audio/graph.ts';
import { Machine } from '../audio/machine.ts';
import { Rod } from '../audio/rod.ts';
import { drive, signals, stepCar } from '../sim/index.ts';
import type { CarRun, NodeId, NoiseKind, Signals } from '../sim/index.ts';
import { installTestApi, provide } from '../test/api.ts';
import { BROKEN, KINDS, brokenCar } from '../../tools/audio/scenes-noises.ts';
import { Strip } from './engine-strip.ts';
import { Plate, TOUCHABLE } from './noises-plate.ts';

const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no #${id}`);
  return element as T;
};

const FAULTS: Record<string, string> = {
  healthy: 'Nothing',
  tappet_loose: 'Tappet has come loose', manifold_leak: 'Manifold gasket has burnt', lead_cracked: 'Plug lead is cracked, and wet',
  pump_bearing: 'Water pump bearing is worn', alt_bearing: 'Alternator bearing is dry', belt_slack: 'Belt is slack',
  clamp_dirty: 'Battery clamps are green', plug_fouled: 'A plug is fouled', hose_split: 'Hose has split', cap_weak: 'Radiator cap is weak',
};
/** The simulation has these kinds on its list, but no system that makes them yet. */
const TO_COME: Partial<Record<NoiseKind, string>> = {
  knock: 'Knock, deep in the engine', rattle: 'Rattle of a loose shield', scrape: 'Scrape of the fan', clunk: 'Clunk of a broken mount',
  hum: 'Hum of a wheel, speeding up', whine: 'Whine of a belt too tight', pop: 'Pops in the exhaust',
};
/** Seconds after which what comes and goes begins again. */
const ROUND = 6;

const EARS: Record<string, { name: string; at: Spot; ahead: Spot; place: PlaceId }> = {
  bonnet: { name: 'At the open bonnet', at: [0.15, 1.62, -2.2], ahead: [0, 0, 1], place: 'shop' },
  behind: { name: 'Behind the car', at: [0.9, 1.62, 3.75], ahead: [0, 0, -1], place: 'outside' },
  seat: { name: 'In the driver’s seat', at: [-0.35, 1.15, 0.4], ahead: [0, 0, -1], place: 'cabin' },
};
const STEP = 1 / 120;

const graph = new AudioGraph();
let car: CarRun = brokenCar(null, 'cold').run;
const machine = new Machine(graph, car, { character: 'saloon' });
const rod = new Rod(graph, car);
machine.stand([0, 0, 0]);

let fault = 'healthy';
let warm = false;
let bend: (s: Signals, t: number) => Signals = (s) => s;
let since = 0;
let left = 0;
let blip = 0;
let foot = false;
let ear = EARS['bonnet']!;
let now: Signals = signals(car);

function bringIn(): void {
  since = 0;
  car = brokenCar(fault in BROKEN ? fault : null, warm ? 'warm' : 'cold').run;
  bend = fault in TO_COME ? KINDS[fault as NoiseKind].bend! : (s) => s;
}

function choices(id: string, name: string, names: Record<string, string>, first: string, pick: (key: string) => void): void {
  for (const [key, text] of Object.entries(names)) {
    const label = document.createElement('label');
    const input = Object.assign(document.createElement('input'), { type: 'radio', name, value: key, checked: key === first });
    input.addEventListener('change', () => pick(key));
    const span = document.createElement('span');
    span.textContent = text;
    label.append(input, span);
    find(id).append(label);
  }
}

const pickFault = (key: string): void => {
  fault = key;
  bringIn();
};
choices('faults', 'fault', FAULTS, fault, pickFault);
choices('coming', 'fault', TO_COME as Record<string, string>, fault, pickFault);
choices('warmth', 'warmth', { cold: 'Cold', warm: 'Warm' }, 'cold', (key) => {
  warm = key === 'warm';
  bringIn();
});
choices('ears', 'ears', Object.fromEntries(Object.entries(EARS).map(([key, { name }]) => [key, name])), 'bonnet', (key) => {
  ear = EARS[key]!;
  graph.listen(ear.at, ear.ahead);
  graph.place(ear.place);
});
graph.listen(ear.at, ear.ahead);
graph.place(ear.place);

function slider(id: string, change: (value: number) => void): HTMLInputElement {
  const input = find<HTMLInputElement>(id);
  const show = (): void => {
    input.style.setProperty('--fill', `${(Number(input.value) / Number(input.max)) * 100}%`);
    change(Number(input.value));
  };
  input.addEventListener('input', show);
  show();
  return input;
}
slider('volume', (value) => graph.volume(value));
const revs = slider('revs', (value) => {
  find('revs-say').textContent = value < 900 ? 'idle' : `${value} turns`;
});

const key = find<HTMLButtonElement>('key');
function turnKey(): void {
  const { wheel, controls } = car.live;
  if (car.live.running || controls.key === 'start') Object.assign(wheel, { wish: 'stop' });
  else {
    controls.key = 'off';
    Object.assign(wheel, { wish: 'start', time: 0, tries: 0, foot: 0 });
  }
}
key.addEventListener('click', turnKey);
find('blip').addEventListener('click', () => { blip = 0.35; });
find('spray').addEventListener('click', () => {
  for (const region of ['plugs', 'belt']) car.car.grime[region]!.wet = 1;
});
const lights = find<HTMLInputElement>('lights');
const answer = find<HTMLInputElement>('answer');

// ---- The rod

const plate = new Plate(find<HTMLCanvasElement>('plate'));
const board = find<HTMLCanvasElement>('plate');
let held = false;

function touch(node: NodeId | null): void {
  if (node === null) rod.lift();
  else rod.touch(node);
  say();
}
board.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  held = true;
  board.setPointerCapture(event.pointerId);
  touch(plate.point(event.clientX, event.clientY));
});
board.addEventListener('pointermove', (event) => {
  // Once it stands somewhere it stays there, and the hand is free, until the button is pressed again.
  if (!held && rod.at !== null) return;
  const node = plate.point(event.clientX, event.clientY);
  if (held && node !== rod.at) touch(node);
});
for (const over of ['pointerup', 'pointercancel'] as const) board.addEventListener(over, () => { held = false; });
board.addEventListener('pointerleave', () => plate.leave());
board.addEventListener('keydown', (event) => {
  const way = event.code === 'ArrowRight' ? 1 : event.code === 'ArrowLeft' ? -1 : 0;
  if (event.code === 'Escape') touch(null);
  if (way === 0) return;
  event.preventDefault();
  const at = TOUCHABLE.findIndex(({ node }) => node === rod.at);
  const { node } = TOUCHABLE[(Math.max(at, way > 0 ? -1 : 0) + way + TOUCHABLE.length) % TOUCHABLE.length]!;
  plate.put(node);
  touch(node);
});

function say(): void {
  const label = TOUCHABLE.find(({ node }) => node === rod.at)?.label;
  find('where').textContent = label ? `The rod stands on the ${label}.` : 'The rod is in your hand. Press on a part to hold it there, drag to feel your way.';
}

/** Where the loudest thing that isn't normal can be heard, by the simulation. */
function told(): ReadonlyMap<NodeId, number> | null {
  if (!answer.checked) return null;
  const loudest = now.noises.filter(({ loud }) => loud > 0.12).sort((a, b) => b.loud - a.loud)[0];
  return loudest ? car.plan.reach.get(loudest.at) ?? null : null;
}

for (const event of ['pointerdown', 'keydown'] as const) addEventListener(event, () => void graph.unlock());
addEventListener('keydown', (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === 'KeyS') turnKey();
  if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    foot = true;
  }
});
addEventListener('keyup', ({ code }) => { if (code === 'Space') foot = false; });
addEventListener('blur', () => { foot = false; });
document.addEventListener('visibilitychange', () => graph.pause(document.hidden));

const strip = new Strip(find<HTMLCanvasElement>('strip'));
const loop = new Loop();
installTestApi(loop);
loop.on('sim', (dt) => {
  blip = Math.max(0, blip - dt);
  since = (since + dt) % ROUND;
  const { wheel, controls } = car.live;
  controls.lights = lights.checked;
  if (car.live.running && wheel.wish !== 'stop') {
    const aim = foot || blip > 0 ? 3000 : Number(revs.value);
    Object.assign(wheel, aim < 900 ? { wish: 'idle' } : { wish: 'rev', aim });
  }
  left = Math.min(left + dt, 0.1);
  for (; left >= STEP; left -= STEP) {
    drive(car, STEP);
    stepCar(car, STEP);
  }
  now = bend(signals(car), since);
  machine.hear(now, ear.at);
  rod.hear(now);
  const label = car.live.running || car.live.controls.key === 'start' ? 'Switch off' : 'Start';
  if (key.textContent !== label) key.textContent = label;
});
loop.on('render', (dt) => {
  plate.draw({ rpm: now.rpm, crank: now.crank, belt: now.belt.turns, touching: rod.at, answer: told() });
  find('rpm').textContent = String(Math.round(now.rpm / 10) * 10);
  strip.draw(graph.tap, dt, 0);
});
provide({
  state: () => ({ fault, warm, rpm: now.rpm, rod: rod.at, sound: graph.state, noises: now.noises.map(({ id, loud }) => ({ id, loud })) }),
  send: (command) => {
    const { pick, stand } = command as { pick?: string; stand?: NodeId };
    if (pick) document.querySelector<HTMLInputElement>(`input[name=fault][value=${pick}]`)?.click();
    if (stand) {
      plate.put(stand);
      touch(stand);
    }
  },
});
say();
loop.start();
