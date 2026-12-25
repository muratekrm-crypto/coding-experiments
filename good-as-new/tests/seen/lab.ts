/** Troubles to look at without a screen: the same frames as the game, and pictures of what the paper says. */
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { drive, fork, signals, stepCar } from '../../src/sim/index.ts';
import { Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry } from 'three';
import type { CarRun, CauseId, NodeId, Signals } from '../../src/sim/index.ts';
import { bring, coldIdle, hotIdle } from '../../tools/sim/lab.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { table } from '../car-view/lab.ts';
import { Scribe } from '../../src/world/fx/needle.ts';
import { pictureOf } from '../../src/world/fx/strip.ts';
import type { Strip } from '../../src/world/fx/strip.ts';

/** The mould of a pack, as the game loads it. */
export async function mould(name: string) {
  return table().of(await parsePack(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url))));
}

const STEP = 1 / 120;
const cars = new Map<string, CarRun>();

/** A car that idles with one thing wrong with it. Every caller gets one of its own. */
export function idling(cause: CauseId | null, hot = false): CarRun {
  const key = `${cause} ${hot}`;
  const known = cars.get(key) ?? (hot ? hotIdle : coldIdle)(bring(cause, 3));
  cars.set(key, known);
  return fork(known);
}

export type Log = { t: number; s: Signals }[];

/** Lives through `seconds` in frames of `frame` seconds. `log` has every step of the machine. */
export function watch(run: CarRun, seconds: number, frame: number, see: (s: Signals, dt: number, t: number) => void): Log {
  const log: Log = [];
  const steps = Math.round(frame / STEP);
  for (let n = 1; n * frame <= seconds + 1e-9; n++) {
    for (let k = 1; k <= steps; k++) {
      drive(run, STEP);
      stepCar(run, STEP);
      // `beats` of tools/audio puts a step where it begins.
      log.push({ t: (n - 1) * frame + k * STEP, s: signals(run) });
    }
    see((log.at(-1) as Log[number]).s, frame, n * frame);
  }
  return log;
}

/** What the Scribbler writes at a node of a car. */
export function strip(run: CarRun, node: NodeId, seconds = 2, frame = 1 / 60): { strip: Strip; log: Log } {
  const scribe = new Scribe(run);
  // The rod stands a moment before the paper runs.
  watch(run, 0.5, frame, (s, dt) => scribe.step(dt, s, node, 0));
  const log = watch(run, seconds, frame, (s, dt) => scribe.step(dt, s, node));
  const { rpm } = (log.at(-1) as Log[number]).s;
  return { strip: scribe.roll.tear({ node, heat: Math.round(run.car.heat.engine ?? 0), rpm: Math.round(rpm), day: 1 }, 0.37), log };
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  let crc = -1;
  for (const byte of out.subarray(4, data.length + 8)) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  out.writeInt32BE(~crc, data.length + 8);
  return out;
}

/** Writes strips under each other into a PNG, to be looked at. */
export function print(file: string, strips: readonly Strip[], fine = 5): void {
  const pictures = strips.map((one) => pictureOf(one, fine, { paper: [233, 223, 198], needle: [60, 79, 134], dots: [181, 50, 42] }));
  const width = Math.max(...pictures.map((one) => one.width));
  const gap = 2 * fine;
  const height = pictures.reduce((sum, one) => sum + one.height + gap, 0);
  const rows = Buffer.alloc((width * 4 + 1) * height, 40);
  let top = 0;
  for (const { width: w, height: h, data } of pictures) {
    for (let y = 0; y < h; y++) Buffer.from(data.buffer, y * w * 4, w * 4).copy(rows, (top + y) * (width * 4 + 1) + 1);
    top += h + gap;
  }
  for (let y = 0; y < height; y++) {
    rows[y * (width * 4 + 1)] = 0;
    for (let x = 0; x < width; x++) rows[y * (width * 4 + 1) + 4 + x * 4] = 255;
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 6, 0, 0, 0], 8);
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]));
}

/** Share of the triangles that look the way their corners say. A mesh that is inside out is lit from the wrong side. */
export function outward(geometry: BufferGeometry): number {
  const [position, normal, index] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.index as BufferAttribute];
  const { start, count } = geometry.drawRange;
  const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  let [right, all] = [0, 0];
  for (let i = start; i < Math.min(index.count, start + count); i += 3) {
    [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index.getX(i + k)));
    b.sub(a).cross(c.sub(a));
    if (b.lengthSq() < 1e-18) continue;
    all++;
    right += Number(b.dot(n.fromBufferAttribute(normal, index.getX(i))) > 0);
  }
  return right / all;
}
