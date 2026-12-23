/**
 * The rod at the ear.
 *
 *   const rod = new Rod(sound, run);
 *   rod.touch('alternator');            // the blade meets metal: the world goes dull, the iron speaks
 *   rod.hear(signals(run));             // every frame, also while it isn't touching anything
 *   rod.lift();
 *
 * It says how loud everything is *in this piece of metal*, by the same `reach` that `observe` and
 * the Scribbler's needle go by. It never says which piece is the right one.
 */
import type { NodeId, Signals } from '../sim/index.ts';
import { ROD_SEATS } from './dsp/noise-rod.ts';
import type { RodNote, RodParams } from './dsp/noise-rod.ts';
import type { AudioGraph, BusId, VoiceHandle } from './graph.ts';
import { Listener, QUEUE, Seats, pieceAt } from './machine.ts';
import type { Metal } from './machine.ts';

/** What still gets past the wood and the finger in the other ear. The radio stops. */
export const LEFT: Readonly<Partial<Record<BusId, number>>> = {
  engine: 0.16, hands: 0.3, street: 0.12, voices: 0.55, music: 0,
};

/** The engine's own pushes on its bearings, and its breath in the exhaust, get two seats of their own. */
const OWN = 2;
/** Below this nothing is left of a noise by the time it gets here. */
const FAINT = 0.012;

/** What the rod hears, without a browser. */
export class InIron {
  readonly #metal: Metal;
  readonly #listener = new Listener();
  readonly #seats = new Seats(ROD_SEATS - OWN);

  constructor(metal: Metal) {
    this.#metal = metal;
  }

  hear(signals: Signals, node: NodeId, ahead = 0): Pick<RodParams, 'piece' | 'notes'> {
    const { reach } = this.#metal.plan;
    const all = this.#listener.gather(signals, ahead).map((group) => {
      const share = reach.get(group.at)?.get(node) ?? 0;
      return { key: group.key, share, note: group.note, heard: group.loud * share };
    });
    const by = new Map(all.map((one) => [one.key, one]));
    const notes: (RodNote | null)[] = this.#seats.seat(all.filter(({ heard }) => heard > FAINT)).map((key) => {
      const one = key === null ? undefined : by.get(key);
      return one === undefined ? null : { ...one.note, share: one.share };
    });
    return { piece: pieceAt(node), notes: [...notes, ...this.#own(signals, node, ahead)] };
  }

  /** The heartbeat of the machine: every push, as strong as it was. A dead cylinder leaves a hole. */
  #own({ rpm, crank, cyl, load }: Signals, node: NodeId, ahead: number): RodNote[] {
    const { spec, plan: { reach } } = this.#metal;
    const block = spec.slots[spec.engine.block]!.node;
    const { tail } = spec.exhaust;
    const turning = rpm > 20;
    const note = (id: number, kind: 'push' | 'breath', from: NodeId, late: number, strong: number): RodNote => ({
      id, kind, piece: pieceAt(from), at: ((crank + (rpm / 60) * ahead) / 2) % 1, hz: turning ? rpm / 120 : 0,
      beats: turning ? cyl.map(({ push }, i) => ({
        late: ((spec.engine.cylinders[i]!.fires + late) % 2) / 2, loud: strong * (0.12 + 0.88 * Math.min(1, push)) * (0.4 + 0.9 * load),
      })) : [],
      bright: 0.2, rough: 0.25, strike: 0, share: reach.get(from)?.get(node) ?? 0,
    });
    // It burns a moment after the spark, and breathes out half a turn later.
    return [note(-1, 'push', block, 0.03, 0.2), note(-2, 'breath', tail, 0.55, 0.3)];
  }
}

const HUSHED: readonly null[] = Array.from({ length: ROD_SEATS }, () => null);

export class Rod {
  readonly #graph: AudioGraph;
  readonly #voice: VoiceHandle<'rod'>;
  readonly #iron: InIron;
  #node: NodeId | null = null;
  #touches = 0;
  /** So that the voice is told once, and not every frame, that there is nothing. */
  #silent = true;

  constructor(graph: AudioGraph, metal: Metal) {
    this.#graph = graph;
    this.#iron = new InIron(metal);
    this.#voice = graph.voice('rod');
  }

  /** Where the blade stands, null in the air. */
  get at(): NodeId | null {
    return this.#node;
  }

  /** Puts the blade on a piece of metal. From one to the next it may go without `lift`. */
  touch(node: NodeId): void {
    if (node === this.#node) return;
    if (this.#node === null) this.#graph.cover(LEFT);
    this.#node = node;
    this.#touches++;
  }

  lift(): void {
    if (this.#node === null) return;
    this.#node = null;
    this.#voice.set({ touch: 0 });
    this.#graph.cover(null);
  }

  hear(signals: Signals): void {
    if (this.#node === null) {
      if (!this.#silent) this.#voice.set({ notes: HUSHED });
      this.#silent = true;
      return;
    }
    this.#silent = false;
    // Where the blade is goes out together with what is heard there.
    this.#voice.set({ touch: this.#touches, ...this.#iron.hear(signals, this.#node, this.#graph.latency + QUEUE) });
  }

  stop(): void {
    this.lift();
    this.#voice.stop();
  }
}
