// The reference player's shift played once for a whole run of the browser tests (job M7-12).
//
// About ninety tests start from a fixture, and each page played the shift to it from a fresh game: half a minute for the
// late ones. With HTS_PLAY_ONCE=1 (as `npm run verify` runs them) the shift is played here once, before the first test, through every
// fixture's point (tools/balance/fixtures.ts, playPoints), and the pages are handed the states it passed. They are not stored
// fixtures: the brief wants them built "by replaying the reference policy's command log to those points, not from stored
// files, so that they survive every retune", and they are, by the same policy, in the same run; the file they pass through belongs to the run and goes
// with it. tests/e2e/game-fixtures.spec.ts holds what is handed over to what a page plays for itself, hash for hash.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import type { BrowserContext } from '@playwright/test';
import { REGIONS, encodeRegion, hashState, makeHeader } from '../../src/sim/index.ts';
import type { PlayedPoint } from '../../src/testhooks/played.ts';
import { FIXTURES, playPoints, type FixtureName, type PointName } from '../../tools/balance/fixtures.ts';

/** Where this run's points are, for its workers. */
const WHERE = 'HTS_PLAYED_FILE';

const packed = (b: Uint8Array): string => deflateRawSync(b).toString('base64');

export type Point = { name: PointName; ticket?: boolean };
/** Every fixture's point, and the ones with a ticket on the rail that tests ask for. */
const POINTS: Point[] = [...(Object.keys(FIXTURES) as FixtureName[]).map((name) => ({ name })), ...(['5min', '30min', '2h'] as const).map((name) => ({ name, ticket: true }))];

export function play(points: readonly Point[] = POINTS): Record<string, PlayedPoint> {
  const out: Record<string, PlayedPoint> = {};
  playPoints(points, (key, { sim, input }) => {
    out[key] = {
      header: makeHeader(sim.s),
      regions: Array.from({ length: REGIONS }, (_, r) => packed(encodeRegion(sim.world, sim.s, r))),
      tileDone: packed(sim.s.tileDone),
      input: { ...input },
      hash: hashState(sim.s),
    };
  });
  return out;
}

/** Playwright's global setup: play, when asked to, and clear up when the run is over. */
export default function setup(): (() => void) | void {
  if (process.env.HTS_PLAY_ONCE !== '1') return;
  const t0 = performance.now();
  const dir = mkdtempSync(join(tmpdir(), 'hts-played-'));
  const file = join(dir, 'points.js');
  writeFileSync(file, asScript(play()));
  process.env[WHERE] = file;
  console.log(`the reference player's shift played once for every page of this run: ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  return () => rmSync(dir, { recursive: true, force: true });
}

/** The page's script that takes the points in, beside any it has been given already. */
export const asScript = (points: Record<string, PlayedPoint>): string => `window.__htsPlayed = Object.assign(window.__htsPlayed ?? {}, ${JSON.stringify(points)});`;

let script: string | null = null;
/** Hand the points of this run, if it played them, to every page of `context`. */
export async function handOver(context: BrowserContext): Promise<void> {
  const file = process.env[WHERE];
  if (!file) return;
  script ??= readFileSync(file, 'utf8');
  await context.addInitScript({ content: script });
}
