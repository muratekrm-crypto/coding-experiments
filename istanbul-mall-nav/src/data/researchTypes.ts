import type { StoreCategory } from '../engine/types';

/** One mall's researched directory, compiled from public web sources. */
export interface ResearchedStore {
  name: string;
  /** Level integer when a source states the floor, else null. */
  floor: number | null;
  /** True when a source explicitly states the floor (vs. carried over). */
  floorVerified?: boolean;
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
