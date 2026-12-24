import { street as plan } from '../../data/index';
import { SEA } from '../sky/sea';
import { climbAt, CREST, KERB, levelAt, LOW, WATER } from './lie';

/** Height of the ground, or of the water, at any place out of doors. */
export function groundAt(x: number, z: number): number {
  const [corner, opposite] = plan.sideStreet;
  if (x < WATER) return SEA;
  if (z > plan.farFronts && x > corner - 5 && x < opposite + 5) return climbAt(z);
  if (z > plan.cobbles[0] && z < plan.cobbles[1] && x > -45) return levelAt(x) - KERB;
  if (x > corner && x < opposite && z < plan.pavement[1]) return -KERB;
  return x < CREST ? Math.max(LOW, levelAt(x)) : 0;
}
