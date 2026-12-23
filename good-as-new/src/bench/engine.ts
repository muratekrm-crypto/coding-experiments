/** Bench page for the engine and belt voices: one car, every knob, nothing recorded. */
import { Loop } from '../app/loop.ts';
import { CHARACTERS } from '../audio/dsp/engine.ts';
import type { CharacterId } from '../audio/dsp/engine.ts';
import { AudioGraph } from '../audio/graph.ts';
import { Drive, parked } from '../../tools/audio/drive.ts';
import { CAR, EARS } from '../../tools/audio/mix.ts';
import type { EarId } from '../../tools/audio/mix.ts';
import { EnginePicture } from './engine-picture.ts';
import { Strip } from './engine-strip.ts';

const EAR_NAMES: Record<EarId, string> = { bonnet: 'At the open bonnet', seat: 'In the driver’s seat', behind: 'Behind the car' };
/** Seconds the starter is held before giving up. */
const PATIENCE = 6;
/** Seconds a wet belt takes to dry. */
const DRYING = 7;

const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no #${id}`);
  return element as T;
};

/** A slider that shows its value. */
class Knob {
  readonly #input: HTMLInputElement;
  readonly #first: string;
  onChange: (() => void) | null = null;

  constructor(id: string) {
    this.#input = find<HTMLInputElement>(id);
    this.#first = this.#input.value;
    this.#input.addEventListener('input', () => this.#show());
    this.#show();
  }

  get value(): number {
    return Number(this.#input.value);
  }

  set(value: number): void {
    this.#input.value = String(value);
    this.#show();
  }

  reset(): void {
    this.set(Number(this.#first));
  }

  #show(): void {
    const { max, dataset } = this.#input;
    const output = this.#input.parentElement?.querySelector('output');
    if (output) output.textContent = dataset.unit ? `${this.value}${dataset.unit}` : String(Math.round(this.value * 100));
    this.#input.style.setProperty('--fill', `${(this.value / Number(max)) * 100}%`);
    this.onChange?.();
  }
}

/** A row of choices built from radio buttons or tick boxes. */
function choices(id: string, type: 'radio' | 'checkbox', names: Record<string, string>, first: string | null, pick: (key: string, on: boolean) => void): HTMLInputElement[] {
  const field = find(id);
  return Object.entries(names).map(([key, name]) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    const text = document.createElement('span');
    input.type = type;
    input.name = id;
    input.checked = key === first;
    input.addEventListener('change', () => pick(key, input.checked));
    text.textContent = name;
    label.append(input, text);
    field.append(label);
    return input;
  });
}

const graph = new AudioGraph();
const engine = graph.voice('engine', { spots: CAR });
const belt = graph.voice('squeal', { spots: CAR });

const drive = new Drive();
const car = parked();
const knob = {
  volume: new Knob('volume'), pedal: new Knob('pedal'), hill: new Knob('hill'), heat: new Knob('heat'), pops: new Knob('pops'),
  spark: new Knob('spark'), gap: new Knob('gap'), hole: new Knob('hole'), lash: new Knob('lash'), dry: new Knob('dry'), flat: new Knob('flat'),
  slip: new Knob('slip'), pull: new Knob('pull'), rough: new Knob('rough'),
};
let cranking = 0;
let foot = false;
let blip = 0;
let wet = 0;

function listenFrom(id: EarId): void {
  const { at, ahead, place } = EARS[id];
  graph.listen(at, ahead);
  graph.place(place);
}

choices('ears', 'radio', EAR_NAMES, 'bonnet', (id) => listenFrom(id as EarId));
choices('cars', 'radio', Object.fromEntries(Object.entries(CHARACTERS).map(([id, { label }]) => [id, label])), car.character, (id) => {
  car.character = id as CharacterId;
  knob.pops.set(CHARACTERS[car.character].pops);
});
const dead = choices('dead', 'checkbox', { 0: '1', 1: '2', 2: '3', 3: '4' }, null, (key, on) => {
  car.push[Number(key)] = on ? 0 : 1;
});
listenFrom('bonnet');
knob.volume.onChange = () => graph.volume(knob.volume.value);
knob.volume.onChange();

const keyButton = find<HTMLButtonElement>('key');
function turnKey(): void {
  if (car.on) {
    car.on = false;
    cranking = 0;
  } else {
    car.on = true;
    cranking = PATIENCE;
  }
}
keyButton.addEventListener('click', turnKey);
find('blip').addEventListener('click', () => { blip = 0.24; });
find('spray').addEventListener('click', () => { wet = 1; });
find('healthy').addEventListener('click', () => {
  for (const name of ['spark', 'gap', 'hole', 'lash', 'dry', 'flat', 'slip', 'pull', 'rough'] as const) knob[name].reset();
  for (const box of dead) box.checked = false;
  car.push.fill(1);
  wet = 0;
});

// Browsers allow sound only from inside a click or key press, whichever comes first.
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

const picture = new EnginePicture(find<HTMLCanvasElement>('engine'));
const strip = new Strip(find<HTMLCanvasElement>('strip'));
const loop = new Loop();

loop.on('sim', (dt) => {
  cranking = Math.max(0, cranking - dt);
  blip = Math.max(0, blip - dt);
  wet = Math.max(0, wet - dt / DRYING);
  if (drive.running) cranking = 0;
  if (cranking === 0 && drive.rpm < 1) car.on = false;
  car.key = cranking > 0;
  car.pedal = Math.max(knob.pedal.value, foot || blip > 0 ? 0.75 : 0);
  car.hill = knob.hill.value;
  car.spark = knob.spark.value;
  car.heat = knob.heat.value;
  // At half its strength it still turns the engine, only so slowly that nothing catches.
  car.battery = 1 - 0.75 * knob.flat.value;
  const now = drive.tick(dt, car);
  // What is set now is heard a moment later, so the crank is sent from where it will be by then.
  const crank = (drive.crank + (drive.rpm / 60) * graph.latency) % 2;
  engine.set({
    ...now,
    crank,
    gap: [0, 0, knob.gap.value, 0],
    hole: knob.hole.value,
    lash: [0, 0, 0, knob.lash.value, 0, 0, 0, 0],
    oil: Math.min(now.oil ?? 1, 1 - knob.dry.value),
    pops: knob.pops.value,
  });
  belt.set({ rpm: drive.rpm, crank, slip: knob.slip.value, load: knob.pull.value, rough: knob.rough.value, wet });
  const label = car.on ? 'Stop' : 'Start';
  if (keyButton.textContent !== label) keyButton.textContent = label;
  keyButton.classList.toggle('running', car.on);
});

loop.on('render', (dt) => {
  picture.draw({
    rpm: drive.rpm, crank: drive.crank, push: car.push, burning: drive.burning, gap: knob.gap.value, hole: knob.hole.value,
    slip: knob.slip.value, wet, starter: car.key,
  }, dt);
  strip.draw(graph.tap, dt, drive.rpm);
});
loop.start();
