import type { Mall } from '../engine/types';
import type { MallConfig } from './malls.config';
import { MALL_CONFIGS } from './malls.config';
import { buildMall } from './mallBuilder';
import { RESEARCH } from './research';

const cache = new Map<string, Mall>();

/** Mall by id, built on first access and memoized. */
export function getMall(id: string): Mall | undefined {
  const hit = cache.get(id);
  if (hit) return hit;
  const config = MALL_CONFIGS.find((c) => c.id === id);
  if (!config) return undefined;
  const mall = buildMall(config, RESEARCH[id] ?? null);
  cache.set(id, mall);
  return mall;
}

export type DataConfidence = 'high' | 'medium' | 'low' | 'demo';

export interface MallSummary extends MallConfig {
  storeCount: number;
  floorCount: number;
  /** Quality of the researched directory backing this mall. */
  confidence: DataConfidence;
}

let summaries: MallSummary[] | null = null;

/** Directory listing for the home screen (builds each mall once). */
export function getMallSummaries(): MallSummary[] {
  if (!summaries) {
    summaries = MALL_CONFIGS.map((config) => {
      const mall = getMall(config.id)!;
      return {
        ...config,
        storeCount: mall.stores.length,
        floorCount: mall.floors.length,
        confidence: RESEARCH[config.id]?.confidence ?? 'demo',
      };
    });
  }
  return summaries;
}
