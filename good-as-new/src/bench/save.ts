/**
 * Bench page for saving: a running Keklik, a spanner that takes three seconds for a bolt, and plain
 * buttons for everything `src/app/save.ts` can do. Close the page or load it again at any moment:
 * it goes on there. `?seed=5` is another car, `?weeks=4` a whole town with four weeks behind it.
 */
import { Loop } from '../app/loop.ts';
import { Saves } from '../app/save.ts';
import type { Entry, Notice, Slot } from '../app/save.ts';
import { cars } from '../content/cars/index.ts';
import { createGame, loadGame, runFor, signals } from '../sim/index.ts';
import type { CarRun, Game } from '../sim/index.ts';
import { installTestApi, provide, whenReady } from '../test/api.ts';

const CAR = 'car';
const BOLT = 'alt_arm';
/** Seconds a hand takes for this bolt. */
const PULL = 3;
/** How long the paper strip is, in points, and how many of them a second gives. */
const STRIP = 320;
const PER_SECOND = 40;
const query = new URLSearchParams(location.search);
const TAU = Math.PI * 2;

const INK = '#24303f';
const PAINT = { block: '#4b6a5b', head: '#8f9799', wheel: '#2e6a8e', alternator: '#a9abaa', belt: '#252423', steel: '#7f878b', brass: '#b9903f', red: '#c4412e' };

const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`The page has no #${id}`);
  return element as T;
};

/** A hand in the middle of something. Only when it is done does the game hear of it. */
interface Pull {
  from: number;
  to: number;
  done: number;
}

let game: Game | null = null;
let run: CarRun | null = null;
let pull: Pull | null = null;
let strip: number[] = [];
let sinceDot = 0;
/** Turns of the crank since the beginning. The rules only count to two, and wheels of other sizes would jump. */
let turns = 0;

function become(next: Game): void {
  game = next;
  run = runFor(next.state.cars[CAR]!, cars);
}

/** Money comes with another part of the rules, and then the state has it. */
const money = () => (game?.state as { money?: number } | undefined)?.money ?? 0;

const canvas = find<HTMLCanvasElement>('picture');
const small = document.createElement('canvas');
[small.width, small.height] = [248, 156];

const saves = new Saves({
  take: () => game?.save() ?? null,
  give: (state) => become(loadGame(cars, state)),
  glance: () => ({ ...game!.state.clock, money: money() }),
  picture() {
    draw();
    small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
    return small.toDataURL('image/webp', 0.7);
  },
});

saves.registerView('hand', () => pull, (kept) => {
  pull = (kept ?? null) as Pull | null;
});
saves.registerView('strip', () => ({ strip, sinceDot, turns }), (kept) => {
  ({ strip, sinceDot, turns } = (kept ?? { strip: [], sinceDot: 0, turns: 0 }) as { strip: number[]; sinceDot: number; turns: number });
});
saves.watch(document, window);

/** Twelve more cars, and as much in every log as busy weeks leave there. */
function grow(town: Game, weeks: number): void {
  if (weeks === 0) return;
  const ids = Array.from({ length: 12 }, (_, i) => `car_${i}`);
  for (const id of ids) town.dispatch({ type: 'car.arrive', car: { id, model: 'keklik', owner: `owner of ${id}` } });
  const bolts = Object.keys(cars.cars['keklik']!.bolts);
  for (const car of [CAR, ...ids]) {
    for (let i = 0; i < weeks * 80; i++) {
      town.dispatch({ type: 'bolt.turn', car, by: i % 3 === 0 ? 'zeyno' : 'you', bolt: bolts[(i * 7) % bolts.length]!, to: 0.9 + (i % 97) / 1000 });
    }
    town.dispatch({ type: 'car.age', car, days: weeks * 5, driver: 'fikret', weather: [{ day: 18, night: 8, rain: 0.3 }] });
  }
}

function fresh(): void {
  const next = createGame(cars, Number(query.get('seed') ?? 3));
  next.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'hayri', odo: 84_000 } });
  next.dispatch({ type: 'car.break', car: CAR, cause: 'belt_slack' });
  next.dispatch({ type: 'car.wake', car: CAR, awake: true });
  grow(next, Number(query.get('weeks') ?? 0));
  become(next);
  saves.begin();
}

const running = () => run !== null && signals(run).rpm > 400;

