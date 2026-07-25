import type { StoreCategory } from '../engine/types';

/** One mall's researched directory, compiled from public web sources. */
export interface ResearchedStore {
  name: string;
  /** Level integer when a source states the floor, else null. */
  floor: number | null;
  /** True when a source explicitly states the floor (vs. carried over). */
  floorVerified?: boolean;
  /**
   * Levels a multi-floor store occupies (source-stated), e.g. a two-storey
   * Boyner as [0, 1]. Takes precedence over `floor`.
   */
  floors?: number[];
  category: StoreCategory;
  anchor?: boolean;
}

export interface ResearchedMall {
  id: string;
  name: string;
  storeCountClaimed: number | null;
  floors: { level: number; name: string }[] | null;
  shapeNotes: string;
  sources: string[];
  confidence: 'high' | 'medium' | 'low';
  stores: ResearchedStore[];
}
