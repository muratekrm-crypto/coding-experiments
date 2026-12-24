/** What everybody may stir up: `ctx.view.fx`. docs/architecture.md 7.16 has examples. */
import type { Ink } from '../../data/types';

export interface Spot3 {
  x: number;
  y: number;
  z: number;
}

export interface Puff {
  /** Dust of cardboard unless given. */
  ink?: Ink;
  /** Metres across when it has swollen. */
  size?: number;
  /** Clouds in it, 1 to 6. */
  count?: number;
  /** Metres per second at which it is pushed away; it soon stops. */
  out?: Spot3;
  /** Metres to each side over which it begins, across `out` and level: dust along the edge of a board. */
  wide?: number;
  /** How thick it is, 0 to 1. */
  strength?: number;
  /** Seconds until nothing is seen of it. */
  lasts?: number;
}

export interface Scraps {
  /** Paper sails, cardboard falls. */
  of: 'paper' | 'card';
  ink?: Ink;
  /** 1 to 12. */
  count?: number;
  /** Metres. */
  size?: number;
  /** Metres per second at which they set off. */
  out?: Spot3;
  /** Height of the floor or board on which they come to lie. */
  floor?: number;
  /** Seconds from the beginning until they are gone. */
  lasts?: number;
}

export interface Motes {
  ink?: Ink;
  /** 1 to 16. */
  count?: number;
  /** Metres to every side over which they begin. */
  loose?: number;
  /** Metres per second at which they set off; they soon only hang. */
  out?: Spot3;
  /** How clearly one sees them out of the sun, 0 to 1. In it they glint. */
  strength?: number;
  lasts?: number;
}

export interface Fx {
  /** A small cloud of dust that swells, stands still and is gone. */
  puff(at: Spot3, puff?: Puff): void;
  /** Fine specks that hang in the air, turn, and catch the light. */
  motes(at: Spot3, motes?: Motes): void;
  /** Scraps that fly off, tumble, come to lie and are gone. */
  scraps(at: Spot3, scraps: Scraps): void;
  /** How many clouds and scraps one sees at this moment. */
  readonly count: number;
}

declare module '../view' {
  interface View {
    /** Set by the module `fx`. Not there on stages without it. */
    fx?: Fx;
  }
}