function wish(what: 'start' | 'stop' | 'rev' | 'idle', aim = 0): void {
  game?.dispatch({ type: 'car.wish', car: CAR, by: 'you', wish: what, aim });
  saves.autosave();
}

function takeSpanner(): void {
  if (game === null || pull !== null) return;
  const from = game.state.cars[CAR]!.bolts[BOLT]!.turn;
  pull = { from, to: from > 0.5 ? 0 : 1, done: 0 };
}

function live(dt: number): void {
  if (game === null || run === null) return;
  const before = signals(run).crank;
  game.tick(dt);
  turns += (signals(run).crank - before + 2) % 2;
  for (sinceDot += dt * PER_SECOND; sinceDot >= 1; sinceDot--) strip.push(Math.round(signals(run).rpm));
  strip = strip.slice(-STRIP);
  if (pull !== null) {
    pull.done += dt / PULL;
    if (pull.done >= 1) {
      const { to } = pull;
      pull = null;
      game.dispatch({ type: 'bolt.turn', car: CAR, by: 'you', bolt: BOLT, to });
      saves.autosave();
    }
  }
  game.drain();
}

// ---------------------------------------------------------------------------------------------
// The picture
// ---------------------------------------------------------------------------------------------

const ease = (t: number) => t * t * (3 - 2 * t);
/** How far the bolt is in, also in the middle of a pull. */
const boltNow = () => (pull === null ? game!.state.cars[CAR]!.bolts[BOLT]!.turn : pull.from + (pull.to - pull.from) * ease(pull.done));

type Spot = readonly [number, number];

function wheel(pen: CanvasRenderingContext2D, [x, y]: Spot, radius: number, angle: number, colour: string, holes: number): void {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  const disc = (r: number, fill: string) => {
    pen.beginPath();
    pen.arc(0, 0, r, 0, TAU);
    pen.fillStyle = fill;
    pen.fill();
    pen.stroke();
  };
  disc(radius, colour);
  for (let i = 0; i < holes; i++) {
    pen.save();
    pen.rotate((i / holes) * TAU);
    pen.beginPath();
    pen.ellipse(radius * 0.6, 0, radius * 0.17, radius * 0.24, 0, 0, TAU);
    pen.fillStyle = INK;
    pen.fill();
    pen.restore();
  }
  disc(radius * 0.26, PAINT.steel);
  // One mark of paint, so that turning can be seen.
  pen.beginPath();
  pen.arc(0, 0, radius * 0.86, -0.16, 0.16);
  pen.lineWidth = radius * 0.12;
  pen.strokeStyle = PAINT.red;
  pen.stroke();
  pen.restore();
}

/** Closed line round wheels that turn the same way: along the outer tangents. */
function belt(pen: CanvasRenderingContext2D, wheels: readonly { at: Spot; r: number }[]): void {
  pen.beginPath();
  wheels.forEach(({ at: [x, y], r }, i) => {
    const before = wheels[(i + wheels.length - 1) % wheels.length]!;
    const after = wheels[(i + 1) % wheels.length]!;
    const leaves = (a: { at: Spot; r: number }, b: { at: Spot; r: number }) => {
      const [dx, dy] = [b.at[0] - a.at[0], b.at[1] - a.at[1]];
      return Math.atan2(dy, dx) - Math.acos((a.r - b.r) / Math.hypot(dx, dy));
    };
    pen.arc(x, y, r, leaves(before, { at: [x, y], r }), leaves({ at: [x, y], r }, after));
  });
  pen.closePath();
  pen.lineWidth = 19;
  pen.strokeStyle = PAINT.belt;
  pen.stroke();
}

