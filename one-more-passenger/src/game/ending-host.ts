import type { Sfx } from '../audio/sfx/index.ts';

/** Every sound that `Sound.play` can make by name, and what it wants to know. */
export type SfxName = { [K in keyof Sfx]: Sfx[K] extends (p: never) => unknown ? K : never }[keyof Sfx];
export type SoundOf<K extends SfxName> = Sfx[K] extends (p: infer P) => unknown ? P : never;
