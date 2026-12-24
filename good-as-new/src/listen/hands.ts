/** Everything hands, water, air and the shop's furniture can be heard doing, each told as a short scene. */
import { Foley, STRIPPED, crackLead } from '../audio/foley.ts';
import type { DripId, GroundId, MaterialId, WipeId } from '../audio/foley.ts';
import type { AudioGraph, Spot } from '../audio/graph.ts';
import type { Setting, Source } from './play.ts';

/** Leaning over an engine, the tray to the right. */
const EAR: Spot = [0, 1.35, 0.6];
const WORK: Spot = [-0.05, 0.85, 0];
const TRAY: Spot = [0.45, 0.8, 0.15];
/** The shutter hangs behind whoever stands at the bonnet. */
const SHUTTER: Spot = [-0.2, 2.2, 3.4];
/** What most bolts of the Keklik are. */
const SIZE = 13;

const kits = new WeakMap<AudioGraph, Foley>();
/** One pair of hands for everything, as in the game. */
export function handsOf(graph: AudioGraph): Foley {
  let foley = kits.get(graph);
  if (!foley) kits.set(graph, (foley = new Foley(graph)));
  return foley;
}

interface Task {
  from: number;
  to: number;
  act: (t: number, now: Setting) => void;
}

/** One scene, while it is played. */
class Scene {
  readonly foley: Foley;
  #tasks: Task[] = [];
  #time = 0;

  constructor(foley: Foley) {
    this.foley = foley;
  }

  /** Once, so many seconds from now. */
  at(seconds: number, act: (now: Setting) => void): void {
    const when = this.#time + seconds;
    this.#tasks.push({ from: when, to: when, act: (_, now) => act(now) });
  }

  /** Every frame between two moments from now. `t` begins at 0. */
  during(from: number, seconds: number, act: (t: number, now: Setting) => void): void {
    this.#tasks.push({ from: this.#time + from, to: this.#time + from + seconds, act });
  }

