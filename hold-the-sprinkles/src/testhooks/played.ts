// Points of the reference player's shift that this run of the browser tests has played already, before its pages were opened
// (tests/e2e/played.ts): a page that is handed them puts one on screen at once, where it would play up to four and a half hours of
// the shift to it (half a minute's work, and most of what some tests did). A page that is handed none plays, as always.

import { inflateSync } from 'three/examples/jsm/libs/fflate.module.js';
import { pointKey, type Fixture, type PointName } from '../../tools/balance/fixtures.ts';
import { HOUSE_SEED } from '../content/zones.ts';
import { attachSim, restoreState, type InputFrame, type SaveHeader, type World } from '../sim/index.ts';

/** One point as it is handed over: the state as a save holds it, its parts deflated and in base64, and the hash it must come to. */
export interface PlayedPoint {
  header: SaveHeader;
  regions: string[];
  tileDone: string;
  /** The reference player's last input. */
  input: InputFrame;
  hash: string;
}

const bytes = (text: string): Uint8Array => inflateSync(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)));

/** The point `name` out of those handed to the page (window.__htsPlayed), or null when it is not among them. */
export function playedPoint(name: PointName, seed: number | undefined, ticket: boolean, worldFor: (seed: number) => World): Fixture | null {
  if ((seed ?? HOUSE_SEED) !== HOUSE_SEED) return null;
  const p = (window as unknown as { __htsPlayed?: Record<string, PlayedPoint> }).__htsPlayed?.[pointKey(name, ticket)];
  if (!p) return null;
  const world = worldFor(HOUSE_SEED);
  const sim = attachSim(world, restoreState(world, p.header, p.regions.map(bytes), bytes(p.tileDone)));
  return { sim, input: { ...p.input } };
}
