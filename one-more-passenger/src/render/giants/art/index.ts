import type { GiantArt, GiantKind } from '../types.ts';
import { airliner } from './airliner.ts';
import { campus } from './campus.ts';
import { factory } from './factory.ts';
import { ferry } from './ferry.ts';
import { hamam } from './hamam.ts';
import { market } from './market.ts';
import { ministry } from './ministry.ts';
import { stadium } from './stadium.ts';
import { tower } from './tower.ts';
import { wedding } from './wedding.ts';

const ARTS: Record<GiantKind, GiantArt> = { ferry, market, stadium, campus, wedding, hamam, factory, ministry, airliner, tower };

export function artOf(kind: GiantKind): GiantArt {
  return ARTS[kind];
}