  tick(dt: number, now: Setting): boolean {
    this.#time += dt;
    const due = this.#tasks.filter(({ from }) => from <= this.#time);
    this.#tasks = this.#tasks.filter(({ to }) => to > this.#time);
    for (const { from, act } of due) act(this.#time - from, now);
    return this.#tasks.length > 0;
  }
}

/** Seconds a scene stays open after its last sound, so that it can die away. */
const RINGS = 0.9;

function scene(tell: (scene: Scene, now: Setting) => void): Source {
  return (graph, setting) => {
    const foley = handsOf(graph);
    graph.listen(EAR, [0, -0.55, -0.83], [0, 0.83, -0.55]);
    graph.place('shop');
    foley.at(WORK);
    const it = new Scene(foley);
    tell(it, setting);
    let rings = RINGS;
    return {
      tick(dt, now) {
        if (it.tick(dt, now)) return true;
        rings -= dt;
        return rings > 0;
      },
      // Whatever goes on stops by itself an eighth of a second after nobody tells it any more.
      stop() {},
    };
  };
}

/** Goes on for as long as somebody could want to try the dial. */
const steadily = (seconds: number, act: (foley: Foley, t: number, now: Setting) => void): Source =>
  scene((it) => it.during(0, seconds, (t, now) => act(it.foley, t, now)));

/** To and fro, as an arm goes. */
const stroke = (speed: number, t: number): number => speed * Math.abs(Math.sin(t * (2.5 + 5 * speed))) ** 0.7;

/** Pulls from one torque to another. */
function pull(it: Scene, at: number, from: number, to: number, seconds: number): void {
  it.during(at, seconds, (t) => it.foley.bolt.creak(from + (to - from) * Math.min(1, t / seconds), SIZE));
}

function fasten(it: Scene, torque: number, seconds: number): number {
  const { bolt, spanner } = it.foley;
  const run = bolt.spin(SIZE, 6);
  it.at(run, () => bolt.seat(SIZE));
  it.at(run + 0.35, () => spanner.fit(SIZE));
  pull(it, run + 0.6, 0.15, torque, seconds);
  return run + 0.6 + seconds;
}

export const HANDS = {
  bolt_undo: scene((it, { dial: tight }) => {
    const { bolt, spanner } = it.foley;
    spanner.fit(SIZE);
    // The crack comes a moment after its first tick, so the tick comes that much earlier.
    const seconds = 0.35 + 0.45 * tight - crackLead(tight);
    pull(it, 0.3, 0, tight, seconds);
    it.at(0.3 + seconds, () => bolt.crack(SIZE, tight));
    it.at(0.43 + seconds, () => {
      const out = bolt.spin(SIZE, 6);
      it.at(out + 0.12, () => bolt.tray(SIZE, 0.2, TRAY));
    });
  }),
  bolt_tight: scene((it, { dial }) => { fasten(it, dial, 0.3 + dial * 0.9); }),
  bolt_strip: scene((it) => {
    const end = fasten(it, STRIPPED, 1.7);
    it.at(end, () => it.foley.bolt.strip(SIZE));
  }),
  spanner_slip: scene((it) => {
    it.foley.spanner.fit(SIZE);
    pull(it, 0.35, 0, 0.8, 0.5);
    it.at(0.86, () => it.foley.spanner.slip(SIZE));
    it.at(1, () => it.foley.knock('iron', 0.7));
  }),
  ratchet: scene((it) => {
    let tooth = 0;
    it.during(0, 3, (t, { dial }) => {
      if (t < tooth) return;
      tooth = t + 0.2 - 0.155 * dial;
      it.foley.ratchet.click(dial);
    });
  }),
  clip: scene((it) => {
    it.foley.part.stick(0.06, 'plastic');
    it.at(0.45, () => it.foley.part.pop(0.06, 'plastic'));
    it.at(1.5, () => it.foley.part.stick(0.05, 'plastic'));
    it.at(1.9, () => it.foley.part.pop(0.05, 'plastic'));
  }),
  part_off: scene((it, { dial: size }) => {
    const { part } = it.foley;
    part.stick(size, 'aluminium');
    it.at(0.4, () => part.stick(size, 'aluminium'));
    it.at(0.85, () => part.pop(size, 'aluminium'));
    it.at(1.6, () => part.set('cloth', size, 'aluminium', TRAY));
  }),
  drop_spanner: scene((it) => it.at(0, () => it.foley.drop('steel', 0.2, 'floor', [0.2, 0, 0.3]))),
  knock_iron: scene((it, { choice }) => {
    for (const [at, force] of [[0, 0.6], [0.5, 0.45], [0.8, 0.75]] as const) it.at(at, () => it.foley.knock(choice as MaterialId, force));
  }),
  wipe: steadily(4, (foley, t, { dial, choice }) => foley.wipe(stroke(0.05 + 0.95 * dial, t), choice as WipeId)),
  cloth: scene((it) => {
    it.foley.cloth(0.5);
    it.at(0.7, () => it.foley.cloth(1));
  }),
  tape: scene((it) => {
    it.during(0, 1.6, (_, { dial }) => it.foley.tape.pull(0.1 + 0.9 * dial));
    it.at(1.9, () => it.foley.tape.press());
    it.at(2.2, () => it.foley.tape.press());
  }),
  wire: scene((it) => {
    for (let k = 0; k < 6; k++) it.at(k * 0.42, () => it.foley.wire.twist(0.1 + 0.18 * k));
  }),
  gasket: steadily(3.5, (foley, t, { dial }) => foley.scrape(stroke(0.1 + 0.9 * dial, t))),
  belt_on: steadily(2.6, (foley, t, { dial }) => foley.belt(0.1 + 0.7 * dial, Math.min(1, 0.3 + t / 3))),
  hose_twist: steadily(3, (foley, t) => foley.hose(stroke(0.6, t), Math.min(1, 0.2 + t / 3.5))),

  // ---- Water, oil and air ----

  drip: scene((it, { choice }) => {
    for (const [k, at] of [0, 0.9, 1.7, 2.75, 3.5].entries()) it.at(at, () => it.foley.liquid.drip(4 + (k % 2), choice as DripId | 'water', [0, 0.1, 0]));
  }),
  splash: scene((it, { dial }) => it.at(0, () => it.foley.liquid.splash(0.1 + 0.9 * dial))),
  pour_water: steadily(7, (foley, t, { dial }) => foley.liquid.pour(0.2 + 0.7 * dial, Math.min(1, t / 7), 'radiator')),
  pour_oil: steadily(6, (foley, t, { dial }) => foley.liquid.pour(0.15 + 0.85 * dial, Math.min(0.9, t / 7), 'engine', 0.8)),
  gurgle: steadily(6, (foley, _, { dial }) => foley.liquid.gurgle(0.15 + 0.85 * dial, 'bucket', 0.7)),
  hose_lets_go: steadily(3.4, (foley, t) => foley.liquid.gush(0.85 * (1 - t / 3.5))),
  boil: scene((it) => it.during(0, 9, (t, { dial, touched }) => it.foley.liquid.boil(touched ? 0.15 + 0.85 * dial : Math.min(1, 0.25 + t / 8)))),
  tap: steadily(4, (foley, _, { dial }) => foley.liquid.tap(0.15 + 0.85 * dial)),
  tea: scene((it) => {
    const { tea } = it.foley;
    tea.set();
    it.during(0.7, 3.2, (t) => tea.pour(0.25, t / 3.2));
    it.during(4.6, 2.2, () => tea.stir(0.7));
    it.at(7.2, () => tea.set());
  }),
  air_leak: steadily(5, (foley, _, { dial }) => foley.air.hiss(dial)),
  steam: steadily(5, (foley, _, { dial }) => foley.air.steam(0.15 + 0.85 * dial)),
  air_gun: scene((it) => {
    for (const [from, long] of [[0, 1.1], [1.5, 0.5], [2.3, 1.8]] as const) it.during(from, long, (_, { dial }) => it.foley.air.gun(1, dial));
  }),
  breath: steadily(6, (foley, t, { dial }) => {
    if (t % 3 < 2.6) foley.air.breath((0.25 + 0.75 * dial) * Math.sin(((t % 1.5) / 1.5) * Math.PI), t % 3 > 1.5);
  }),

  // ---- What stands in the shop ----

  shutter: scene((it, { choice }) => {
    const { shutter } = it.foley;
    let open = choice === 'down' ? 1 : 0;
    let last = 0;
    let there = false;
    it.during(0, 12, (t, { dial: speed }) => {
      if (there) return;
      const dt = t - last;
      last = t;
      const way = choice === 'down' ? -1 : 1;
      // Hand over hand.
      open += way * dt * (0.12 + 0.75 * speed) * (0.25 + 0.75 * Math.abs(Math.sin(t * 3.1)));
      there = open <= 0 || open >= 1;
      open = Math.min(1, Math.max(0, open));
      shutter.move(open, SHUTTER);
      if (!there) return;
      if (way > 0) shutter.stop(speed, SHUTTER);
      else shutter.land(speed, [SHUTTER[0], 0.1, SHUTTER[2]]);
    });
  }),
  bonnet: scene((it) => {
    const { bonnet } = it.foley;
    bonnet.latch();
    it.during(0.6, 1.3, (t) => bonnet.lift(0.5 * Math.sin((Math.PI * t) / 1.3)));
    it.at(2.1, () => bonnet.stay());
    it.at(3.4, () => bonnet.drop(0.45));
  }),
  car_door: scene((it, { choice, dial }) => {
    const good = choice === 'good' ? 1 : 0;
    const { carDoor } = it.foley;
    carDoor.open(good);
    it.during(0.15, 0.8, () => carDoor.swing(0.5, good));
    it.at(1.6, () => carDoor.shut(dial, good));
  }),
  back_door: scene((it, { dial }) => {
    const { door } = it.foley;
    door.open();
    it.during(0.2, 0.9, () => door.swing(0.5));
    it.at(1.7, () => door.shut(dial));
  }),
  jack: scene((it) => {
    for (let k = 0; k < 4; k++) it.at(k * 0.65, () => it.foley.jack.pump(0.1 + 0.28 * k));
    it.during(3.1, 1.6, () => it.foley.jack.down(0.6));
  }),
  bench: scene((it) => {
    const { drawer, chalk, paper } = it.foley;
    it.during(0, 0.7, (t) => drawer.slide(Math.sin((Math.PI * t) / 0.7), 0.7));
    it.at(1.1, () => drawer.shut(0.5, 0.7));
    it.during(2, 1.2, (t) => it.foley.chair(stroke(0.4, t), 0.9));
    it.during(3.7, 1.1, (t) => chalk.draw(stroke(0.6, t)));
    it.at(5, () => chalk.tap());
    it.during(5.6, 0.6, () => paper.tear(0.7));
    it.at(6.3, () => paper.snap());
  }),
  steps: scene((it, { choice }) => {
    for (let k = 0; k < 7; k++) it.at(k * 0.52, () => it.foley.step(choice as GroundId, 0.5, [0.1 * (k % 2 ? 1 : -1), 0, 0.2]));
  }),
} satisfies Record<string, Source>;
