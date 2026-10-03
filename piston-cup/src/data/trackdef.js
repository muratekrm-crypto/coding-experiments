// Los Angeles International Speedway (LAIS) – the Piston Cup tie-breaker venue in Pixar's "Cars" (2006).
//
// What the research could establish (see docs/MOVIE_ANALYSIS.md):
//  * an oval with one straightaway bearing a slight curve (the front stretch),
//  * pit row, sponsor tents, caravan field and a sandy trailer lot in the infield,
//  * enormous grandstands (announcer: room for 200,000 fans),
//  * architecture is a blend of the LA Memorial Coliseum, the Arroyo Seco/Rose Bowl and Auto Club Speedway (Fontana).
// The fan wiki says LAIS is based on Auto Club Speedway with 'similar locations, bankings, lengths and number of racing lines',
// so the numbers below follow Fontana: 2.0 miles, D-shaped, turns 14 deg, front stretch 11 deg, back stretch 3 deg, ~75 ft (23 m) wide, 15 ft apron.
// The exact film geometry is unknown (film not viewed) - this is a reconstruction.
// Units are metres / radians. Cars run counter-clockwise (left turns). Lateral coordinate n: +left (infield), -right (outside wall).

export const LAIS = {
  name: 'Los Angeles International Speedway',
  shortName: 'LAIS',
  // Control polygon construction
  straightHalfLength: 333,   // half the distance between the two turn centres (m)
  turnRadius: 300,           // nominal turn radius (m)
  frontBulge: 24,            // outward bulge of the front stretch ("slight curve") in m
    // Cross-section
  halfWidth: 12.0,           // racing surface half width (m) -> 24 m (79 ft) wide
  apronWidth: 4.6,           // flat apron on the inside (15 ft)
  apronBankDeg: 2.0,
  wallGap: 0.8,              // outer wall sits this far beyond the racing surface edge
  wallHeight: 1.25,
  innerLimit: 40,            // invisible infield containment beyond the apron edge (m)
  // Banking (deg)
  bankTurns: 14,
  bankFront: 11,
  bankBack: 3,
  // smoothing of heading (m) – gives clothoid-like transitions into/out of the turns
  smoothSigma: 55,
  sampleSpacing: 2,
  // Start/finish line position along the front stretch (fraction of lap where s=0 lies)
  startLineS: 0,
  // pit road (all s values are relative to the start/finish line; negative = before the line)
  pit: {
    sEntryStart: -440,       // connector leaves the apron here (exit of turn 4)
    sLaneStart: -255,        // pit wall + lane begin
    sLaneEnd: 265,           // lane ends, exit connector starts
    sExitEnd: 470,           // exit connector rejoins the apron here (after turn 1 entry)
    wallOffset: 1.0,         // pit wall centre beyond the apron's outer edge (m)
    wallHalfThickness: 0.3,
    laneWidth: 9,            // driving lane width (m)
    laneGap: 2.0,            // gap between apron edge and lane edge (m) – contains the pit wall
    stallDepth: 6,           // pit stall depth beyond the lane (m)
    stallSpacing: 14,        // distance between pit stalls along s (m)
    stallFirstS: -245,       // s of stall #0 centre (rel. to the line)
    stallCount: 36,
    speedLimit: 24.6,        // m/s (55 mph)
  },
  // surface grip multipliers
  grip: { asphalt: 1.0, apron: 0.97, pit: 0.98, grass: 0.46, sand: 0.5, wall: 0.8 },
};
