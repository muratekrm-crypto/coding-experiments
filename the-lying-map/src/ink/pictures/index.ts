import type { Picture } from '../picture.ts';
import { built } from './built.ts';
import { desk } from './desk.ts';
import { far } from './far.ts';
import { marks } from './marks.ts';
import { meadow } from './meadow.ts';
import { post } from './post.ts';
import { trees } from './trees.ts';
import { winter } from './winter.ts';
import { works } from './works.ts';

/** Every picture there is, by group. */
export const groups = { trees, winter, meadow, built, works, post, far, desk, marks };

const all = { ...trees, ...winter, ...meadow, ...built, ...works, ...post, ...far, ...desk, ...marks };

export type PictureName = keyof typeof all;
export const pictures: Readonly<Record<PictureName, Picture>> = all;
export const pictureNames = Object.keys(all) as PictureName[];
