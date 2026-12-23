/**
 * Decides which gesture a press becomes. Whoever has something that can be worked on says so with
 * `on`, and is asked at every press whether it's meant. Several gestures may want the same press:
 *
 * - One that is left alone begins with the first movement, in the same frame.
 * - Of several, the first that can only be itself wins, and hears of everything since the press.
 *   A click is what's left if the button comes up before that.
 */
import { Vector2 } from 'three';
import type { Pointer } from '../pointer.ts';
import { rub, sweep } from './across.ts';
import { Pace } from './pace.ts';
import { pull } from './pull.ts';
import { turn, wrap } from './round.ts';
import { click, hold } from './still.ts';
import type { GestureKind, GestureTypes, MakeRecogniser, Press, Recogniser, Report, Sample } from './types.ts';

const MAKE: { readonly [K in GestureKind]: MakeRecogniser<K> } = { click, hold, pull, turn, sweep, rub, wrap };

/** `T` is what a sweep collects; the others have no use for it. */
export interface GestureHandler<K extends GestureKind, T = unknown> {
  /** Asked at every press: what to recognise, or null when the press isn't for you. */
  grab(press: Press): GestureTypes<T>[K]['spec'] | null;
  /** It's this gesture. The first `move` follows in the same frame. */
  begin?(press: Press): void;
  /** Once a frame, also while the hand is still, and once more right before `end`. */
  move?(report: GestureTypes<T>[K]['report']): void;
  /** Done: the button came up, or the goal was reached. */
  end?(report: GestureTypes<T>[K]['report']): void;
  /** Taken back, or something came in between. What was begun should go back or stay as it is. */
  cancel?(report: GestureTypes<T>[K]['report']): void;
}

interface Candidate {
  readonly kind: GestureKind;
  readonly handler: GestureHandler<GestureKind>;
  readonly recogniser: Recogniser;
}

export class Gestures {
  readonly #pointer: Pointer;
  #handlers: readonly { kind: GestureKind; handler: GestureHandler<GestureKind> }[] = [];
  #press: Press | null = null;
  #last: Sample | null = null;
  #pace: Pace | null = null;
  #candidates: readonly Candidate[] = [];
  #active: Candidate | null = null;

  constructor(pointer: Pointer) {
    this.#pointer = pointer;
  }

  /** The gesture going on, once it's clear which. */
  get active(): GestureKind | null {
    return this.#active?.kind ?? null;
  }

  /** Whether somebody wants the press that's going on, so nothing else should come of it. */
  get busy(): boolean {
    return this.#active !== null || this.#candidates.length > 0;
  }

  /** The newest is asked first and wins a tie. Returns the function that ends it. */
  on<K extends GestureKind, T = unknown>(kind: K, handler: GestureHandler<K, T>): () => void {
    const entry = { kind, handler: handler as unknown as GestureHandler<GestureKind> };
    this.#handlers = [entry, ...this.#handlers];
    return () => {
      if (this.#active?.handler === entry.handler) this.cancel();
      this.#handlers = this.#handlers.filter((other) => other !== entry);
      this.#candidates = this.#candidates.filter((other) => other.handler !== entry.handler);
    };
  }

  // ---- Fed by the player, in the order things happened

  /** True when somebody wants it. */
  press(t: number): boolean {
    this.cancel();
    const press: Press = { ...this.#sample(t), mode: this.#pointer.mode };
    [this.#press, this.#last, this.#pace] = [press, press, new Pace(press)];
    const candidates: Candidate[] = [];
    for (const { kind, handler } of this.#handlers) {
      const spec = handler.grab(press);
      if (spec === null) continue;
      const make = MAKE[kind] as (...args: [typeof spec, Press, Pointer]) => Recogniser;
      candidates.push({ kind, handler, recogniser: make(spec, press, this.#pointer) });
    }
    this.#candidates = candidates;
    return this.busy;
  }

  move(t: number): void {
    if (!this.busy) return;
    const sample = this.#sample(t);
    this.#last = sample;
    this.#pace?.add(sample);
    this.#ask((recogniser) => recogniser.add(sample));
  }

  release(t: number): void {
    if (!this.busy) return;
    const chosen = this.#active ?? this.#candidates.find(({ kind, recogniser }) => kind !== 'click' && recogniser.sure)
      ?? this.#candidates.find(({ kind }) => kind === 'click') ?? this.#candidates.find(({ recogniser }) => recogniser.complete);
    if (chosen === undefined) return this.#clear();
    if (this.#active === null) this.#begin(chosen);
    if (chosen.recogniser.complete) this.#finish('end', t);
    else this.#finish('cancel', t);
  }

  /** Once a frame, after everything that happened in it. */
  frame(t: number): void {
    if (!this.busy) return;
    this.#ask((recogniser) => recogniser.wait?.(t) ?? true);
    if (this.#active === null) {
      const ready = this.#candidates.find(({ recogniser }) => recogniser.sure)
        ?? (this.#candidates.length === 1 ? this.#candidates.find(({ recogniser }) => recogniser.begun) : undefined);
      if (ready === undefined) return;
      this.#begin(ready);
    }
    const active = this.#active as Candidate | null;
    if (active === null) return;
    if (active.recogniser.over) this.#finish('end', t);
    else active.handler.move?.(this.#report(active, t));
  }

  /** Ends whatever is going on without completing it. */
  cancel(t = this.#last?.t ?? 0): void {
    if (this.#active !== null) this.#finish('cancel', t);
    this.#clear();
  }

  // ----

  #sample(t: number): Sample {
    return { t, at: this.#pointer.at.clone(), ray: this.#pointer.ray() };
  }

  /** Lets go of everybody who says no. */
  #ask(question: (recogniser: Recogniser) => boolean): void {
    if (this.#active !== null) {
      if (!question(this.#active.recogniser)) this.cancel();
      return;
    }
    this.#candidates = this.#candidates.filter(({ recogniser }) => question(recogniser));
  }

  #begin(candidate: Candidate): void {
    this.#active = candidate;
    this.#candidates = [];
    candidate.handler.begin?.(this.#press!);
  }

  #finish(how: 'end' | 'cancel', t: number): void {
    const active = this.#active;
    if (active === null) return;
    const report = this.#report(active, t);
    // Cleared first, so a handler may start or cancel things itself.
    this.#clear();
    if (how === 'end') active.handler.move?.(report);
    active.handler[how]?.(report);
  }

  #clear(): void {
    this.#active = null;
    this.#candidates = [];
    this.#press = null;
  }

  #report({ recogniser }: Candidate, t: number): Report {
    const [press, last] = [this.#press!, this.#last!];
    const base: Report = {
      press, t: t - press.t, at: last.at, ray: last.ray, speed: this.#pace!.velocity(t, new Vector2()).length(),
    };
    return recogniser.report(base);
  }
}
