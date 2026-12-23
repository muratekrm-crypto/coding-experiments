// The Pass: the home station on top of the donut, at u = 0, v = 0.
// Positions are metres from the centre of the pad: x along +u, y along +v.
// Both the rules (interaction ranges) and the renderer (where things stand)
// read this table.

export interface PassProp {
  id: 'chute' | 'locker' | 'rail' | 'clock' | 'shelf' | 'jukebox' | 'bell' | 'plaques' | 'board';
  x: number;
  y: number;
  /** Facing of the prop, radians in the tangent plane (0 = +u). */
  facing: number;
  /** Distance within which the prop can be used. */
  range: number;
  /**
   * Solid footprint: a capsule whose segment runs across the prop's front,
   * half metres either side of (x, y), with this radius. The player slides around it.
   */
  half: number;
  radius: number;
}

// A U of diner equipment that opens toward where a new shift starts, on a clean
// pad 3.2 m in radius (WORLD_GEN.padRadius), so that nothing stands on sprinkles.
export const PASS_PROPS: PassProp[] = [
  { id: 'chute', x: -1.6, y: -0.5, facing: 0.6435, range: 1.45, half: 0.0, radius: 0.5 },
  { id: 'locker', x: 1.9, y: -0.6, facing: 2.5415, range: 1.6, half: 0.3, radius: 0.36 },
  { id: 'rail', x: 0.0, y: -2.0, facing: 1.5708, range: 1.7, half: 0.82, radius: 0.12 },
  { id: 'bell', x: 0.75, y: -1.8, facing: 1.8623, range: 1.5, half: 0.0, radius: 0.24 },
  { id: 'clock', x: 2.4, y: 0.9, facing: -3.0585, range: 1.5, half: 0.0, radius: 0.3 },
  { id: 'shelf', x: -2.4, y: 0.8, facing: -0.0416, range: 1.5, half: 0.4, radius: 0.26 },
  { id: 'jukebox', x: -1.45, y: -2.1, facing: 1.0930, range: 1.5, half: 0.22, radius: 0.36 },
  { id: 'plaques', x: 1.55, y: -2.2, facing: 2.0616, range: 1.5, half: 0.55, radius: 0.12 },
  // the house rules chalkboard (perks), an A-frame on the open side, out of reach from where a shift starts
  { id: 'board', x: -1.75, y: 2.05, facing: -0.8636, range: 1.4, half: 0.34, radius: 0.22 },
];

const PROP_BY_ID: ReadonlyMap<string, PassProp> = new Map(PASS_PROPS.map((p) => [p.id, p]));

export function passProp(id: PassProp['id']): PassProp {
  const p = PROP_BY_ID.get(id);
  if (!p) throw new Error('no pass prop ' + id);
  return p;
}

/**
 * Where a new shift begins, which way the new hire faces (toward the Pass) and how far the camera looks
 * down (radians; the rules do not use it). One step from the nearest sprinkles, with the chute and the
 * Supply Locker in view.
 */
export const SPAWN = { x: 0.4, y: 2.45, yaw: -1.5708, pitch: -0.32 } as const;

/** Radius of the player's body for bumping into furniture, metres. */
export const PLAYER_RADIUS = 0.3;

/** A press of Interact works on things within this distance. */
export const INTERACT_RANGE = 1.8;
