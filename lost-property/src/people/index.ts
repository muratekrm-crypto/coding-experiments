/** Everybody who can stand at the hatch. Page and workers import this file: it only registers. To put somebody on the stage: figure.ts. */
import { definePeople, definePlates } from '../render/registry.ts';
import type { PlateDef } from '../render/kit.ts';
import type { PersonDef } from './person.ts';
import { askew } from './askew.ts';
import { nora } from './nora.ts';
import { pruett } from './pruett.ts';
import { sidney } from './sidney.ts';
import { silas } from './silas.ts';
import { tarrant } from './tarrant.ts';
import { tilda } from './tilda.ts';
import { tom } from './tom.ts';
import { violet } from './violet.ts';

export const PEOPLE: Record<string, PersonDef> = { askew, sidney, nora, silas, tom, pruett, violet, tilda, tarrant };
for (const p of Object.values(PEOPLE)) definePlates(p.plates as Record<string, PlateDef>);
// The contact sheet of the renderer shows one plate for each person: the head.
definePeople(Object.fromEntries(Object.values(PEOPLE).map(p => [p.id, { plate: p.head, moods: p.moods }])));

export type { Look, PersonDef, PersonPlate, Place } from './person.ts';
