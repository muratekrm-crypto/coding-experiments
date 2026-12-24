/**
 * What comes out of a car: steam, smoke, sparks, drips. This only says what, where and how much, in
 * the world and in this frame. Drawing it is somebody else's work (task 1.18).
 */
import { Vector3 } from 'three';
import type { Matrix4 } from 'three';
import type { CarSpec, CarState, GameEvent, Signals, SlotId } from '../../sim/index.ts';
import type { ColourName } from '../render/vertex.ts';
import type { Rig } from './rig.ts';
import { chance, clamp, ramp, smooth, wrap } from './sums.ts';

/** Something that comes out of a car or a place. */
export interface Emission {
  /** Stays the same from frame to frame. */
  key: string;
  /** `glow` with a key that begins with `heat:` is no light but air that trembles over hot metal. */
  kind: 'steam' | 'smoke' | 'spark' | 'drip' | 'jet' | 'dust' | 'glow';
  /** In the world. */
  at: Vector3;
  /** One metre long. */
  way: Vector3;
  /** 0 to 1. */
  amount: number;
  /** °C */
  heat: number;
  colour: ColourName;
}

/** A place something can come out of: a point and a direction of something that may move. */
interface Vent {
  on: { readonly matrixWorld: Matrix4 };
  at: Vector3;
  way: Vector3;
}

/** Something that happened a moment ago and is still in the air. */
interface Puff {
  emission: Emission;
  left: number;
  lasts: number;
  much: number;
}
const PUFFS = 8;

/** What one cylinder lets out where it shouldn't, and how much of the last time still hangs there. */
interface Port {
  fires: number;
  vent: string;
  key: string;
  lead: SlotId;
  spark: string;
  was: number;
  flash: number;
}

export class Gives {
  /** Refilled in every frame. The objects in it are used again, so nobody may keep one. */
  readonly list: Emission[] = [];
  readonly #pool: Emission[] = [];
  readonly #puffs: Puff[] = [];
  readonly #vents = new Map<string, Vent>();
  readonly #spec: CarSpec;
  readonly #ports: Port[];
  #crank = 0;
  /** Where the last thing was done, for what spills there. */
  #last: string | null = null;

