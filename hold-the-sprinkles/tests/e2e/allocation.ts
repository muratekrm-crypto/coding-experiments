// What a steady frame costs, for the specs that hold it to a limit (allocation.spec.ts, job M7-10): the bytes it
// allocates, by the source line that asks for them, and the time its work takes.
//
// The whole game runs, the renderer's own submission with it (three.js sorts, sets its uniforms and calls WebGL as it
// always does): only the calls that make the graphics card paint do nothing (noPainting), because here that is a
// processor, and takes most of a frame's time. Bytes are read with Chromium's sampling heap profiler, which counts
// what is allocated and collected again too; each sample is put down to its line of the source by the test build's
// source maps. The reference player's hands (tools/, src/testhooks/) are the tests' own and are not counted.

import { readFileSync, readdirSync } from 'node:fs';
import { SourceMap, type SourceMapPayload } from 'node:module';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import type { FixtureName } from '../../tools/balance/fixtures.ts';

const ASSETS = fileURLToPath(new URL('../../dist-test/assets/', import.meta.url));
/** On average one sample every this many bytes: fine enough to see a function that makes a hundred bytes a frame. */
const SAMPLE_BYTES = 512;

/** Before the page's scripts: the calls that paint can be turned off (window.__noPaint). */
export async function noPainting(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: unknown[]) => void>;
    const w = window as unknown as { __noPaint: boolean };
    w.__noPaint = false;
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) {
      const call = gl[k];
      gl[k] = function (...a: unknown[]): void {
        if (!w.__noPaint) call.apply(this, a);
      };
    }
  });
}

/** The test build open and at work, the display's clock in the test's hands. */
export async function openPage(page: Page): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.click('.overlay');
  await page.evaluate(() => window.__hts!.freeze(true));
}

/** The reference player's shift at `name` put on screen, with nothing painted from here on. */
export async function stand(page: Page, name: FixtureName): Promise<void> {
  await page.evaluate((name) => {
    window.__hts!.fixture(name);
    (window as unknown as { __noPaint: boolean }).__noPaint = true;
  }, name);
}

export interface Run {
  frames: number;
  /** The page's own work in a frame, ms (the hands' thinking in it). */
  ms: number;
  /** WebGL draw calls of the last frame. */
  calls: number;
  remaining: number;
}

/** Play on for `secs`, sixty frames a second, with the reference player's hands. */
export async function playOn(page: Page, secs: number): Promise<Run> {
  return page.evaluate((secs) => {
    const h = window.__hts!;
    const r = h.drive(secs, { fps: 60 });
    return { frames: r.frames, ms: r.ms / r.frames, calls: (h.render() as unknown as { calls: number }).calls, remaining: r.remaining };
  }, secs);
}

export interface Allocated extends Run {
  /** Bytes a frame: the game's own code, the libraries' (three.js), and the band's (below). */
  own: number;
  library: number;
  band: number;
  /** Bytes a frame by function, most first: where it is in the source, and whether it is the game's own. */
  by: { at: string; own: boolean; bytes: number }[];
}

interface Node {
  callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number };
  selfSize: number;
  children: Node[];
}

/**
 * The band at the jukebox mixes a bar of music every few seconds by the sound's own clock, however fast the frames run
 * here, into buffers made once. It is no part of a frame, and until the engine has compiled its loops every number in
 * them goes through the heap: megabytes in one run and nothing in the next. It is told apart.
 */
const isBand = (at: string): boolean => at.startsWith('src/audio/band.ts');

const maps = new Map<string, SourceMap | null>();
/** The source map of a script of the test build, or null for anything else. */
function mapOf(url: string): SourceMap | null {
  const file = url.slice(url.lastIndexOf('/') + 1);
  let m = maps.get(file);
  if (m === undefined) {
    m = file !== '' && readdirSync(ASSETS).includes(`${file}.map`) ? new SourceMap(JSON.parse(readFileSync(`${ASSETS}${file}.map`, 'utf8')) as SourceMapPayload) : null;
    maps.set(file, m);
  }
  return m;
}

/** Play on for `secs` as playOn does, and say what every frame of it allocated. */
export async function allocated(page: Page, secs: number): Promise<Allocated> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: SAMPLE_BYTES, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const run = await playOn(page, secs);
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  await cdp.detach();
  const bytes = new Map<string, { own: boolean; bytes: number }>();
  /** `from`: the nearest function of the build above, which what the browser's own functions allocate is put down to. */
  const walk = (n: Node, from: string, hands: boolean): void => {
    const e = mapOf(n.callFrame.url)?.findEntry(n.callFrame.lineNumber, n.callFrame.columnNumber);
    if (e && 'originalSource' in e) {
      const file = e.originalSource.replace(/^(\.\.\/)+/, '');
      const name = (e as { name?: string }).name ?? n.callFrame.functionName;
      from = `${file}:${e.originalLine + 1} ${name}`;
      hands ||= file.startsWith('tools/');
    }
    if (n.selfSize > 0 && !hands && from !== '' && !from.startsWith('src/testhooks/')) {
      const x = bytes.get(from) ?? { own: from.startsWith('src/'), bytes: 0 };
      x.bytes += n.selfSize;
      bytes.set(from, x);
    }
    for (const c of n.children) walk(c, from, hands);
  };
  walk(profile.head as Node, '', false);
  const by = [...bytes].map(([at, x]) => ({ at, own: x.own, bytes: x.bytes / run.frames })).sort((a, b) => b.bytes - a.bytes);
  const sum = (which: (x: (typeof by)[number]) => boolean): number => by.reduce((n, x) => (which(x) ? n + x.bytes : n), 0);
  return { ...run, own: sum((x) => x.own && !isBand(x.at)), library: sum((x) => !x.own), band: sum((x) => isBand(x.at)), by };
}

/** The game's own allocations in a frame, the first `n`, a line each. */
export const listed = (r: Allocated, n: number): string =>
  r.by
    .filter((x) => x.own && !isBand(x.at))
    .slice(0, n)
    .map((x) => `  ${x.bytes.toFixed(0).padStart(6)}  ${x.at}`).join('\n');
