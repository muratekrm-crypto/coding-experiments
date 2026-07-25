import type { Mall } from '../engine/types';
import type { MallConfig } from './malls.config';
import { MALL_CONFIGS } from './malls.config';
import { generateMall } from './mallGenerator';

const cache = new Map<string, Mall>();

/** Mall by id, generated on first access and memoized. */
export function getMall(id: string): Mall | undefined {
  const hit = cache.get(id);
  if (hit) return hit;
  const config = MALL_CONFIGS.find((c) => c.id === id);
  if (!config) return undefined;
  const mall = generateMall(config);
  cache.set(id, mall);
  return mall;
}

export interface MallSummary extends MallConfig {
  storeCount: number;
  floorCount: number;
}

let summaries: MallSummary[] | null = null;

/** Directory listing for the home screen (generates each mall once). */
export function getMallSummaries(): MallSummary[] {
  if (!summaries) {
    summaries = MALL_CONFIGS.map((config) => {
      const mall = getMall(config.id)!;
      return { ...config, storeCount: mall.stores.length, floorCount: mall.floors.length };
    });
  }
  return summaries;
}