  constructor(spec: CarSpec, rig: Rig, tears: ReadonlyMap<SlotId, { on: { readonly matrixWorld: Matrix4 }; at: Vector3; way: Vector3 }>) {
    this.#spec = spec;
    const vent = (key: string, name: string, at: Vector3, way: Vector3) => {
      const on = rig.node(name);
      if (on !== null) this.#vents.set(key, { on, at, way });
    };
    for (const [slot, tear] of tears) this.#vents.set(slot, tear);
    vent(spec.cooling.cap, `slot:${spec.cooling.cap}`, new Vector3(0, 0.004, -0.02), new Vector3(0, 0.8, -0.6));
    vent(spec.cooling.pump, `slot:${spec.cooling.pump}`, new Vector3(0, -0.075, -0.03), new Vector3(0, -1, 0));
    vent(spec.cooling.radiator, `slot:${spec.cooling.radiator}`, new Vector3(0.06, -0.03, -0.03), new Vector3(0, 0.1, -1));
    vent(spec.cooling.housing, `slot:${spec.cooling.housing}`, new Vector3(0, 0.02, -0.03), new Vector3(0, 0.6, -0.8));
    vent('belt', 'crank_pulley', new Vector3(-0.03, 0.06, 0), new Vector3(-0.4, 0.9, 0));
    vent('manifold', `slot:${spec.exhaust.manifold}`, new Vector3(0.06, 0.03, 0), new Vector3(0, 1, 0));
    vent('cover', `slot:${spec.engine.cover}`, new Vector3(0, 0.08, 0), new Vector3(0, 1, 0));
    for (const slot of LAMPS) vent(slot, `slot:${slot}`, new Vector3(0, 0, -0.02), new Vector3(0, -0.04, -1).normalize());
    this.#ports = spec.engine.cylinders.map(({ fires, plug, lead }, i) => {
      const [on, from] = [rig.node(`slot:${spec.exhaust.gasket}`), rig.node(`slot:${plug}`)];
      const key = `port_${i + 1}`;
      if (on !== null && from !== null) {
        const z = new Vector3().applyMatrix4(rig.rest(from)).z;
        this.#vents.set(key, { on, at: new Vector3(0, 0, z).applyMatrix4(rig.rest(on).clone().invert()).setX(0.006).setY(0.026), way: new Vector3(0.25, 1, 0).normalize() });
      }
      return { fires, vent: key, key: `blow_${i + 1}`, lead, spark: `spark_${lead}`, was: 0, flash: 0 };
    });
    for (let i = 0; i < PUFFS; i++) this.#puffs.push({ emission: blank(), left: 0, lasts: 1, much: 0 });
  }

  /** Where something comes out, in the world. */
  vent(key: string, at: Vector3, way?: Vector3): boolean {
    const found = this.#vents.get(key);
    if (found === undefined) return false;
    at.copy(found.at).applyMatrix4(found.on.matrixWorld);
    way?.copy(found.way).transformDirection(found.on.matrixWorld);
    return true;
  }

  #give(key: string, kind: Emission['kind'], from: string, amount: number, heat: number, colour: ColourName): Emission | null {
    const n = this.list.length;
    const one = this.#pool[n] ?? (this.#pool[n] = blank());
    if (amount < 0.004 || !this.vent(from, one.at, one.way)) return null;
    one.key = key;
    one.kind = kind;
    one.amount = clamp(amount);
    one.heat = heat;
    one.colour = colour;
    this.list.push(one);
    return one;
  }

  /** `tail` is where the exhaust ends, in the world. `lit` says how bright the lamp in a slot is. */
  update(car: CarState, signals: Signals, dt: number, fresh: boolean, root: Matrix4, tail: Vector3, lit: (slot: SlotId) => number): void {
    this.list.length = 0;
    const { live, heat, parts, grime } = car;
    const { rpm, crank, smoke, belt, engine } = signals;
    for (const { slot, amount } of smoke.steam) {
      this.#give(`steam:${slot}`, 'steam', slot, amount, heat.engine, 'white');
      // Water under pressure leaves as water first and turns to steam in the air.
      const hard = ramp(0.15, 0.8, live.water) * amount;
      if (slot !== this.#spec.cooling.cap) this.#give(`jet:${slot}`, 'jet', slot, 0.8 * hard, heat.engine, 'coolant');
    }
    for (let i = 0; i < WEEPS.length; i++) {
      const slot = WEEPS[i] as SlotId;
      const [part, region] = [parts[slot], this.#spec.slots[slot]?.region];
      const wet = region === undefined ? 0 : grime[region]?.wet ?? 0;
      // It only drips where the water comes from, or everything below would look like the leak.
      if (part === undefined || wet < 0.3 || (part.damage < 0.05 && part.wear < 0.55)) continue;
      const drip = this.#give(DRIPS[slot] as string, 'drip', slot, ramp(0.3, 0.9, wet), heat.engine, 'coolant');
      drip?.way.set(0, -1, 0);
    }

    const rubs = belt.slip * ramp(250, 2200, rpm) * clamp(0.3 + belt.tension);
    this.#give('smoke:belt', 'smoke', 'belt', smooth(0.1, 0.7, rubs), 150, 'grey_cool');
    this.#give('smoke:oil', 'smoke', 'manifold', smooth(0.05, 0.9, signals.smells.oil), heat.exhaust, 'blue_pale');
    const hot = signals.slotTemp(this.#spec.engine.cover);
    this.#give('heat:cover', 'glow', 'cover', 0.8 * ramp(48, 92, hot), hot, 'glow_orange');
    this.#give('heat:manifold', 'glow', 'manifold', ramp(120, 420, heat.exhaust), heat.exhaust, 'glow_orange');

    for (let i = 0; i < LAMPS.length; i++) this.#give(BEAMS[LAMPS[i] as SlotId] as string, 'glow', LAMPS[i] as SlotId, lit(LAMPS[i] as SlotId), 60, 'glow_warm');

    this.#cylinders(signals, dt, fresh, rpm, crank, engine.gap);
    this.#behind(smoke, heat.exhaust, root, tail);

    for (const puff of this.#puffs) {
      if (puff.left <= 0) continue;
      puff.left -= dt;
      const { emission } = puff;
      emission.amount = puff.much * clamp(puff.left / puff.lasts);
      if (emission.amount > 0.004) this.list.push(emission);
    }
  }

  /** What happens once in a cycle, at its own moment of it. */
  #cylinders({ sparks, cyl }: Signals, dt: number, fresh: boolean, rpm: number, crank: number, gap: readonly number[]): void {
    const turned = fresh ? 0 : wrap(crank - this.#crank, 2);
    this.#crank = crank;
    for (let i = 0; i < this.#ports.length; i++) {
      const port = this.#ports[i] as Port;
      const over = (at: number) => rpm > 30 && turned > 0 && wrap(crank - at, 2) < turned + 1e-9;
      port.was = over(port.fires + 0.42) ? 0.4 + 0.6 * clamp(cyl[i]?.push ?? 0) : port.was * Math.exp(-dt / 0.07);
      this.#give(port.key, 'smoke', port.vent, 1.6 * (gap[i] ?? 0) * port.was, 220, 'soot');
      let much = 0;
      for (const { slot, amount } of sparks) if (slot === port.lead) much = amount;
      // The eye keeps a spark for a moment. It never jumps to the same spot twice.
      port.flash = over(port.fires) ? 0.55 + 0.45 * chance(port.lead, Math.floor(this.#crank * 977)) : dt > 0 ? port.flash * Math.exp(-dt / 0.03) : port.flash;
      const spark = this.#give(port.spark, 'spark', port.lead, port.flash * Math.sqrt(clamp(much)), 20, 'glow_cool');
      if (spark !== null) spark.way.x += 0.5 * chance(port.lead, Math.floor(port.flash * 1e6)) - 0.25;
    }
  }

  #behind({ white, blue, black }: Signals['smoke'], heat: number, root: Matrix4, tail: Vector3): void {
    for (let i = 0; i < 3; i++) {
      const amount = i === 0 ? white : i === 1 ? blue : black;
      if (amount < 0.01) continue;
      const n = this.list.length;
      const one = this.#pool[n] ?? (this.#pool[n] = blank());
      one.key = TAIL[i] as string;
      one.kind = 'smoke';
      one.at.copy(tail);
      one.way.set(0, 0.05, 1).transformDirection(root);
      one.amount = clamp(amount);
      one.heat = heat;
      one.colour = i === 0 ? 'white' : i === 1 ? 'blue_pale' : 'soot';
      this.list.push(one);
    }
  }

  /** Something that is over at once but hangs in the air for a moment. `where` is a point in the world. */
  puff(key: string, kind: Emission['kind'], where: Vector3, way: Vector3, much: number, lasts: number, heat: number, colour: ColourName): void {
    const free = this.#puffs.reduce((one, other) => (other.left < one.left ? other : one));
    Object.assign(free.emission, { key, kind, heat, colour });
    free.emission.at.copy(where);
    free.emission.way.copy(way);
    Object.assign(free, { left: lasts, lasts, much });
  }

  /** `at` finds a part or a bolt in the world. */
  react(event: GameEvent, at: (name: string, to: Vector3) => Vector3): void {
    if (event.type === 'part.off' || event.type === 'part.on') this.#last = event.slot;
    if (event.type === 'bolt.cracked') this.puff(`dust:${event.bolt}`, 'dust', at(event.bolt, where), UP, 0.35, 0.7, 20, 'rust_light');
    if (event.type === 'fluid.spilled' && this.#last !== null) {
      const { fluid, litres, hot } = event;
      const much = clamp(0.25 + litres / 3);
      this.puff(`spill:${fluid}`, 'jet', at(this.#last, where), DOWN, much, 1.2 + litres * 0.5, hot, fluid === 'coolant' ? 'coolant' : fluid === 'oil' ? 'oil_old' : 'petrol');
      if (hot > 60 && fluid === 'coolant') this.puff('spill:steam', 'steam', where, UP, much, 3.5, hot, 'white');
    }
    if (event.type === 'hose.burst' && this.vent(event.slot, where, way)) {
      this.puff(`burst:${event.slot}`, 'jet', where, way, 1, 2.5, 100, 'coolant');
      this.puff(`burst steam:${event.slot}`, 'steam', where, way, 1, 7, 100, 'white');
    }
  }
}

const blank = (): Emission => ({ key: '', kind: 'steam', at: new Vector3(), way: new Vector3(), amount: 0, heat: 0, colour: 'white' });
const [where, way] = [new Vector3(), new Vector3()];
const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const TAIL = ['tail:white', 'tail:blue', 'tail:black'] as const;
const WEEPS: readonly SlotId[] = ['hose_top', 'hose_bottom', 'hose_heater', 'water_pump', 'radiator'];
/** Headlamps: light for the wall in front of the car. */
const LAMPS: readonly SlotId[] = ['lamp_fl', 'lamp_fr'];
const BEAMS: Readonly<Record<SlotId, string>> = Object.fromEntries(LAMPS.map((slot) => [slot, `lamp:${slot}`]));
const DRIPS: Readonly<Record<SlotId, string>> = Object.fromEntries(WEEPS.map((slot) => [slot, `drip:${slot}`]));
