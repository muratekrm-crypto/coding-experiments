/**
 * The blows of a shop and of the street in front of it: everything bigger than a bolt. Sheet metal
 * booms because of what stands behind it, so nearly every one of these is two bodies, one that
 * rattles and one that weighs something.
 */
import { clamp } from './core.ts';
import type { Rand } from './core.ts';
import { contact } from './hit-bodies.ts';
import type { Body } from './hit-bodies.ts';
import { SURFACES, Writer, bounces, write } from './hit-events.ts';
import type { Score } from './hit-events.ts';

/** What one can walk on. */
export type GroundId = 'concrete' | 'grit' | 'metal' | 'wood' | 'wet' | 'snow';
/** What a drop can land on without disappearing in it. */
export type DripId = 'tin' | 'concrete' | 'wood' | 'rag' | 'engine' | 'cardboard';

const share = (x: number | undefined, usual: number, most = 1): number => clamp(x !== undefined && Number.isFinite(x) ? x : usual, 0, most);

/** The whole car as it answers through its floor: hardly a tone, only weight. */
const shell = (grip = 0.35): Body => ({ material: 'iron', shape: 'block', size: 3.4, grip, which: 71 });
const skin = (size: number, which: number, grip = 0.2): Body => ({ material: 'enamel', shape: 'plate', size, thick: 0.00095, grip, which });
const FLOOR = SURFACES.floor.body;

const DRIPS: Readonly<Record<DripId, readonly [Body, ring: number, splat: number]>> = {
  tin: [{ material: 'sheet', shape: 'cup', size: 0.13, thick: 0.0006, grip: 0.1, which: 61 }, 1, 0.35],
  concrete: [{ material: 'concrete', shape: 'block', size: 0.5, grip: 0.3, which: 81 }, 0.55, 1],
  wood: [{ material: 'wood', shape: 'plate', size: 0.6, thick: 0.03, grip: 0.2, which: 82 }, 0.9, 0.6],
  rag: [{ material: 'cloth', shape: 'block', size: 0.12, which: 83 }, 0.35, 0.5],
  engine: [{ material: 'iron', shape: 'block', size: 0.3, grip: 0.3, which: 84 }, 0.6, 0.8],
  cardboard: [{ material: 'cloth', shape: 'block', size: 0.4, bend: 1.6, which: 85 }, 1, 0.7],
};

