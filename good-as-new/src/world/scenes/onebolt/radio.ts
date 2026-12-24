/**
 * The radio on the bench. A click switches it on, the next one finds the other station, and one more
 * switches it off. Its dial is lit while it is on, so that one can see from the door what one hears.
 */
import { Matrix4, Mesh, Vector3 } from 'three';
import type { Foley } from '../../../audio/foley.ts';
import type { AudioGraph, Spot } from '../../../audio/graph.ts';
import { RadioSet } from '../../../audio/music/radio.ts';
import { STATIONS } from '../../../content/music/stations.ts';
import { all, block } from '../../corner/shape.ts';
import { GLOWS } from '../../render/craft.ts';
import type { SceneMaterial } from '../../render/materials.ts';
import type { Stage } from '../../render/stage.ts';

/** So loud that it is there, and that a belt can still be heard over it. */
const VOLUME = 0.42;
/** Whoever switches it on wants to hear something: a piece that goes on for so many seconds at least. */
const GOES_ON = 40;
/** The pane of the dial in the space of the model, and what the needle runs between. */
const PANE = [0.078, 0.128, 0.0605] as const;
const SCALE = { from: 0.038, long: 0.08 } as const;
const LIT = 1.5;

export class BenchRadio {
  readonly #set: RadioSet;
  readonly #at: Vector3;
  readonly #pane: { readonly mesh: Mesh; readonly material: SceneMaterial };
  readonly #needle: Mesh;
  readonly #click: () => void;
  readonly #stop: () => void;
  #station: number | null = null;

  /** `place`: where the model of it stands. */
  constructor(stage: Stage, place: Matrix4, sound: AudioGraph, foley: Pick<Foley, 'light'>) {
    this.#at = new Vector3(...PANE).applyMatrix4(place);
    const at: Spot = [this.#at.x, this.#at.y, this.#at.z];
    this.#click = () => foley.light.switch(at);
    const voice = sound.voice('radio', { spots: { radio: at } });
    this.#set = new RadioSet({ seed: 5, volume: 0, send: (params) => voice.set(params) });
    this.#stop = () => voice.stop();

    const [x, y, z] = PANE;
    const material = stage.materials.set();
    const marks = Array.from({ length: 8 }, (_, i) =>
      block(0.0024, i % 3 === 0 ? 0.028 : 0.018, 0.0006, { round: 0, bow: 0 }).at(SCALE.from + (i / 7) * SCALE.long, y, z + 0.0012).of('paint', 'ink'));
    const mesh = new Mesh(all(block(0.096, 0.048, 0.0012, { round: 0, bow: 0 }).at(x, y, z).of('resin', 'glow_warm', 0, GLOWS), ...marks).geometry(), material);
    this.#needle = new Mesh(block(0.0032, 0.044, 0.0008, { round: 0, bow: 0 }).at(0, y, z + 0.0018).of('paint', 'tomato').geometry(), material);
    this.#pane = { mesh, material };
    mesh.add(this.#needle);
    place.decompose(mesh.position, mesh.quaternion, mesh.scale);
    stage.join(mesh, { casts: false });
    this.#show();
  }

  /** The number of the station that is on. */
  get station(): number | null {
    return this.#station;
  }

  /** What it is called, and whether it plays anything just now. */
  get onAir(): { readonly name: string; readonly plays: boolean } | null {
    const now = this.#set.onAir;
    return now === null ? null : { name: now.station.name, plays: now.piece !== null };
  }

  get at(): Vector3 {
    return this.#at.clone();
  }

  /** A finger on the knob. */
  press(): void {
    this.#click();
    this.tune(this.#station === null ? 0 : this.#station + 1);
  }

  /** Anything that isn't a station is off. */
  tune(station: unknown): void {
    const found = typeof station === 'number' ? STATIONS[station] : undefined;
    this.#station = found === undefined ? null : station as number;
    if (found === undefined) this.#set.turn(0);
    else {
      this.#set.tune(found.dial);
      this.#set.turn(VOLUME);
      const plays = (): boolean => {
        const now = this.#set.onAir;
        return now !== null && now.piece !== null && now.left > GOES_ON;
      };
      for (let i = 0; i < 200 && !plays(); i++) this.#set.tick(5);
    }
    this.#show();
  }

  /** Nobody listens to music while a car drives off that they have worked on. */
  hush(on: boolean): void {
    this.#set.hush(on);
  }

  /** The browser has only now allowed any sound. */
  wake(): void {
    if (this.#station !== null) this.#set.catchUp();
  }

  tick(dt: number): void {
    this.#set.tick(dt);
  }

  #show(): void {
    const { mesh, material } = this.#pane;
    const on = this.#station !== null;
    mesh.visible = on;
    material.glow = on ? LIT : 0;
    if (on) this.#needle.position.x = SCALE.from + STATIONS[this.#station!]!.dial * SCALE.long;
  }

  stop(): void {
    this.#stop();
  }
}
