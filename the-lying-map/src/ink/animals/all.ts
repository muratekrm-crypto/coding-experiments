import { crow, heron, songbird, swallow } from './birds.ts';
import { bull } from './bull.ts';
import { butterfly, cat, fish, frog, hare, snail } from './field.ts';
import { duck, goose } from './fowl.ts';
import { lamb, sheep } from './sheep.ts';

/** Everybody who is not a person */
export const animals = { sheep, lamb, duck, goose, bull, heron, crow, songbird, swallow, hare, cat, frog, fish, butterfly, snail };
export type AnimalName = keyof typeof animals;
