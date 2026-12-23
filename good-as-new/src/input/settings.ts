/** What a player can set about looking, moving and comfort. Plain numbers and switches, so it can be saved as it is. */
export interface ControlSettings {
  /** How far the view turns with the mouse. 1 is the default. */
  sensitivity: number;
  /** How far the cursor moves with the mouse while leaning in with the pointer locked. */
  cursorSpeed: number;
  invertY: boolean;
  /** Field of view across a 16:9 picture, in degrees. */
  fov: number;
  /** Asks the browser for the pointer. Off: the view is always turned by dragging. */
  lockPointer: boolean;
  /** Without pointer lock: the view turns slowly while the cursor is at the edge of the window. */
  edgeTurn: boolean;
  /** 0 is none, which is the default; 1 is a small one. */
  headBob: number;
  /** Cuts instead of camera moves. */
  cuts: boolean;
  /** While leaning in, how much the view goes along with the cursor. */
  follow: number;
  /** The most the camera may ever shake or dip, from 0 for not at all. */
  shake: number;
}

export const DEFAULT_SETTINGS: Readonly<ControlSettings> = {
  sensitivity: 1, cursorSpeed: 1, invertY: false, fov: 84, lockPointer: true, edgeTurn: true,
  headBob: 0, cuts: false, follow: 1, shake: 0.5,
};

/** Lowest and highest, for sliders and for checking what was saved. */
export const LIMITS = {
  sensitivity: [0.1, 5], cursorSpeed: [0.25, 4], fov: [60, 100], headBob: [0, 1], follow: [0, 1], shake: [0, 1],
} as const satisfies Partial<Record<keyof ControlSettings, readonly [number, number]>>;

/** Settings from anything that was saved: what is missing or makes no sense gets its default. */
export function readSettings(saved: unknown): ControlSettings {
  const given = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  const settings: Record<string, number | boolean> = { ...DEFAULT_SETTINGS };
  for (const [name, usual] of Object.entries(DEFAULT_SETTINGS)) {
    const value = given[name];
    if (typeof usual === 'boolean') {
      if (typeof value === 'boolean') settings[name] = value;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      const [low, high] = LIMITS[name as keyof typeof LIMITS];
      settings[name] = Math.min(high, Math.max(low, value));
    }
  }
  return settings as unknown as ControlSettings;
}

const RAD = Math.PI / 180;

/** The vertical angle a camera needs, from the angle a player has chosen. */
export function verticalFov(fov: number, aspect: number): number {
  return atLeastAcross(2 * Math.atan(Math.tan((fov / 2) * RAD) * (9 / 16)) / RAD, aspect);
}

/** Opens a vertical angle on narrow windows, so that what was framed for 4:3 stays in the picture. */
export function atLeastAcross(vertical: number, aspect: number): number {
  const narrow = 4 / 3 / Math.min(4 / 3, Math.max(0.3, aspect));
  return Math.min(110, 2 * Math.atan(Math.tan((vertical / 2) * RAD) * narrow) / RAD);
}
