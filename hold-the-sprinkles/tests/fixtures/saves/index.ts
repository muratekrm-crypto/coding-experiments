// Saves written by earlier builds of the game, as each stored them in IndexedDB
// and as each exported them (README.md says which commit wrote each one, and
// how: make/make.mjs). Read by tests/rules/oldsaves.test.ts and
// tests/e2e/oldsaves.spec.ts. Node only.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';

const HERE = import.meta.dirname;

export interface SaveBuild {
  /** The folder under tests/fixtures/saves. */
  name: string;
  /** The commit whose own code wrote the saves. */
  commit: string;
  /** The save format and state schema it wrote. */
  format: number;
  schema: number;
  /** 'legacy': the single save of before the slots ('slot1', 'slot1.backup'); 'slots': three slots with backups. */
  layout: 'legacy' | 'slots';
}

export const SAVE_BUILDS: readonly SaveBuild[] = [
  { name: 'format1', commit: 'a6a83baf', format: 1, schema: 1, layout: 'legacy' },
  { name: 'schema2-single', commit: 'bd8fe454', format: 2, schema: 2, layout: 'legacy' },
  { name: 'schema2', commit: '58b413e0', format: 2, schema: 2, layout: 'slots' },
  { name: 'schema3', commit: '247850b1', format: 2, schema: 3, layout: 'slots' },
  { name: 'schema4', commit: 'cf578eaf', format: 2, schema: 4, layout: 'slots' },
  { name: 'schema5', commit: 'b880c379', format: 2, schema: 5, layout: 'slots' },
  { name: 'schema6', commit: '82cffd1a', format: 2, schema: 6, layout: 'slots' },
  { name: 'schema7', commit: '2af40b25', format: 2, schema: 7, layout: 'slots' },
  { name: 'schema8', commit: '3303a3c4', format: 2, schema: 8, layout: 'slots' },
  { name: 'schema9', commit: '3fcafc48', format: 2, schema: 9, layout: 'slots' },
  { name: 'schema10', commit: 'a2e1a907', format: 2, schema: 10, layout: 'slots' },
  { name: 'schema11', commit: 'a1bcd786', format: 2, schema: 11, layout: 'slots' },
];

/** Where the build stood when it saved, as it reported then (make/write-*.mjs). */
export interface SavePoint {
  /** The point's name (slots) or its time in seconds (legacy). */
  name?: string;
  at?: number;
  slot?: number;
  tick: number;
  remaining: number;
  money: number;
}

/** A tagged byte array in the JSON: { $bytes: base64 }. */
const revive = (_k: string, v: unknown): unknown =>
  v && typeof v === 'object' && typeof (v as { $bytes?: unknown }).$bytes === 'string' ? new Uint8Array(Buffer.from((v as { $bytes: string }).$bytes, 'base64')) : v;

/** The text of a file of a build's folder (each is kept compressed with brotli). */
export function fixtureText(build: string, file: string): string {
  return brotliDecompressSync(readFileSync(join(HERE, build, `${file}.br`))).toString('utf8');
}

/** Everything the build stored in IndexedDB, by key, with its byte arrays as Uint8Array. */
export function storedRecords(build: string): Map<string, unknown> {
  return new Map(Object.entries(JSON.parse(fixtureText(build, 'idb.json'), revive) as Record<string, unknown>));
}

/** The same as JSON with each byte array as { $bytes: base64 } (for a page to put back). */
export function storedRecordsJson(build: string): string {
  return fixtureText(build, 'idb.json');
}

/** The build's exported save files: the point's name and the file's text. */
export function exportedFiles(build: string): { point: string; text: string }[] {
  return readdirSync(join(HERE, build))
    .filter((f) => f.endsWith('.file.json.br'))
    .sort()
    .map((f) => ({ point: f.slice(0, -'.file.json.br'.length), text: fixtureText(build, f.slice(0, -'.br'.length)) }));
}

/** The points the build saved at, in order. */
export function savePoints(build: string): SavePoint[] {
  return JSON.parse(readFileSync(join(HERE, build, 'points.json'), 'utf8')) as SavePoint[];
}
