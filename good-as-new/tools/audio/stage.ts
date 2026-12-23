/**
 * The game's sound graph for Node: voices can be asked for, moved and turned down through the same
 * calls, and `play` gives what the listener hears. Distance, echo, room and limiter are those of
 * the game; the browser's finer 3D panning is replaced by left and right.
 */
import type { Voice } from '../../src/audio/dsp/core.ts';
import type { AudioGraph, PlaceId, Spot, VoiceHandle, VoiceOptions } from '../../src/audio/graph.ts';
import { BEHIND_GLASS, BUS_GAIN, GLASS, IN_WORLD, distanceGain, echoGain } from '../../src/audio/worklet/levels.ts';
import type { BusId } from '../../src/audio/worklet/levels.ts';
import { Limiter, Room } from '../../src/audio/worklet/room.ts';
import { VOICES } from '../../src/audio/worklet/voices.ts';
import type { VoiceKind, VoiceParams } from '../../src/audio/worklet/voices.ts';
import { shelf } from './mix.ts';

/** What the worklet gets asked for at a time. */
export const QUANTUM = 128;

interface Output {
  spot: Spot | null;
  buffer: Float32Array;
  /** Gains left, right and into the room at the end of the last quantum. */
  now: Float64Array;
  jump: boolean;
}

interface Player {
  kind: VoiceKind;
  voice: Voice<object>;
  bus: BusId;
  level: number;
  outputs: Output[];
  buffers: Float32Array[];
  /** Percent of the time that was rendered. */
  spent: bigint;
}

export class Stage {
  readonly state = 'running';
  readonly latency = 0;
  readonly rate: number;
  readonly #players = new Set<Player>();
  readonly #levels = new Map<BusId, number>();
  readonly #room: Room;
  readonly #limiter: Limiter;
  readonly #send = new Float32Array(QUANTUM);
  readonly #glass: [Float32Array, Float32Array, Float32Array] = [new Float32Array(QUANTUM), new Float32Array(QUANTUM), new Float32Array(QUANTUM)];
  readonly #panes: readonly ((x: Float32Array) => void)[];
  #place: PlaceId = 'shop';
  #ear: { at: Spot; ahead: Spot } = { at: [0, 1.6, 0], ahead: [0, 0, -1] };
  #rendered = 0;

  constructor(rate = 48000) {
    this.rate = rate;
    this.#room = new Room(rate);
    this.#limiter = new Limiter(rate);
    this.#panes = this.#glass.map(() => shelf(rate, GLASS));
  }

  /** The same thing under the name the game knows it by. */
  get graph(): AudioGraph {
    return this as unknown as AudioGraph;
  }

  /** Percent of one core so far, by voice. */
  get cost(): Map<VoiceKind, number> {
    const sums = new Map<VoiceKind, number>();
    for (const { kind, spent } of this.#players) sums.set(kind, (sums.get(kind) ?? 0) + (Number(spent) / 1e7) / (this.#rendered / this.rate));
    return sums;
  }

  listen(at: Spot, ahead: Spot): void {
    this.#ear = { at, ahead };
  }

  place(place: PlaceId): void {
    this.#place = place;
    this.#room.set(place);
  }

  level(bus: BusId, gain: number): void {
    this.#levels.set(bus, gain);
  }

  voice<K extends VoiceKind>(kind: K, { bus = VOICES[kind].bus, spots = {}, level = 1 }: VoiceOptions = {}): VoiceHandle<K> {
    const voice = VOICES[kind].make(this.rate) as Voice<object>;
    const outputs = voice.outputs.map((name) => ({ spot: spots[name] ?? null, buffer: new Float32Array(QUANTUM), now: new Float64Array(3), jump: true }));
    const player: Player = { kind, voice, bus, level, outputs, buffers: outputs.map(({ buffer }) => buffer), spent: 0n };
    this.#players.add(player);
    return {
      set: (params: Partial<VoiceParams[K]>) => voice.set(params),
      move: (name, spot, glide) => {
        const output = outputs[voice.outputs.indexOf(name)];
        if (!output) return;
        output.spot = spot;
        if (glide === 0) output.jump = true;
      },
      level: (gain) => {
        player.level = gain;
      },
      stop: () => this.#players.delete(player),
    };
  }

  /** One quantum, added to `left` and `right`. */
  play(left: Float32Array, right: Float32Array): void {
    const n = QUANTUM;
    const send = this.#send;
    const [glassLeft, glassRight, glassSend] = this.#glass;
    send.fill(0);
    for (const pane of this.#glass) pane.fill(0);
    const cabin = this.#place === 'cabin';
    // As long as the browser takes for a glide.
    const k = 1 - Math.exp(-n / this.rate / 0.01);
    const to = new Float64Array(3);
    for (const player of this.#players) {
      for (const buffer of player.buffers) buffer.fill(0);
      const before = process.hrtime.bigint();
      player.voice.render(player.buffers, n);
      player.spent += process.hrtime.bigint() - before;
      const behind = cabin && BEHIND_GLASS[player.bus];
      const [l, r, e] = behind ? [glassLeft, glassRight, glassSend] : [left, right, send];
      for (const output of player.outputs) {
        this.#gains(output.spot, player, to);
        const { now, buffer } = output;
        if (output.jump) now.set(to);
        output.jump = false;
        const [a, b, c] = [now[0]!, now[1]!, now[2]!];
        for (let i = 0; i < 3; i++) now[i]! += (to[i]! - now[i]!) * k;
        const [da, db, dc] = [(now[0]! - a) / n, (now[1]! - b) / n, (now[2]! - c) / n];
        for (let i = 0; i < n; i++) {
          const x = buffer[i]!;
          if (x === 0) continue;
          l[i] = l[i]! + x * (a + da * i);
          r[i] = r[i]! + x * (b + db * i);
          e[i] = e[i]! + x * (c + dc * i);
        }
      }
    }
    if (cabin) {
      this.#panes.forEach((pane, i) => pane(this.#glass[i]!));
      for (let i = 0; i < n; i++) {
        left[i] = left[i]! + glassLeft[i]!;
        right[i] = right[i]! + glassRight[i]!;
        send[i] = send[i]! + glassSend[i]!;
      }
    }
    this.#room.render(send, left, right, n);
    this.#limiter.render(left, right, n);
    this.#rendered += n;
  }

  #gains(spot: Spot | null, { bus, level }: Player, to: Float64Array): void {
    const gain = level * BUS_GAIN[bus] * (this.#levels.get(bus) ?? 1);
    if (!spot) {
      to.set([gain, gain, IN_WORLD[bus] ? gain : 0]);
      return;
    }
    const { at, ahead } = this.#ear;
    const [x, y, z] = [spot[0] - at[0], spot[1] - at[1], spot[2] - at[2]];
    const metres = Math.hypot(x, y, z);
    const side = ((z * ahead[0] - x * ahead[2]) / (Math.hypot(x, z) || 1)) * 0.5;
    const angle = ((side + 1) * Math.PI) / 4;
    const direct = gain * distanceGain(metres) * Math.SQRT2;
    to.set([direct * Math.cos(angle), direct * Math.sin(angle), IN_WORLD[bus] ? gain * echoGain(metres) : 0]);
  }
}
