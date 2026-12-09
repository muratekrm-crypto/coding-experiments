// The Pass: the home station on top of the donut, at u = 0, v = 0.
// Positions are metres from the centre of the pad: x along +u, y along +v.
// Both the rules (interaction ranges) and the renderer (where things stand)
// read this table.

export interface PassProp {
  id: 'chute' | 'locker' | 'rail' | 'clock' | 'shelf' | 'jukebox' | 'bell' | 'plaques';
  x: number;
  y: number;
  /** Facing of the prop, radians in the tangent plane (0 = +u). */
  facing: number;
  /** Distance within which the prop can be used. */
  range: number;
}

export const PASS_PROPS: PassProp[] = [
  { id: 'chute', x: -1.15, y: 0.15, facing: 0.5, range: 1.45 },
  { id: 'locker', x: 1.2, y: 0.1, facing: 2.6, range: 1.6 },
  { id: 'rail', x: 0, y: -1.05, facing: 1.5708, range: 1.7 },
  { id: 'bell', x: 0.35, y: -0.95, facing: 1.5708, range: 1.5 },
  { id: 'clock', x: 1.3, y: -0.95, facing: 2.2, range: 1.5 },
  { id: 'shelf', x: -1.35, y: -0.9, facing: 0.9, range: 1.5 },
  { id: 'jukebox', x: -0.55, y: -1.5, facing: 1.5708, range: 1.5 },
  { id: 'plaques', x: 0.75, y: -1.55, facing: 1.5708, range: 1.5 },
];

export function passProp(id: PassProp['id']): PassProp {
  const p = PASS_PROPS.find((q) => q.id === id);
  if (!p) throw new Error('no pass prop ' + id);
  return p;
}

/** Where a new shift begins, and which way the new hire faces (toward the Pass). */
export const SPAWN = { x: 0.05, y: 1.3, yaw: -1.5708 } as const;

/** A press of Interact works on things within this distance. */
export const INTERACT_RANGE = 1.8;
