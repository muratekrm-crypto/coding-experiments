import type { Act } from './act.ts';
import { stop } from './stop.ts';

/** The acts in order. A new act goes in here, and its commands, events and effects into the unions below. */
export const ACTS: readonly Act[] = [stop];

/** 'knead' (II), 'dive' (III) … */
export type ActCommand = never;
export type ActEvent = never;
export type ActEffect = never;