function draw(): void {
  const pen = canvas.getContext('2d')!;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = '#e9dfc6';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  if (game === null || run === null) return;
  const { rpm, crank, shake } = signals(run);
  const turn = boltNow();
  const line = () => {
    pen.lineWidth = 6;
    pen.strokeStyle = INK;
    pen.lineJoin = pen.lineCap = 'round';
  };
  line();

  pen.save();
  pen.translate(Math.sin(crank * TAU * 2) * shake.amp * 6, 0);
  // Block and head, seen from the front of the car.
  pen.beginPath();
  pen.moveTo(330, 210);
  pen.lineTo(742, 202);
  pen.lineTo(760, 420);
  pen.quadraticCurveTo(752, 506, 690, 540);
  pen.lineTo(392, 546);
  pen.quadraticCurveTo(326, 512, 318, 424);
  pen.closePath();
  pen.fillStyle = PAINT.block;
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.moveTo(352, 210);
  pen.lineTo(364, 112);
  pen.quadraticCurveTo(540, 84, 706, 108);
  pen.lineTo(722, 203);
  pen.closePath();
  pen.fillStyle = PAINT.head;
  pen.fill();
  pen.stroke();

  // The alternator hangs on its pivot. The looser the bolt on the arm, the further it sinks towards the block.
  const slack = 1 - Math.min(1, turn);
  const alternator: Spot = [948 - slack * 26, 262 + slack * 20];
  pen.beginPath();
  pen.moveTo(730, 158);
  pen.quadraticCurveTo(860, 88, 1010, 138);
  pen.lineWidth = 44;
  pen.stroke();
  pen.lineWidth = 32;
  pen.strokeStyle = PAINT.steel;
  pen.stroke();
  line();
  pen.beginPath();
  pen.arc(alternator[0], alternator[1], 116, 0, TAU);
  pen.fillStyle = PAINT.alternator;
  pen.fill();
  pen.stroke();

  const wheels = [
    { at: [538, 438] as Spot, r: 92, speed: 1, colour: PAINT.wheel, holes: 5 },
    { at: [540, 222] as Spot, r: 74, speed: 92 / 74, colour: PAINT.brass, holes: 4 },
    { at: alternator, r: 56, speed: 92 / 56, colour: PAINT.wheel, holes: 3 },
  ];
  belt(pen, [wheels[0]!, wheels[1]!, wheels[2]!]);
  for (const { at, r, speed, colour, holes } of wheels) {
    line();
    wheel(pen, at, r - 6, turns * TAU * speed, colour, holes);
  }

  // The bolt on the arm: three turns from tight to out, and it comes towards us as it does.
  const bolt: Spot = [936, 122];
  const angle = -0.5 - (1 - turn) * 3 * TAU;
  pen.translate(bolt[0], bolt[1]);
  pen.scale(1 + slack * 0.25, 1 + slack * 0.25);
  pen.rotate(angle);
  line();
  if (pull !== null) {
    pen.beginPath();
    pen.moveTo(30, -17);
    pen.lineTo(232, -12);
    pen.quadraticCurveTo(262, 0, 232, 13);
    pen.lineTo(30, 18);
    pen.arc(0, 0, 46, 0.4, TAU - 0.4);
    pen.closePath();
    pen.fillStyle = '#b7bcbd';
    pen.fill();
    pen.stroke();
  }
  pen.beginPath();
  for (let i = 0; i < 6; i++) pen.lineTo(Math.cos((i / 6) * TAU) * 28, Math.sin((i / 6) * TAU) * 28);
  pen.closePath();
  pen.fillStyle = PAINT.brass;
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.moveTo(8, 0);
  pen.lineTo(20, 0);
  pen.stroke();
  pen.restore();

  // The strip of paper: how fast it has turned in the last eight seconds.
  pen.fillStyle = '#d9cba6';
  pen.fillRect(0, 590, canvas.width, 210);
  pen.lineWidth = 2;
  pen.strokeStyle = '#b9a77c';
  for (const height of [1000, 2000, 3000]) {
    pen.beginPath();
    pen.moveTo(0, 780 - height / 19);
    pen.lineTo(canvas.width, 780 - height / 19);
    pen.stroke();
  }
  line();
  pen.lineWidth = 5;
  pen.beginPath();
  strip.forEach((value, i) => pen.lineTo(canvas.width - 150 - (strip.length - 1 - i) * 3.5, 780 - Math.min(3500, Math.abs(value)) / 19));
  pen.stroke();
  pen.fillStyle = INK;
  pen.font = '600 34px "Avenir Next", "Gill Sans", "Trebuchet MS", "Noto Sans", sans-serif';
  pen.fillText(`${Math.round(rpm)}`, canvas.width - 128, 792 - Math.min(3500, rpm) / 19);
}

// ---------------------------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------------------------

const said = find('said');
const text = find<HTMLTextAreaElement>('text');
const told: Notice[] = [];

function say(words: string, level: Notice['level'] = 'aside'): void {
  said.textContent = words;
  said.className = level;
}

const time = (minute: number) => `${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, '0')}`;
const NAMES: Record<Slot, string> = { auto: 'By itself', 1: 'Slot 1', 2: 'Slot 2', 3: 'Slot 3' };
const STATES: Record<Entry['is'], string> = {
  held: '', empty: 'Empty', newer: 'From a newer version', damaged: 'Damaged', unknown: 'Can’t be read right now',
};

