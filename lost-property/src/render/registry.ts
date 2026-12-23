/**
 * Where content modules put what they bring: plates, things, people. Page and workers load the same modules,
 * so a plate can be drawn in either place by naming its id.
 */
import type { PlateDef } from './kit.ts';
import type { Side, ThingDef } from './types.ts';

/** What the page tells every place where plates are drawn. */
export interface Env {
  /** Address of the page, to fetch files from. */
  base: string;
  /** Files that the page has fetched already, by address below `base`: a worker in a closed frame cannot fetch them itself. */
  files: Record<string, ArrayBuffer>;
  /** Whatever else the drawings need, such as the strings of the language. */
  [name: string]: unknown;
}
export interface PersonDef { plate: string; moods: string[] }

interface Registry { plates: Map<string, PlateDef>; things: Map<string, ThingDef>; people: Map<string, PersonDef>; prepare: ((env: Env) => unknown)[] }
// One registry per page or worker, even if this file is bundled twice.
const KEY = Symbol.for('huc.registry'), scope = globalThis as unknown as Record<symbol, Registry | undefined>;
const reg: Registry = (scope[KEY] ??= { plates: new Map(), things: new Map(), people: new Map(), prepare: [] });

const put = <T>(m: Map<string, T>, what: string, id: string, d: T) => { if (m.has(id) && m.get(id) !== d) throw new Error(`two ${what} are called ${id}`); m.set(id, d); };

/** Registers plates by id: definePlates({ 'c01.teeth.front': { w, h, draw } }). */
export function definePlates(defs: Record<string, PlateDef>): void { for (const [id, d] of Object.entries(defs)) put(reg.plates, 'plates', id, d); }
/** Registers things by id. */
export function defineThings(defs: Record<string, ThingDef>): void { for (const [id, d] of Object.entries(defs)) put(reg.things, 'things', id, d); }
export function definePeople(defs: Record<string, PersonDef>): void { for (const [id, d] of Object.entries(defs)) put(reg.people, 'people', id, d); }
/** Runs once in the page and once in every worker, before anything is drawn there: load fonts, set strings. */
export function prepare(fn: (env: Env) => unknown): void { reg.prepare.push(fn); }

export const plateDef = (id: string) => reg.plates.get(id);
export function thingDef(id: string): ThingDef { const d = reg.things.get(id); if (!d) throw new Error(`no thing ${id}`); return d; }
export const personDef = (id: string) => reg.people.get(id);
export const listed = () => ({ plates: [...reg.plates.keys()], things: [...reg.things.keys()], people: [...reg.people.entries()] });
export async function runPrepare(env: Env): Promise<void> { await Promise.all(reg.prepare.map(f => f(env))); }

const FRONT_BACK: Side[] = [{ id: 'front', yaw: 0, pitch: 0 }, { id: 'back', yaw: 180, pitch: 0 }];
const AROUND: Side[] = [...FRONT_BACK, { id: 'left', yaw: 90, pitch: 0 }, { id: 'right', yaw: -90, pitch: 0 }, { id: 'top', yaw: 0, pitch: 90 }, { id: 'bottom', yaw: 0, pitch: -90 }];
/** The sides on which a thing comes to rest: its own, or front and back, or all six if it has any depth. */
export function sidesOf(d: ThingDef): Side[] { return d.sides ?? (d.parts.some(p => p.geo && ['box', 'shell', 'lathe'].includes(p.geo.kind)) ? AROUND : FRONT_BACK); }
