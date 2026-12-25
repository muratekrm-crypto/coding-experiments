// What a steady frame allocates, by the source line that asks for it, for the specs that hold it to a limit
// (allocation.spec.ts, job M7-10).
//
// The whole game runs, the renderer's own submission with it (three.js sorts, sets its uniforms and calls WebGL as it
// always does): only the calls that make the graphics card paint do nothing (paint.ts, noPainting), because here that is a
// processor, and takes most of a frame's time. Bytes are read with Chromium's sampling heap profiler, which counts
// what is allocated and collected again too; each sample is put down to its line of the source by the test build's
// source maps. The reference player's hands (tools/, src/testhooks/) are the tests' own and are not counted.
//
// Two kinds of bytes are told apart. Things are what the code makes: objects, lists, closures, texts. Numbers are the
// engine's own doing: one with a fraction, handed to a function that is not compiled into its caller, or worked out in
// code not compiled yet, is put on the heap in a box of its own. How many boxes there are depends on what the engine
// has compiled so far, and the same build at the same moment of the shift came to 21 KB a frame in one run and 35 in the
// next, things and numbers together. Counted by themselves, the things are the same to a few in a hundred every time (D482).

import { readFileSync, readdirSync } from 'node:fs';
import { SourceMap, type SourceMapPayload } from 'node:module';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import type { FixtureName } from '../../tools/balance/fixtures.ts';

const ASSETS = fileURLToPath(new URL('../../dist-test/assets/', import.meta.url));
/** On average one sample every this many bytes: fine enough to see a function that makes a hundred bytes a frame. */
const SAMPLE_BYTES = 512;
/**
 * A number's box: a word that says what it is, and its eight bytes. Hardly anything else is as small. The profiler gives
 * a sample the bytes of all the things of its size that it stands for (V8: ScaleSample), so the size tells the kind.
 */
const BOX_BYTES = 12;
const BOX_SAMPLE = BOX_BYTES * Math.floor(1 / (1 - Math.exp(-BOX_BYTES / SAMPLE_BYTES)) + 0.5);

/** The test build open and at work, the display's clock in the test's hands. */
export async function openPage(page: Page): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.compiled());
  await page.click('.overlay');
  await page.evaluate(() => window.__hts!.freeze(true));
}

/**
 * The reference player's shift at `name` put on screen, with nothing painted from here on. The page plays it for itself,
 * even in a run that has it played already (played.ts): so the engine has compiled the rules by then, as it has for a
 * player, and this file run by itself measures the same thing as the whole step does.
 */
export async function stand(page: Page, name: FixtureName): Promise<void> {
  await page.evaluate((name) => {
    delete (window as unknown as { __htsPlayed?: unknown }).__htsPlayed;
    window.__hts!.fixture(name);
    (window as unknown as { __noPaint: boolean }).__noPaint = true;
  }, name);
}

export interface Run {
  frames: number;
  /** WebGL draw calls of the last frame. */
  calls: number;
  remaining: number;
}

/** Play on for `secs`, sixty frames a second, with the reference player's hands. */
export async function playOn(page: Page, secs: number): Promise<Run> {
  return page.evaluate((secs) => {
    const h = window.__hts!;
    const r = h.drive(secs, { fps: 60 });
    return { frames: r.frames, calls: (h.render() as unknown as { calls: number }).calls, remaining: r.remaining };
  }, secs);
}

/** Bytes a frame of what the code makes, and of the numbers the engine puts in boxes for it. */
export interface Bytes {
  things: number;
  numbers: number;
}

export interface Allocated extends Run {
  /** The game's own code, the libraries' (three.js), and the band's (below). */
  own: Bytes;
  library: Bytes;
  band: Bytes;
  /** By function, most things first: where it is in the source, and whether it is the game's own. */
  by: ({ at: string; own: boolean } & Bytes)[];
}

interface Node {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number };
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

/** Play on for `secs` as playOn does (or go on as `go` does), and say what every frame of it allocated. */
export async function allocated(page: Page, secs: number, go: (page: Page, secs: number) => Promise<Run> = playOn): Promise<Allocated> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: SAMPLE_BYTES, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const run = await go(page, secs);
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  await cdp.detach();
  /** The bytes the samples of each node of the tree of calls stand for. */
  const taken = new Map<number, Bytes>();
  for (const s of profile.samples) {
    const x = taken.get(s.nodeId) ?? { things: 0, numbers: 0 };
    x[s.size === BOX_SAMPLE ? 'numbers' : 'things'] += s.size;
    taken.set(s.nodeId, x);
  }
  const bytes = new Map<string, { own: boolean } & Bytes>();
  /** `from`: the nearest function of the build above, which what the browser's own functions allocate is put down to. */
  const walk = (n: Node, from: string, hands: boolean): void => {
    const e = mapOf(n.callFrame.url)?.findEntry(n.callFrame.lineNumber, n.callFrame.columnNumber);
    if (e && 'originalSource' in e) {
      const file = e.originalSource.replace(/^(\.\.\/)+/, '');
      const name = (e as { name?: string }).name ?? n.callFrame.functionName;
      from = `${file}:${e.originalLine + 1} ${name}`;
      hands ||= file.startsWith('tools/');
    }
    const here = taken.get(n.id);
    if (here && !hands && from !== '' && !from.startsWith('src/testhooks/')) {
      const x = bytes.get(from) ?? { own: from.startsWith('src/'), things: 0, numbers: 0 };
      x.things += here.things;
      x.numbers += here.numbers;
      bytes.set(from, x);
    }
    for (const c of n.children) walk(c, from, hands);
  };
  walk(profile.head as Node, '', false);
  const by = [...bytes].map(([at, x]) => ({ at, own: x.own, things: x.things / run.frames, numbers: x.numbers / run.frames })).sort((a, b) => b.things - a.things);
  const sum = (which: (x: (typeof by)[number]) => boolean): Bytes => {
    const s = { things: 0, numbers: 0 };
    for (const x of by) {
      if (!which(x)) continue;
      s.things += x.things;
      s.numbers += x.numbers;
    }
    return s;
  };
  return { ...run, own: sum((x) => x.own && !isBand(x.at)), library: sum((x) => !x.own), band: sum((x) => isBand(x.at)), by };
}

/** The game's own functions that allocate the most of `kind` in a frame, the first `n`, a line each. */
export const listed = (r: Allocated, kind: keyof Bytes, n: number): string =>
  r.by
    .filter((x) => x.own && !isBand(x.at))
    .sort((a, b) => b[kind] - a[kind])
    .slice(0, n)
    .map((x) => `  ${x[kind].toFixed(0).padStart(6)}  ${x.at}`).join('\n');
