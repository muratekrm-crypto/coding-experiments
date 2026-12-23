/**
 * What is on. The stations play whether anybody listens or not: whoever turns the dial back to
 * one comes in wherever it has got to by now, so no piece ever begins twice in the same place.
 * After each piece a station is silent for one to four minutes. That is on purpose: the shop has
 * its own sounds, and a song is only worth something after a pause.
 */
import { STATIONS } from '../../content/music/stations.ts';
import type { Piece, Station } from '../../content/music/stations.ts';
import { Rand, clamp } from '../dsp/core.ts';
import { perform } from './player.ts';
import type { RadioParams } from './radio-voice.ts';
import { readScore } from './score.ts';
import type { Score } from './score.ts';
import type { Take } from './take.ts';

/** How far the dial may be off before a station is gone, in shares of the whole scale. */
const REACH = 0.045;
/** Seconds of silence after a piece. */
const PAUSE = [60, 240] as const;
/** Seconds the shop stays quiet after the rod is put down. A second look often follows. */
const PATIENCE = 1.6;

interface Slot {
  piece: Piece;
  seed: number;
  /** Seconds, on the clock of the radio. */
  from: number;
  until: number;
  /** When the next one begins. */
  next: number;
}

export interface OnAir {
  station: Station;
  /** Null while the station is silent. */
  piece: Piece | null;
  /** Second of the piece. */
  at: number;
  /** Seconds until something changes. */
  left: number;
}

export interface RadioOptions {
  /** Where the parameters go: `handle.set` of a `radio` voice. */
  send(params: Partial<RadioParams>): void;
  /** Another seed is another day. */
  seed: number;
  dial?: number;
  volume?: number;
}

export class RadioSet {
  readonly #send: (params: Partial<RadioParams>) => void;
  readonly #chances: readonly Rand[];
  readonly #slots: Slot[];
  readonly #scores = new Map<Piece, Score>();
  #clock = 0;
  #dial: number;
  #volume: number;
  #playing: Slot | null = null;
  #takes = 0;
  #held = false;
  /** Seconds since the rod was put down. */
  #since = Infinity;

  constructor({ send, seed, dial = STATIONS[0]!.dial, volume = 0.5 }: RadioOptions) {
    this.#send = send;
    this.#dial = dial;
    this.#volume = volume;
    this.#chances = STATIONS.map((_, i) => new Rand(seed * 6007 + i * 15013 + 3));
    this.#slots = STATIONS.map((station, i) => {
      // The day began before the shutter went up.
      const slot = this.#slot(station, this.#chances[i]!, 0, null);
      const early = this.#chances[i]!.unit() * 0.7 * (slot.until - slot.from);
      return { ...slot, from: -early, until: slot.until - early, next: slot.next - early };
    });
    this.#tell();
  }

  #score(piece: Piece): Score {
    let score = this.#scores.get(piece);
    if (!score) this.#scores.set(piece, score = readScore(piece.score));
    return score;
  }

  #take(piece: Piece, seed: number): Omit<Take, 'id'> {
    return perform(this.#score(piece), { seed }).take;
  }

  #slot(station: Station, chance: Rand, from: number, last: Piece | null): Slot {
    const others = station.pieces.filter((piece) => piece !== last);
    const choice = others.length > 0 ? others : station.pieces;
    const piece = choice[Math.min(choice.length - 1, Math.floor(chance.unit() * choice.length))]!;
    const seed = 1 + Math.floor(chance.unit() * 1e6);
    const until = from + this.#take(piece, seed).seconds;
    return { piece, seed, from, until, next: until + PAUSE[0] + (PAUSE[1] - PAUSE[0]) * chance.unit() };
  }

  /** Station the dial is nearest to, and how far off it is, 0 on it and 1 out of reach. */
  #near(): { index: number; off: number } {
    let index = 0;
    STATIONS.forEach(({ dial }, i) => {
      if (Math.abs(dial - this.#dial) < Math.abs(STATIONS[index]!.dial - this.#dial)) index = i;
    });
    return { index, off: clamp(Math.abs(STATIONS[index]!.dial - this.#dial) / REACH, 0, 1) };
  }

  /** The position of the dial, 0 to 1. */
  get dial(): number {
    return this.#dial;
  }

  get volume(): number {
    return this.#volume;
  }

  tune(dial: number): void {
    this.#dial = clamp(dial, 0, 1);
    this.#tell();
  }

  /** The volume knob, 0 to 1. The last bit before 0 switches it off. */
  turn(volume: number): void {
    this.#volume = volume < 0.03 ? 0 : clamp(volume, 0, 1);
    this.#tell();
  }

  /** While the player listens with the rod the radio makes room, and comes back softly. */
  hush(on: boolean): void {
    if (on === this.#held) return;
    this.#held = on;
    this.#since = 0;
    if (on) this.#send({ present: 0, fade: 0.45 });
  }

  /** Once sound has begun: the stations have been playing since long before the first click. */
  catchUp(): void {
    this.#playing = null;
    this.#tell();
  }

  tick(seconds: number): void {
    this.#clock += seconds;
    STATIONS.forEach((station, i) => {
      while (this.#clock >= this.#slots[i]!.next) this.#slots[i] = this.#slot(station, this.#chances[i]!, this.#slots[i]!.next, this.#slots[i]!.piece);
    });
    if (!this.#held && this.#since < PATIENCE && (this.#since += seconds) >= PATIENCE) this.#send({ present: 1, fade: 4 });
    this.#follow();
  }

  /** Null between the stations and when it is off. */
  get onAir(): OnAir | null {
    const { index, off } = this.#near();
    if (off >= 1 || this.#volume === 0) return null;
    const { piece, from, until, next } = this.#slots[index]!;
    const plays = this.#clock < until;
    return { station: STATIONS[index]!, piece: plays ? piece : null, at: this.#clock - from, left: (plays ? until : next) - this.#clock };
  }

  /** Brings the right piece on, in the middle if it is already running. */
  #follow(): void {
    const { index, off } = this.#near();
    const slot = this.#slots[index]!;
    const wanted = off < 1 && this.#volume > 0 && this.#clock < slot.until ? slot : null;
    if (wanted === this.#playing) return;
    this.#playing = wanted;
    this.#send(wanted ? { take: { id: ++this.#takes, ...this.#take(wanted.piece, wanted.seed) }, from: this.#clock - wanted.from } : { take: null });
  }

  #tell(): void {
    const { index, off } = this.#near();
    this.#send({
      volume: this.#volume,
      signal: (1 - off) ** 0.6 * (1 - off * off),
      // Two carriers that nearly meet: the whistle falls to nothing as the dial comes home.
      whistle: off > 0.06 && off < 1 ? 2600 * off * off : 0,
      worn: STATIONS[index]!.worn,
    });
    this.#follow();
  }
}
