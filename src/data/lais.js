// Los Angeles International Speedway (LAIS) — Piston Cup Championship tie-breaker venue (Cars, 2006).
//
// Design brief (research + film memory; see docs/ANALYSIS.md):
//  * a big stadium-style "tri-oval" superspeedway: one stretch bows slightly (the front stretch with the start/finish
//    line, pit road, flag stand and the biggest grandstand), the other is straight; steeply banked turns
//  * the production blended the LA Memorial Coliseum, the Rose Bowl (Arroyo Seco) and Auto Club Speedway (Fontana, CA)
//  * 200 laps in the film's tie-breaker
//  * sunny Southern-California afternoon, packed stands of spectator cars, blimps, Los Angeles skyline + mountains
//
// Everything is SI units. Plan axes: x east, z south, y up. Heading psi: forward = (sin psi, cos psi); +psi = LEFT turn.
// The race runs counter-clockwise (viewed from above) i.e. left turns, like NASCAR ovals.
export const TRACK = {
  name: 'Los Angeles International Speedway',
  short: 'LAIS',
  raceLaps: 200,            // the film's tie-breaker distance
  ds: 1.0,                  // sample spacing (m)

  // planform --------------------------------------------------------------------------------------
  frontLength: 1100,        // bowed "tri-oval" front stretch (m)
  frontCurvature: 1 / 2600, // slight left bow of the front stretch (1/m)
  turnRadius: 325,          // radius of the turn arcs (m)
  spiralIn: 150,            // clothoid from front stretch into the turn (m)
  spiralOut: 150,           // clothoid from the turn onto the back straight (m)
  startFinishU: 55,         // start/finish line sits this far past the front-stretch midpoint (m)

  // cross-section ----------------------------------------------------------------------------------
  // banking in degrees (surface slope, inner edge lowest) and half-width in metres (horizontal, each side of centre)
  bank: { front: 9, turn: 17, back: 5 },
  halfWidth: { front: 13.5, turn: 12.5, back: 11.5 },
  apron: 9,                 // flat asphalt apron on the infield side (m)
  fillet: 1.4,              // smoothing radius where banking meets the apron (m)
  wallHeight: 1.15,         // concrete wall height above the racing surface (m)
  fenceHeight: 5.0,         // catch fence above the wall (m)

  // pit road (front stretch, infield side) — all s are metres past the start/finish line ----------------
  pit: {
    entryS: -560,           // pit-entry lane peels off the apron here
    wallStartS: -330,       // pit wall begins (first stall just after)
    wallEndS: 330,          // pit wall ends
    exitS: 520,             // exit lane has merged back into the apron
    wallGap: 1.0,           // distance from apron edge to pit wall (m)
    wallThickness: 0.5,
    laneWidth: 9,           // driving lane (m)
    stallDepth: 6.5,        // stall box depth (m), infield side of the lane
    stalls: 40,             // stalls (36 racers + spares)
    stallLength: 15.5,      // stall pitch along the lane (m)
    speedLimit: 24.5,       // m/s  (≈ 55 mph)
  },

  // surface ------------------------------------------------------------------------------------------
  surfaceMu: { asphalt: 1.0, apron: 0.97, grass: 0.52, pit: 1.0, out: 0.5 },
  bumpAmplitude: 0.0035,    // m, pseudo-random micro roughness
};
