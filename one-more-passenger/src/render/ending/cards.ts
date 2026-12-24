import type { CREDITS } from '../../core/data/text4.ts';

/** What carries a line through the town. */
export type RaftId = 'banner' | 'plank' | 'boat' | 'plate' | 'tub' | 'carpet' | 'board';
export type CreditId = keyof typeof CREDITS;
/** The numbers of the player's own journey, ready to print. */
export type Journey = Readonly<Record<'carried' | 'pffts' | 'folds' | 'bursts' | 'time' | 'streak', string>> & { /** Under the number of pfffts: how long the longest was. Left out = nobody has held a watch to it. */ readonly best?: string };
export interface Card {
  id: CreditId;
  on: RaftId;
  /** Who rides on it. */
  who?: readonly string[];
}

/** In this order, district by district on the way back; who is met first comes first. */
export const CARDS: readonly Card[] = [
  { id: 'made', on: 'plank', who: ['student'] },
  { id: 'drawn', on: 'banner' },
  { id: 'carried', on: 'plate', who: ['regular'] },
  { id: 'hiccups', on: 'plank', who: ['hiccupper'] },
  { id: 'catering', on: 'tub', who: ['baker'] },
  { id: 'air', on: 'boat', who: ['family'] },
  { id: 'pffts', on: 'plate', who: ['auntie'] },
  { id: 'steam', on: 'tub', who: ['wrestler'] },
  { id: 'springs', on: 'plank', who: ['officer'] },
  { id: 'folding', on: 'carpet', who: ['worker', 'worker'] },
  { id: 'folds', on: 'plate', who: ['clerk'] },
  { id: 'bride', on: 'banner', who: ['bride', 'slick'] },
  { id: 'music', on: 'boat', who: ['musician', 'brass'] },
  { id: 'bursts', on: 'plate', who: ['uncle'] },
  { id: 'approved', on: 'board', who: ['photographer'] },
  { id: 'stunts', on: 'plank', who: ['gambler'] },
  { id: 'cat', on: 'carpet', who: ['cat'] },
  { id: 'time', on: 'plate', who: ['sleeper'] },
  { id: 'landings', on: 'banner', who: ['team'] },
  { id: 'elbows', on: 'boat', who: ['balloons'] },
  { id: 'streak', on: 'plate', who: ['pupil', 'pupil'] },
  { id: 'stop', on: 'board', who: ['driver'] },
  { id: 'asked', on: 'plank', who: ['tourist'] },
  { id: 'hand', on: 'banner' },
];
export const JOURNEY: readonly string[] = ['carried', 'pffts', 'folds', 'bursts', 'time', 'streak'] satisfies (keyof Journey)[];
