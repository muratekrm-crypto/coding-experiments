/** The several views a picture is made from. Whoever draws many things lists before each of them what can be seen. */
import type { Camera } from 'three';

/**
 * 'eye' is the picture itself, 'mirror' one side of the small picture that polished things show. The others belong to
 * the sun: what stands in the rooms, what stands in the street, what the street throws onto the front of the house, and what
 * the houses across the street throw onto themselves.
 */
export type Pass = 'eye' | 'mirror' | 'inside' | 'outside' | 'front' | 'across';

/** Runs right before the scene is drawn from this camera. `detail` stretches the distances at which light versions begin. */
export type PassHook = (camera: Camera, pass: Pass, detail: number) => void;