const EVENTS = {
  /** A drop, `size` millimetres across, lands on something hard or on a rag. */
  'drip'(w: Writer, size = 4, on: DripId = 'concrete') {
    const mm = clamp(Number.isFinite(size) ? size : 4, 1, 9);
    const [body, ring, splat] = DRIPS[on] ?? DRIPS.concrete;
    const [thing, water] = [w.body(body), w.body({ material: 'skin', shape: 'block', size: 0.02 + 0.008 * mm, bend: w.between(0.85, 1.2), which: 86 })];
    const loud = 0.012 * mm ** 0.9;
    // Water is soft, but it arrives all at once.
    w.hit(0, thing, loud * ring, 0.00022 + 0.00011 * mm);
    w.hit(0, water, loud * 0.6 * splat, 0.0012 + 0.0003 * mm);
    w.rub(0.0005, water, loud * 0.5 * splat, 0.006 + 0.002 * mm, 0.1);
    if (mm > 4) for (let k = 0; k < 3; k++) w.hit(w.between(0.02, 0.09), thing, loud * 0.12 * ring, 0.00025);
  },

  /** The bottom bar meets the ground. `speed` 0 is set down, 1 is let go. */
  'shutter.land'(w: Writer, speed = 0.5) {
    const v = share(speed, 0.5);
    const bar = w.body({ material: 'steel', shape: 'bar', size: 3.2, thick: 0.05, grip: 0.24, which: 91 });
    const sheet = w.body({ material: 'sheet', shape: 'plate', size: 3.2, thick: 0.0011, grip: 0.16, which: 92 });
    const slats = w.body({ material: 'sheet', shape: 'plate', size: 0.7, thick: 0.001, grip: 0.2, which: 93 });
    const [ground, wall] = [w.body({ ...FLOOR, size: 2.6 }), w.body({ material: 'concrete', shape: 'block', size: 4, grip: 0.1, which: 94 })];
    const loud = 0.09 + 0.26 * v;
    const width = contact('steel', 'concrete', 0.3, 0.3 + v);
    // One end is always first.
    w.meet(0, bar, loud * 0.35, ground, loud * 0.4, width);
    const flat = w.between(0.018, 0.045) * (1.3 - 0.6 * v);
    w.hit(flat, wall, loud * 0.75, 0.007);
    w.meet(flat, ground, loud * 0.8, bar, loud * 0.6, width);
    w.hit(flat, sheet, loud * 0.8, 0.0012);
    w.hit(flat, slats, loud * 1.1, 0.0005);
    // The slats that are still in the air arrive one after the other.
    let at = flat;
    let step = w.between(0.02, 0.03);
    for (let k = 0; k < 9; k++) {
      at += step;
      step *= w.between(0.8, 1.02);
      const left = loud * 0.85 * 0.8 ** k;
      w.meet(at, slats, left, sheet, left * 0.5, w.between(0.0002, 0.0005));
    }
    if (v > 0.45) {
      w.meet(flat + 0.14, bar, loud * 0.2, ground, loud * 0.2, width);
      w.hit(flat + 0.14, sheet, loud * 0.16, 0.001);
    }
  },

  /** All of it is on the drum, and the bar strikes the stops. */
  'shutter.stop'(w: Writer, speed = 0.5) {
    const v = share(speed, 0.5);
    const [bar, drum] = [w.body({ material: 'steel', shape: 'bar', size: 2.4, thick: 0.05, grip: 0.3, which: 91 }), w.body({ material: 'sheet', shape: 'cup', size: 1.1, thick: 0.003, grip: 0.25, which: 95 })];
    const beam = w.body({ material: 'iron', shape: 'block', size: 2.4, grip: 0.3, which: 96 });
    const loud = 0.08 + 0.18 * v;
    w.meet(0, bar, loud * 0.8, drum, loud, 0.0012);
    w.hit(0, beam, loud * 0.8, 0.004);
    w.meet(w.between(0.05, 0.08), bar, loud * 0.4, drum, loud * 0.4, 0.0009);
    w.hit(w.between(0.12, 0.2), drum, loud * 0.16, 0.0009);
    // The whole roll shakes itself down.
    const slats = w.body({ material: 'sheet', shape: 'plate', size: 0.7, thick: 0.001, grip: 0.24, which: 93 });
    let at = w.between(0.004, 0.012);
    for (let k = 0; k < 7; k++) {
      w.hit(at, slats, loud * 0.9 * 0.74 ** k, w.between(0.0002, 0.0005));
      at += w.between(0.018, 0.04);
    }
  },

  /** The lever under the dashboard, or the catch at the front: a wire pulls, a spring lets go. */
  'bonnet.latch'(w: Writer) {
    const catcher = w.body({ material: 'steel', shape: 'bar', size: 0.12, thick: 0.007, grip: 0.4, which: 101 });
    const [sheet, car] = [w.body(skin(1.1, 102, 0.3)), w.body(shell())];
    w.hit(0, catcher, 0.05, 0.0002);
    const go = w.between(0.05, 0.08);
    w.meet(go, catcher, 0.12, sheet, 0.13, 0.0007);
    w.hit(go, car, 0.09, 0.005);
    w.hit(go + w.between(0.05, 0.07), sheet, 0.04, 0.0014);
  },

  /** The stay finds its hole in the bonnet: once beside it, then in. */
  'bonnet.stay'(w: Writer) {
    const rod = w.body({ material: 'steel', shape: 'bar', size: 0.62, thick: 0.008, grip: 0.22, which: 103 });
    const sheet = w.body(skin(1.2, 102, 0.12));
    const width = contact('steel', 'enamel', 0.02, 0.4);
    w.meet(0, rod, 0.07, sheet, 0.06, width);
    w.rub(0.01, sheet, 0.025, w.between(0.08, 0.14), 0.5);
    const home = w.between(0.13, 0.2);
    w.meet(home, rod, 0.1, sheet, 0.1, width * 1.4);
    // Now the weight comes down on it.
    w.meet(home + w.between(0.14, 0.2), sheet, 0.08, rod, 0.05, width * 3, { grip: 0.35 });
  },

  /** The bonnet comes down. `height` 0 is lowered by hand and pressed, 1 is let go from the top. */
  'bonnet.drop'(w: Writer, height = 0.5) {
    const v = Math.sqrt(share(height, 0.5));
    const sheet = w.body(skin(1.35, 102, 0.1));
    const [car, frame] = [w.body(shell(0.18)), w.body({ material: 'iron', shape: 'block', size: 1.2, grip: 0.25, which: 104 })];
    const catcher = w.body({ material: 'steel', shape: 'bar', size: 0.12, thick: 0.007, grip: 0.25, which: 101 });
    const [lamps, spanner] = [w.body({ material: 'glass', shape: 'cup', size: 0.18, thick: 0.003, grip: 0.3, which: 105 }), w.body({ material: 'steel', shape: 'bar', size: 0.2, thick: 0.006, grip: 0.12, which: 106 })];
    const loud = 0.06 + 0.33 * v;
    // It pushes the air out from under itself first.
    const lead = 0.03 + 0.05 * v;
    w.rub(0, car, 0.03 + 0.05 * v, lead * 1.3, 0.85);
    w.hit(lead, car, loud, 0.0085 - 0.002 * v);
    w.hit(lead, sheet, loud * 0.9, 0.0023 - 0.0013 * v);
    w.hit(lead, frame, loud * 0.7, 0.0011);
    w.meet(lead + 0.004, catcher, loud * 0.4, frame, loud * 0.2, 0.00025);
    // Everything that is loose on this car says so.
    w.hit(lead + 0.012, lamps, loud * 0.16, 0.0003);
    for (let k = 0; k < 4; k++) w.hit(lead + w.between(0.02, 0.16), spanner, loud * w.between(0.03, 0.1), 0.0003);
    const back = lead + 0.05 + 0.07 * v;
    if (v > 0.35) {
      w.meet(back, sheet, loud * 0.4, frame, loud * 0.3, 0.0013);
      w.hit(back, car, loud * 0.35, 0.007);
      w.hit(back + w.between(0.05, 0.08), sheet, loud * 0.13, 0.0016, { grip: 0.3 });
    }
  },

  /** A handle is pulled and the door comes. `good` 0 hangs, 1 is as it left the factory. */
  'car.open'(w: Writer, good = 0.7) {
    const g = share(good, 0.7);
    const lock = w.body({ material: 'steel', shape: 'bar', size: 0.1, thick: 0.008, grip: 0.45, which: 111 });
    const [sheet, car] = [w.body(skin(0.95, 112, 0.35)), w.body(shell())];
    w.hit(0, lock, 0.05, 0.0002);
    const go = w.between(0.045, 0.07);
    w.meet(go, lock, 0.13, sheet, 0.07 + 0.05 * (1 - g), 0.0005);
    w.hit(go, car, 0.08, 0.004);
    // A sagging one drops by a finger when it is free.
    if (g < 0.55) {
      const drop = go + w.between(0.05, 0.08);
      w.meet(drop, sheet, 0.13 * (1 - g), car, 0.12 * (1 - g), 0.0028);
      w.hit(drop + 0.03, lock, 0.06 * (1 - g), 0.0003);
    }
  },

  /** And falls shut. `force` 0 is pressed to, 1 is thrown. */
  'car.shut'(w: Writer, force = 0.5, good = 0.7) {
    const v = 0.3 + 0.7 * share(force, 0.5);
    const g = share(good, 0.7);
    const seal = w.body({ material: 'rubber', shape: 'block', size: 0.5, which: 113 });
    const sheet = w.body(skin(1, 112, 0.18 + 0.34 * g));
    const lock = w.body({ material: 'steel', shape: 'bar', size: 0.1, thick: 0.008, grip: 0.5, which: 111 });
    const [car, pane] = [w.body(shell(0.25)), w.body({ material: 'glass', shape: 'plate', size: 0.75, thick: 0.004, grip: 0.45 - 0.35 * (1 - g), which: 114 })];
    const loud = 0.36 * v;
    w.rub(0, seal, 0.05 * v, 0.02, 0.8);
    const home = 0.016;
    w.hit(home, car, loud * (0.7 + 0.3 * g), 0.0075);
    w.hit(home, seal, loud * 0.6 * g, 0.006);
    w.hit(home, sheet, loud * (0.36 + 0.5 * (1 - g)), 0.0028 - 0.0018 * (1 - g));
    w.meet(home + w.between(0.006, 0.012), lock, loud * 0.42, car, loud * 0.2, 0.00035);
    if (g < 0.6) {
      // Window, handle and whatever fell into it years ago.
      for (let k = 0; k < 6; k++) {
        const at = home + 0.02 + w.between(0.012, 0.03) * (k + 1);
        w.meet(at, pane, loud * 0.4 * (1 - g) * 0.72 ** k, sheet, loud * 0.42 * (1 - g) * 0.72 ** k, 0.0006);
      }
    }
  },

  /** A steel door with a frame of angle iron. */
  'door.shut'(w: Writer, force = 0.5) {
    const v = 0.3 + 0.7 * share(force, 0.5);
    const sheet = w.body({ material: 'sheet', shape: 'plate', size: 2, thick: 0.0022, grip: 0.2, which: 121 });
    const [frame, wall] = [w.body({ material: 'iron', shape: 'block', size: 1.6, grip: 0.3, which: 122 }), w.body({ material: 'concrete', shape: 'block', size: 3, grip: 0.2, which: 123 })];
    const bolt = w.body({ material: 'steel', shape: 'bar', size: 0.14, thick: 0.01, grip: 0.4, which: 124 });
    w.meet(0, sheet, 0.24 * v, frame, 0.2 * v, 0.0013);
    w.hit(0, wall, 0.18 * v, 0.006);
    w.meet(w.between(0.02, 0.035), bolt, 0.1 * v, frame, 0.08 * v, 0.0004);
    w.meet(w.between(0.06, 0.09), sheet, 0.07 * v, frame, 0.05 * v, 0.0012);
  },

  /** The latch of the same door. */
  'door.open'(w: Writer) {
    const bolt = w.body({ material: 'steel', shape: 'bar', size: 0.14, thick: 0.01, grip: 0.4, which: 124 });
    const sheet = w.body({ material: 'sheet', shape: 'plate', size: 2, thick: 0.0022, grip: 0.3, which: 121 });
    w.meet(0, bolt, 0.06, sheet, 0.03, 0.0003);
    w.rub(0.01, bolt, 0.03, 0.05, 0.6);
    w.meet(w.between(0.06, 0.09), bolt, 0.1, sheet, 0.08, 0.0006);
  },

  /** A drawer meets its back wall, and all in it slides on. `full` 0 to 1. */
  'drawer.shut'(w: Writer, force = 0.5, full = 0.5) {
    const [v, f] = [0.35 + 0.65 * share(force, 0.5), share(full, 0.5)];
    const [bench, box] = [w.body({ ...SURFACES.bench.body, size: 1.8 }), w.body({ material: 'wood', shape: 'plate', size: 0.45, thick: 0.014, grip: 0.3, which: 131 })];
    w.meet(0, bench, 0.17 * v, box, 0.17 * v, 0.0016);
    w.meet(w.between(0.03, 0.05), box, 0.06 * v, bench, 0.05 * v, 0.0013);
    const pieces = Math.round(2 + 9 * f);
    const tools = [0.09, 0.16, 0.23].map((size, k) => w.body({ material: 'steel', shape: 'bar', size, thick: 0.004 + 0.02 * size, grip: 0.3, which: 132 + k }));
    for (let k = 0; k < pieces; k++) {
      const loud = 0.09 * v * f ** 0.5 * w.between(0.25, 1);
      w.meet(w.between(0.004, 0.02) + 0.09 * (k / pieces) ** 1.5, tools[k % 3]!, loud, box, loud * 0.5, w.between(0.0002, 0.0005));
    }
  },

  /** The little cast iron door of the stove. */
  'stove.door'(w: Writer, force = 0.5) {
    const v = 0.4 + 0.6 * share(force, 0.5);
    const [door, stove] = [w.body({ material: 'iron', shape: 'plate', size: 0.26, thick: 0.006, grip: 0.2, which: 141 }), w.body({ material: 'sheet', shape: 'cup', size: 0.5, thick: 0.003, grip: 0.25, which: 142 })];
    w.meet(0, door, 0.13 * v, stove, 0.14 * v, 0.0006);
    w.meet(w.between(0.035, 0.055), door, 0.05 * v, stove, 0.05 * v, 0.0006);
    w.hit(w.between(0.09, 0.14), door, 0.05 * v, 0.0004, { grip: 0.4 });
  },

  /** A log lands on the others in there. */
  'stove.log'(w: Writer) {
    const [log, stove] = [w.body({ material: 'wood', shape: 'bar', size: 0.33, thick: 0.07, grip: 0.2, which: 143 }), w.body({ material: 'sheet', shape: 'cup', size: 0.5, thick: 0.003, grip: 0.35, which: 142 })];
    bounces(w, 0.5, 0.35, 3, (at, speed) => {
      w.meet(at, log, 0.13 * speed, stove, 0.15 * speed, 0.0018);
      w.rub(at, log, 0.04 * speed, 0.05, 0.1);
    });
  },

  /** A tube light tries, and tries again: the starter clicks, the gas pings its glass. `old` 0 to 1. */
  'tube.start'(w: Writer, old = 0.4) {
    const o = share(old, 0.4);
    const glass = w.body({ material: 'glass', shape: 'bar', size: 0.36, thick: 0.026, grip: 0.16, which: 151 });
    const [cap, tin] = [w.body({ material: 'plastic', shape: 'block', size: 0.03, which: 152 }), w.body({ material: 'sheet', shape: 'plate', size: 0.9, thick: 0.0007, grip: 0.3, which: 153 })];
    let at = 0;
    for (let k = tubeTries(o); k > 0; k--) {
      w.hit(at, cap, 0.04, 0.0004);
      w.meet(at + 0.004, glass, 0.03, tin, 0.022, 0.0003);
      at += w.between(0.16, 0.5) * (k === 2 ? 1.5 : 1);
    }
    w.hit(at, cap, 0.05, 0.0004);
    w.meet(at + 0.004, glass, 0.05, tin, 0.045, 0.0004);
  },

  'switch'(w: Writer) {
    const [knob, wall] = [w.body({ material: 'plastic', shape: 'block', size: 0.035, which: 154 }), w.body({ material: 'wood', shape: 'plate', size: 0.3, thick: 0.02, grip: 0.4, which: 155 })];
    w.hit(0, knob, 0.03, 0.0006);
    w.meet(w.between(0.012, 0.02), knob, 0.1, wall, 0.05, 0.0005);
  },

  /** One stroke of the jack's handle: down against the oil, and the pawl. `weight` 0 to 1. */
  'jack.pump'(w: Writer, weight = 0.5) {
    const m = share(weight, 0.5);
    const [arm, body] = [w.body({ material: 'steel', shape: 'bar', size: 0.75, thick: 0.02, grip: 0.4, which: 161 }), w.body({ material: 'iron', shape: 'block', size: 0.35, grip: 0.3, which: 162 })];
    const wheels = w.body({ material: 'iron', shape: 'block', size: 0.09, grip: 0.3, which: 163 });
    w.meet(0, arm, 0.05, body, 0.06, 0.0009);
    w.rub(0.02, body, 0.02 + 0.03 * m, 0.22, 0.5);
    const valve = w.between(0.2, 0.26);
    w.hit(valve, body, 0.08 + 0.04 * m, 0.0006);
    w.hit(valve + 0.02, wheels, 0.03 + 0.03 * m, 0.0005);
    w.meet(valve + w.between(0.2, 0.28), arm, 0.045, body, 0.05, 0.0008);
  },

  /** The strip comes off at the edge, all of a sudden. */
  'paper.snap'(w: Writer) {
    const [sheet, edge] = [w.body({ material: 'cloth', shape: 'block', size: 0.04, bend: 1.7, which: 171 }), w.body({ material: 'plastic', shape: 'block', size: 0.12, grip: 0.4, which: 172 })];
    w.rub(0, sheet, 0.12, 0.045, 0.15);
    w.hit(0.02, edge, 0.05, 0.0005);
    w.rub(w.between(0.05, 0.08), sheet, 0.035, 0.12, 0.3);
  },

  /** Chalk is set down, or taps to make a point. */
  'chalk.tap'(w: Writer) {
    const [stick, ground] = [w.body({ material: 'concrete', shape: 'bar', size: 0.07, thick: 0.01, grip: 0.4, which: 173 }), w.body(FLOOR)];
    w.meet(0, stick, 0.09, ground, 0.05, 0.0003);
    w.rub(0.002, stick, 0.03, 0.02, 0.1);
  },

  /** One step: heel, sole, and what lies between shoe and ground. `weight` 0 creeps, 1 is in a hurry. */
  'step'(w: Writer, on: GroundId = 'concrete', weight = 0.5) {
    const v = 0.45 + 0.55 * share(weight, 0.5);
    const heel = w.body({ material: 'rubber', shape: 'block', size: 0.075, bend: 1.5, which: 181 });
    const roll = w.between(0.075, 0.12) * (1.35 - 0.5 * v);
    const grit = (at: number, body: number, loud: number, grains: number): void => {
      for (let k = 0; k < grains; k++) w.rub(at + w.between(0, 0.09), body, loud * w.between(0.2, 1), w.between(0.003, 0.012), 0.12);
    };
    if (on === 'metal' || on === 'wood') {
      const plate = w.body(on === 'metal'
        ? { material: 'sheet', shape: 'plate', size: 0.85, thick: 0.004, grip: 0.22, which: 182 }
        : { material: 'wood', shape: 'plate', size: 0.95, thick: 0.03, grip: 0.25, which: 183 });
      const frame = w.body({ material: on === 'metal' ? 'iron' : 'wood', shape: 'block', size: 1.6, grip: 0.3, which: 184 });
      w.meet(0, plate, 0.13 * v, heel, 0.08 * v, 0.0022);
      w.hit(0, frame, 0.09 * v, 0.006);
      // A sole has nails, stones and an edge in it.
      for (let k = 0; k < 3; k++) w.hit(w.between(0, roll), plate, 0.07 * v * w.between(0.4, 1), w.between(0.0003, 0.0007));
      w.meet(roll, plate, 0.08 * v, heel, 0.04 * v, 0.003);
      return;
    }
    if (on === 'snow') {
      // Crystals that break under the sole, all through the step.
      const crust = w.body({ material: 'cloth', shape: 'block', size: 0.05, bend: 1.25, which: 185 });
      const deep = w.body({ material: 'cloth', shape: 'block', size: 0.2, which: 186 });
      w.rub(0, deep, 0.05 * v, roll * 1.6, 0.3);
      for (let k = 0; k < 13; k++) w.rub(roll * 1.7 * (k / 13) + w.between(0, 0.012), crust, 0.06 * v * w.between(0.3, 1), w.between(0.008, 0.02), 0.2);
      return;
    }
    const ground = w.body({ ...FLOOR, size: 0.9, which: 187 });
    w.meet(0, ground, 0.085 * v, heel, 0.09 * v, 0.0016);
    w.hit(roll, heel, 0.05 * v, 0.005);
    const sole = w.body({ material: 'cloth', shape: 'block', size: 0.045, bend: on === 'wet' ? 0.8 : 1.5, which: 188 });
    w.rub(roll, sole, 0.022 * v, w.between(0.05, 0.09), 0.3);
    if (on === 'grit') {
      const stones = w.body({ material: 'concrete', shape: 'block', size: 0.05, grip: 0.4, which: 189 });
      grit(0, stones, 0.09 * v, 6);
      grit(roll, stones, 0.08 * v, 9);
    } else if (on === 'wet') {
      w.rub(0, sole, 0.09 * v, w.between(0.04, 0.07), 0.12);
      w.rub(roll + 0.06, sole, 0.035 * v, w.between(0.05, 0.1), 0.6);
    } else grit(roll, sole, 0.018 * v, 2);
  },

  // The street.

  /**
   * One go at a dent: `count` blows, `beat` seconds apart, and a hammer that bounces. `panel` says
   * which piece of tin lies on his knees, `on` how much of it rests on the dolly.
   */
  'panel'(w: Writer, count = 5, beat = 0.34, panel = 1, on = 0.5) {
    const size = 0.42 + 0.13 * (Math.abs(Math.round(panel)) % 4);
    const sheet = w.body({ material: 'sheet', shape: 'plate', size, thick: 0.0011, grip: 0.12 + 0.16 * share(on, 0.5), which: 200 + Math.abs(Math.round(panel)) });
    const hammer = w.body({ material: 'steel', shape: 'bar', size: 0.13, thick: 0.02, grip: 0.35, which: 191 });
    const dolly = w.body({ material: 'iron', shape: 'block', size: 0.07, grip: 0.3, which: 192 });
    let at = 0;
    for (let k = 0; k < clamp(Math.round(count), 1, 16); k++) {
      const loud = 0.26 * w.between(0.55, 1.05) * (k === 0 ? 0.8 : 1);
      const hard = w.between(0, 1) < on;
      w.hit(at, sheet, loud * (hard ? 0.75 : 1), hard ? 0.00035 : 0.0009);
      w.hit(at, hammer, loud * 0.35, 0.0002);
      if (hard) w.hit(at + 0.0006, dolly, loud * 0.5, 0.0002);
      // Off the dolly the hammer falls back once by itself.
      if (w.between(0, 1) < 0.4) w.hit(at + w.between(0.07, 0.1), sheet, loud * 0.22, 0.0007);
      at += w.about(beat, 0.05);
    }
  },

  /** A tray hung with glasses goes by, step after step. `full` 0 to 1. */
  'tray'(w: Writer, steps = 6, full = 0.6) {
    const glasses = [0.052, 0.054, 0.057].map((size, k) => w.body({ material: 'glass', shape: 'cup', size, thick: 0.0026, grip: 0.16, which: 210 + k }));
    const [tin, spoon] = [w.body({ material: 'sheet', shape: 'plate', size: 0.38, thick: 0.0009, grip: 0.3, which: 213 }), w.body({ material: 'steel', shape: 'bar', size: 0.11, thick: 0.0014, grip: 0.2, which: 53 })];
    let at = 0;
    for (let k = 0; k < clamp(Math.round(steps), 1, 24); k++) {
      const clinks = Math.round(w.between(0, 1 + 3 * share(full, 0.6)));
      for (let c = 0; c < clinks; c++) {
        const t = at + w.between(0, 0.2);
        const loud = 0.07 * w.between(0.25, 1);
        w.meet(t, glasses[(k + c) % 3]!, loud, c % 2 ? spoon : glasses[(k + c + 1) % 3]!, loud * 0.7, 0.00012);
        if (w.between(0, 1) < 0.35) w.hit(t, tin, loud * 0.6, 0.0004);
      }
      at += w.about(0.52, 0.06);
    }
  },

  /** Two dice, and then somebody who knows at once what to do with them. */
  'dice'(w: Writer, moves = 2) {
    const board = w.body({ material: 'wood', shape: 'plate', size: 0.5, thick: 0.012, grip: 0.15, which: 221 });
    const dice = [0, 1].map((k) => w.body({ material: 'plastic', shape: 'block', size: 0.016, bend: 1.4 + 0.1 * k, which: 222 }));
    const stone = w.body({ material: 'plastic', shape: 'block', size: 0.035, which: 223 });
    for (const [k, die] of dice.entries()) {
      let at = 0.04 * k;
      let gap = w.between(0.05, 0.08);
      for (let b = 0; b < 7; b++) {
        const left = 0.75 ** b;
        w.meet(at, board, 0.1 * left, die, 0.07 * left, 0.0004);
        gap *= w.between(0.62, 0.95);
        at += gap;
      }
    }
    let at = w.between(0.7, 2.2);
    for (let k = 0; k < clamp(Math.round(moves), 1, 4); k++) {
      w.meet(at, board, 0.2, stone, 0.12, 0.0007);
      if (w.between(0, 1) < 0.5) w.meet(at + w.between(0.05, 0.09), stone, 0.1, board, 0.08, 0.0005);
      at += w.between(0.35, 0.8);
    }
  },

  /** A twig broom on concrete, `strokes` times. */
  'broom'(w: Writer, strokes = 5) {
    const twigs = w.body({ material: 'cloth', shape: 'block', size: 0.04, bend: 1.4, which: 231 });
    const ground = w.body({ material: 'cloth', shape: 'block', size: 0.13, which: 232 });
    let at = 0;
    for (let k = 0; k < clamp(Math.round(strokes), 1, 16); k++) {
      const long = w.between(0.26, 0.4);
      w.rub(at, twigs, 0.09 * w.between(0.6, 1), long, 0.35);
      w.rub(at + 0.02, ground, 0.05, long, 0.4);
      at += long + w.between(0.18, 0.36);
    }
  },

  /** The lid of the drain under two axles, `gap` seconds apart. */
  'lid'(w: Writer, gap = 0.4, weight = 0.5) {
    const m = 0.5 + 0.5 * share(weight, 0.5);
    const [lid, hole] = [w.body({ material: 'iron', shape: 'plate', size: 0.62, thick: 0.03, grip: 0.3, which: 241 }), w.body({ material: 'concrete', shape: 'block', size: 2.2, grip: 0.15, which: 242 })];
    for (const [at, loud] of [[0, 1], [gap, 0.8]] as const) {
      w.meet(at, lid, 0.16 * m * loud, hole, 0.2 * m * loud, 0.0011);
      w.meet(at + w.between(0.045, 0.07), lid, 0.1 * m * loud, hole, 0.1 * m * loud, 0.0011);
    }
  },

  /** Somebody puts something down that he won't pick up again today. `what` picks it. */
  'clatter'(w: Writer, what = 0) {
    const things: readonly Body[] = [
      { material: 'steel', shape: 'bar', size: 0.45, thick: 0.02, which: 251 }, { material: 'sheet', shape: 'plate', size: 0.8, thick: 0.0011, which: 252 },
      { material: 'steel', shape: 'ring', size: 0.36, thick: 0.012, grip: 0.1, which: 253 }, { material: 'wood', shape: 'bar', size: 1.4, thick: 0.05, which: 254 },
      { material: 'iron', shape: 'block', size: 0.25, which: 255 },
    ];
    const thing = w.body(things[Math.round(share(what, 0, 99)) % things.length]!);
    const ground = w.body(FLOOR);
    bounces(w, 2, 0.45, 6, (at, speed) => {
      w.meet(at, thing, 0.24 * speed ** 0.8, ground, 0.17 * speed, 0.0007);
      w.meet(at + w.between(0.03, 0.09), thing, 0.12 * speed, ground, 0.08 * speed, 0.0008);
    });
  },
};

/** How often an old tube flickers before it stays. */
export function tubeTries(old: number): number {
  return 1 + Math.round(5 * share(old, 0.4) ** 1.2);
}

type Tail<F> = F extends (w: Writer, ...rest: infer A) => void ? A : never;

export type ShopEvent = keyof typeof EVENTS;
export type ShopArgs<E extends ShopEvent> = Tail<(typeof EVENTS)[E]>;
export const SHOP_EVENTS = Object.keys(EVENTS) as ShopEvent[];

/** Writes an event down. The same `chance` in the same state gives the same score. */
export function composeShop<E extends ShopEvent>(event: E, chance: Rand, ...args: ShopArgs<E>): Score {
  return write(chance, (w) => (EVENTS[event] as (w: Writer, ...rest: ShopArgs<E>) => void)(w, ...args));
}