function button(name: string, id: string, enabled: boolean, work: () => unknown): HTMLButtonElement {
  const element = document.createElement('button');
  element.id = id;
  element.textContent = name;
  element.disabled = !enabled;
  element.addEventListener('click', () => void work());
  return element;
}

async function show(): Promise<void> {
  const entries = await saves.list();
  find('trouble').textContent = saves.trouble?.text ?? '';
  find('slots').replaceChildren(...entries.map(({ slot, is, save, spare }) => {
    const row = document.createElement('div');
    const picture = document.createElement(save?.picture ? 'img' : 'span');
    if (picture instanceof HTMLImageElement) {
      picture.src = save!.picture!;
      picture.alt = '';
    } else picture.className = 'none';
    const about = document.createElement('div');
    const name = document.createElement('h2');
    name.textContent = NAMES[slot];
    const what = document.createElement('p');
    what.className = 'what';
    what.id = `what-${slot}`;
    what.textContent = [STATES[is], save && `day ${save.day}, ${time(save.minute)}`, save && `${Math.round(save.size / 1000)} kB in ${save.place}`]
      .filter(Boolean).join(' · ');
    const buttons = document.createElement('div');
    buttons.className = 'do';
    buttons.append(
      button('Save', `save-${slot}`, true, () => saves.save(slot)),
      button('Load', `load-${slot}`, save !== null, () => saves.load(slot)),
      button('Load the one before', `spare-${slot}`, spare !== null, () => saves.load(slot, { spare: true })),
      button('Delete', `remove-${slot}`, is !== 'empty', () => saves.remove(slot)),
    );
    about.append(name, what, buttons);
    row.append(picture, about);
    return row;
  }));
}

saves.on('notice', (notice) => {
  told.push(notice);
  say(notice.text, notice.level);
  find('trouble').textContent = saves.trouble?.text ?? '';
});
saves.on('saved', ({ slot, place, size, ms }) => {
  if (saves.trouble === null) say(`${NAMES[slot]}: ${Math.round(size / 1000)} kB into ${place}, safe after ${ms.toFixed(0)} ms.`);
  void show();
});
saves.on('loaded', ({ slot, spare }) => {
  if (!spare) say(`${NAMES[slot]} goes on.`);
  void show();
});
saves.on('removed', () => void show());

find('start').addEventListener('click', () => wish(running() ? 'stop' : 'start'));
find('rev').addEventListener('click', () => wish(game?.state.cars[CAR]!.live.wheel.wish === 'rev' ? 'idle' : 'rev', 2600));
find('bolt').addEventListener('click', takeSpanner);
find('fresh').addEventListener('click', fresh);
find('copy').addEventListener('click', async () => {
  const written = await saves.export('now');
  if (written.ok) text.value = written.text;
});
find('paste').addEventListener('click', () => void saves.import(text.value, '3'));

const loop = new Loop('real');
installTestApi(loop);
loop.on('sim', live);
loop.on('render', () => {
  draw();
  const start = running() ? 'Stop the engine' : 'Start the engine';
  if (find('start').textContent !== start) find('start').textContent = start;
  if (game === null) return;
  const { day, minute } = game.state.clock;
  const now = `Day ${day}, ${time(minute)}. ${pull === null ? 'The hands are empty.' : `The spanner is on the bolt, ${Math.round(pull.done * 100)} % of the way.`}`;
  if (find('now').textContent !== now) find('now').textContent = now;
});

provide({
  /** Everything a player could miss: the rules' state, the hand, the strip. */
  state: () => ({ game: JSON.parse(game!.save()) as unknown, hand: pull, strip, sinceDot, turns, told, trouble: saves.trouble }),
  send: (command) => game!.dispatch(command as Parameters<Game['dispatch']>[0]),
  fast(seconds) {
    for (let left = Math.round(seconds * 60); left > 0; left--) live(1 / 60);
  },
  hit(name) {
    const box = document.getElementById(name)?.getBoundingClientRect();
    return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  },
});

async function boot(): Promise<void> {
  const [last] = await saves.list();
  const goesOn = last!.is !== 'empty' && (await saves.load('auto')).ok;
  if (!goesOn) fresh();
  await show();
  loop.start();
}
whenReady(boot(), 'the last save');
