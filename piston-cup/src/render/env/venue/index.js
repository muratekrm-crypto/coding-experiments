// STUB — replaced by the environment-venue module owner.
// Contract: buildVenue(track, gfx, opts) → { group: THREE.Group, update(dt, camera), dispose() }
//   Everything around the racing surface that is not the road itself: grandstands + spectator cars,
//   suites, scoring pylon, flag stand, light towers, infield RVs/haulers, garages, Dinoco blimp,
//   billboards, palm trees, LA skyline + mountains backdrop, distant terrain.
import * as THREE from 'three';

export function buildVenue(track, gfx, opts = {}) {
  const group = new THREE.Group();
  group.name = 'venue';
  return { group, update() {}, dispose() {} };
}
