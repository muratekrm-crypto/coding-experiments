/**
 * Sabri on his stool. He listens to the engine, drinks his tea, and has an opinion, which one can
 * see. He says nothing. Everything he does comes from what `Listener` heard and where the player is.
 */
import type { Mesh, PerspectiveCamera } from 'three';
import { voices } from '../../../content/voices.ts';
import type { AudioGraph } from '../../../audio/graph.ts';
import { Speaker } from '../../../audio/voice.ts';
import type { Signals } from '../../../sim/index.ts';
import { Puppet } from '../../looks/motion/puppet.ts';
import { Reach } from '../../looks/motion/reach.ts';
import { RATE, Twos } from '../../looks/motion/twos.ts';
import type { SceneMaterial } from '../../render/materials.ts';
import type { Model } from '../../render/model.ts';
import type { Listener, Verdict } from './listener.ts';
import { Sign } from './sign.ts';

/** On the tray beside him, in front of the other glass. */
const TRAY = [2.3, 0.452, 0.13] as const;
const MOUTH = [1.86, 1.12, 0.42] as const;
/** More small sounds than this and he is a radio. */
const MOST = 3;
/** Poses until he drinks again, while nothing happens. */
const THIRST = 13 * RATE;

export type Mood = 'calm' | 'greets' | 'shows' | 'listens' | 'doubts' | 'eases' | 'nods' | 'winces';

/** What he does whether an engine runs or not. */
const AT_EASE: ReadonlySet<Mood> = new Set(['calm', 'greets', 'shows', 'winces']);

export class Sabri {
  readonly model: Model;
  readonly #puppet: Puppet;
  readonly #arm: Reach;
  readonly #sign: Sign;
  readonly #tea: SceneMaterial;
  readonly #voice: Speaker;
  readonly #twos = new Twos();
  /** What is still to come, by the pose it is due at. */
  #plan: { at: number; do: () => void }[] = [];
  #mood: Mood = 'calm';
  #told: Verdict = 'wait';
  #sounds = 0;
  #hummed = false;
  #thirsty = THIRST;
  #down = false;
  /** How often he has been spoken to with a finger. */
  #asked = 0;

  constructor(model: Model, tea: Mesh | SceneMaterial, sound: AudioGraph) {
    this.model = model;
    this.#tea = tea as SceneMaterial;
    this.#puppet = new Puppet(model, { seed: 3 });
    this.#arm = this.#puppet.arm = new Reach(model, 'r', 'tea');
    this.#arm.goal.set(...TRAY);
    this.#sign = new Sign(model);
    this.#voice = new Speaker(sound, voices.sabri, { at: MOUTH });
  }

  get mood(): Mood {
    return this.#mood;
  }

  /** How many small sounds he has made. */
  get sounds(): number {
    return this.#sounds;
  }

