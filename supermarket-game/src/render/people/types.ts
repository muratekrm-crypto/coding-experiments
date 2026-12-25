/**
 * What others can ask of the people on the screen. This file is the agreement between those who draw them (this folder)
 * and those who aim at them, talk to them, serve them and give them a voice.
 */
import type { Matrix4 } from 'three';
import type { Brows, Voice } from './face';

export interface People {
  has(id: number): boolean;
  /**
   * Where somebody stands in the last picture, for whoever aims at them or walks round them. That is up to 0.15 s behind
   * the state, and more for somebody who has to get up from one knee first or is far away and out of sight. null if there
   * is no such body.
   */
  place(id: number): Readonly<{ x: number; z: number; heading: number }> | null;
  /** The outline around somebody one can talk to. */
  highlight(id: number, isOn: boolean): void;
  /** Not in the picture for a while, with everything they carry: they stand in the way of borrowed eyes. */
  show(id: number, isShown: boolean): void;
  /** One looks out of the eyes of somebody: their own head, and what is worn on it, is not in the picture. null: all have their heads again. */
  lend(id: number | null): void;
  /** Whose mouth moves with this voice: a function that says how loud it is, 0 to 1. null when it is silent again. */
  voice(id: number, level: Voice | null): void;
  /** The brows go up, or are drawn together, on top of what the mood does, until they are told null. For whoever knows what is being said. */
  brows(id: number, how: Brows): void;
  /** Somebody looks at a point in the room, whatever the mind is at; null ends it. */
  lookAt(id: number, at: { x: number; y: number; z: number } | null): void;
  /**
   * The basket on the arm of somebody comes from this place in the room, or goes there: say it in the moment in which the
   * state has it on the arm, or no longer. Without it the basket is there, or gone, at once. `heading` as for furniture.
   */
  bringBasket(id: number, way: 'from' | 'to', place: { x: number; y: number; z: number; heading?: number }): void;
  /**
   * The paper bag that somebody takes in the left hand stands at this place. Said at `till.paid`, the hand sets out for it and has
   * its cords at `till.bagTaken`; said at `till.bagTaken`, it is there at once. If nobody says it, the bag stands at `baskets.customer` of the till.
   */
  bringBag(id: number, place: { x: number; y: number; z: number; heading?: number }): void;
  /**
   * Copies where something of somebody is in the room into `target`: `crown`, `remark` above the head, `glasses` at the bridge
   * of the nose, `grip_l` and `grip_r` in the hands, `pen` for a `counter_pen` in the right hand, `basket` on the arm. False if
   * there is no such body, or no basket.
   */
  socket(id: number, name: string, target: Matrix4): boolean;
  /**
   * A package leaves the hand of somebody, and is drawn by whoever asks from now on: say it in the event in which the state
   * takes it from them. `target` gets where it was in the room; of a few that are alike it is the one nearest to what stood
   * in there. False if they hold nothing like it.
   */
  handOver(id: number, product: string, target: Matrix4): boolean;
  /** From now on so many coins come out of the hand that somebody has over a tray, one every so many seconds: it stays there for as long. */
  countsOut(id: number, pieces: number, every: number): void;
}

declare module '../view' {
  interface View {
    /** Set by the module `people`. Not there on stages without people. */
    people?: People;
  }
}