  #cue(pose: string, to: number, over: number): void {
    this.#puppet.cue({ pose, to, over });
  }

  #in(seconds: number, what: () => void): void {
    this.#plan.push({ at: this.#twos.step + Math.max(1, Math.round(seconds * RATE)), do: what });
  }

  /** Drops whatever he had in mind, and goes into another mood from wherever he is. */
  #become(mood: Mood): void {
    this.#plan = [];
    this.#mood = mood;
    if (this.#down) this.#take();
    this.#sign.cue('hand', 0, 6);
    this.#sign.cue('head', 0, 5);
    this.#sign.cue('nod', 0, 5);
    const want: Record<string, number> = {
      calm: { calm: 1 }, greets: { look_up: 1 }, shows: { calm: 1 }, listens: { listening: 1 }, winces: { doubting: 1 }, doubts: { doubting: 0.85, listening: 0.3 }, eases: { look_up: 0.55, half_smile: 0.3 }, nods: { look_up: 0.9, half_smile: 0.75 },
    }[mood];
    for (const pose of ['calm', 'look_up', 'half_smile', 'listening', 'doubting', 'glass_up', 'reach']) {
      this.#cue(pose, want[pose] ?? 0, mood === 'winces' ? 3 : 6);
    }
    this.#thirsty = this.#twos.step + THIRST;
  }

  #take(): void {
    this.#arm.take();
    this.#down = false;
  }

  /** Somebody comes in and he has a look who. */
  greet(): void {
    this.#in(0.5, () => {
      this.#become('greets');
      this.#in(1.1, () => this.#cue('half_smile', 0.6, 5));
      this.#in(2.6, () => this.#become('calm'));
    });
  }

  /** Somebody stands there and does nothing: he looks at the car, looks at them, and turns a key in the air. Twice, because once is easily missed. */
  show(): void {
    this.#become('shows');
    const [sign, turned, back] = [this.#sign, 0.1, -1.25];
    sign.cue('head', 0.55, 5);
    this.#in(1, () => {
      sign.cue('head', 0, 5);
      this.#cue('calm', 0, 5);
      this.#cue('look_up', 1, 5);
    });
    this.#in(1.25, () => {
      sign.cue('key', back, 1);
      sign.cue('hand', 1, 7);
    });
    for (const at of [2, 2.75]) {
      this.#in(at, () => sign.cue('key', turned, 3));
      this.#in(at + 0.45, () => sign.cue('key', back, 3));
    }
    this.#in(3.3, () => {
      sign.cue('hand', 0, 8);
      sign.cue('head', 0.4, 5);
    });
    this.#in(3.9, () => {
      sign.cue('head', 0, 5);
      this.#cue('half_smile', 0.5, 5);
    });
    this.#in(5.2, () => this.#become('calm'));
  }

  /** Another morning: he remembers nothing. */
  forget(): void {
    this.#become('calm');
    this.#told = 'wait';
    this.#sounds = 0;
    this.#hummed = false;
  }

  /** Clears his throat, if he hasn't said too much already. */
  cough(): boolean {
    if (!this.#say(() => this.#voice.habit('cough'))) return false;
    this.#become('greets');
    this.#in(0.6, () => this.#cue('doubting', 0.5, 5));
    this.#in(3, () => this.#become('calm'));
    return true;
  }

  /** Fingers and belts. And a thread that is about to go: that one has to be heard, however much he has said already. */
  tut(always = false): void {
    this.#say(() => this.#voice.habit('tut'), always);
  }

  /** Something has broken that needn't have. */
  wince(): void {
    this.#become('winces');
    this.#say(() => this.#voice.habit('smack'), true);
    this.#in(1.6, () => this.#become(this.#thinks));
  }

  /** What he comes back to when something has come in between. */
  get #thinks(): Mood {
    return this.#told === 'squeals' ? 'doubts' : 'calm';
  }

  /**
   * Somebody points at him. As long as nothing in the shop has been touched he shows once more what one
   * does here. After that he only lets them know that he has seen them, each time in another way.
   */
  asked(untouched: boolean): void {
    if (this.#mood === 'shows') return;
    const first = this.#asked++ === 0;
    if (untouched || (first && this.#mood === 'calm')) return this.show();
    this.#become('greets');
    [
      // The chin, up and back: "Well?"
      () => { this.#in(0.45, () => this.#sign.cue('nod', -0.42, 3)); this.#in(0.85, () => this.#sign.cue('nod', 0, 5)); },
      () => { this.#nod(0.45, 0.3); this.#in(0.45, () => this.#sign.cue('nod', 0.25, 2)); this.#in(0.7, () => this.#sign.cue('nod', 0, 3)); this.#in(0.3, () => this.#cue('half_smile', 0.5, 5)); },
      () => { this.#in(0.35, () => this.#sign.cue('head', 0.45, 5)); this.#in(1.15, () => this.#sign.cue('head', 0, 5)); this.#in(0.5, () => this.#say(() => this.#voice.say('Hm.', { mood: 'warm', habit: 'none' }), true)); },
    ][this.#asked % 3]!();
    this.#in(1.9, () => this.#become(this.#thinks));
  }

  #say(what: () => void, always = false): boolean {
    if ((this.#sounds >= MOST && !always) || this.#voice.now !== null) return false;
    if (!always) this.#sounds++;
    what();
    return true;
  }

  #drink(): void {
    this.#cue('calm', 0.2, 5);
    this.#cue('glass_up', 1, 9);
    this.#in(2.6, () => { this.#cue('glass_up', 0, 10); this.#cue('calm', 1, 8); });
  }

  #react(ear: Listener, cranking: boolean): void {
    const { verdict, runs } = ear;
    if (runs === 0) {
      if (cranking && this.#mood !== 'listens') this.#become('listens');
      else if (!cranking && !AT_EASE.has(this.#mood)) this.#become('calm');
      this.#told = 'wait';
      return;
    }
    if (verdict === this.#told) {
      // Screaming got louder while he was at it.
      if (this.#mood === 'calm' && ear.noise > 0.3) this.#become('doubts');
      return;
    }
    this.#told = verdict;
    if (verdict === 'squeals') {
      this.#become('winces');
      this.#in(1.4, () => this.#become('doubts'));
    } else if (verdict === 'whines' || verdict === 'chirps') {
      this.#become('doubts');
      this.#in(6, () => this.#become('calm'));
    } else if (verdict === 'eased') {
      // Up comes the head, he looks at the belt, and that is half a nod.
      this.#become('eases');
      this.#sign.cue('head', 0.5, 6);
      this.#nod(1, 0.4, 0.6);
      this.#in(3, () => this.#become('calm'));
    } else if (verdict === 'quiet') {
      this.#become('nods');
      this.#nod(0.6, 0.35);
      this.#nod(1.15, 0.6);
      if (!this.#hummed) this.#in(0.7, () => this.#say(() => this.#voice.say('Hm.', { mood: 'warm', habit: 'none' })));
      this.#in(3.4, () => this.#become('calm'));
      if (!this.#hummed) this.#in(6, () => this.#say(() => this.#voice.habit('hum')));
      this.#hummed = true;
    }
  }

  step(dt: number, ear: Listener, signals: Signals): void {
    this.#react(ear, signals.engine.starter > 0.05);
    let posed = 0;
    this.#twos.pass(dt, (step) => {
      if (posed === 0) this.#sign.relax();
      posed = step;
      const due = this.#plan.filter(({ at }) => at <= step);
      this.#plan = this.#plan.filter(({ at }) => at > step);
      for (const one of due) one.do();
      if (this.#mood === 'calm' && ear.runs === 0 && step > this.#thirsty) {
        this.#thirsty = step + THIRST;
        this.#drink();
      }
    });
    this.#puppet.pass(dt);
    if (posed > 0) this.#sign.pose(posed);
    const mouth = this.#voice.update(dt);
    this.model.pose('speaking', mouth.open * 0.8);
    // The stool stands on the same floor as the car, and a glass of tea is the finest instrument in the shop.
    const { amp, uneven } = signals.shake;
    (this.#tea.uniforms.uStir as { value: number }).value = 0.02 + amp * (0.9 + 5 * uneven) + ear.noise * 0.25;
  }

  /** Down in two poses, up in three. `to` is how much of his look is left at the bottom of it, `up` how much there is of it. */
  #nod(after: number, to: number, up = 0.95): void {
    this.#in(after, () => this.#cue('look_up', to, 2));
    this.#in(after + 0.2, () => this.#cue('look_up', up, 3));
  }

  /** For good. */
  stop(): void {
    this.#voice.stop();
  }

  refine(camera: PerspectiveCamera, fine: boolean): void {
    this.#puppet.refine(camera, fine);
  }
}
