/**
 * What the pack `cat` holds: art/cat/build.py makes it. Two meshes of one cat, for near and far; for each of its shapes how
 * far every point of the skin lies from where the joints alone would bring it; and all it can do, as keys on readable channels.
 */
import type { Pack } from '../pack';

/** The numbers of a pose. poses.py says what each of them means. */
export const CHANNELS = [
  'hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'neck', 'neck_turn', 'head', 'head_shift', 'jaw', 'tongue', 'ear_l', 'ear_r', 'lid', 'blade_l', 'blade_r',
  'fore_l', 'fore_r', 'fore_l_turn', 'fore_r_turn', 'fore_l_toes', 'fore_r_toes', 'elbow_l', 'elbow_r',
  'hind_l', 'hind_r', 'hind_l_turn', 'hind_r_turn', 'hind_l_toes', 'hind_r_toes', 'knee_l', 'knee_r', 'tail', 'shape',
] as const;
export type Channel = (typeof CHANNELS)[number];

/** How it can stay. */
export type PoseName = 'stand' | 'sit' | 'loaf' | 'curl' | 'crouch';
export type ClipName = 'jump_up' | 'jump_down' | 'settle' | 'rest' | 'rise' | 'curl_up' | 'uncurl' | 'stretch' | 'wash' | 'scratch' | 'yawn' | 'smack';
/** What one could hear, or see, of a clip at one moment. */
export type Note = 'paw' | 'paws' | 'land' | 'leap' | 'lick' | 'wipe' | 'scratch' | 'shake' | 'yawn';

export interface ClipMeta {
  seconds: number;
  /** Goes over whatever pose it is in, and says only how much is added to it. */
  isOver: boolean;
  notes: [seconds: number, note: Note][];
  /** Where it is afterwards, seen from where it was: x, y, z and degrees. null: where it was. */
  leads: [number, number, number, number] | null;
  /** Number of the channel, first number in the block `keys`, how many keys: their times, then their values. */
  tracks: [channel: number, first: number, count: number][];
}

export interface CatMeta {
  /** Metres per step of `position`, and of `ways`. */
  step: number;
  fine: number;
  /** `follows`: so many points at the beginning belong to the skin and have `ways` and `turns`. */
  near: MeshMeta;
  far: MeshMeta;
  /** First points of the two pupils in the near mesh: one in the middle, then `eye.around`. */
  pupils: [left: number, right: number];
  /** `count` whiskers in the near mesh, `points` each: a ring of three where it grows, one half way, and its end. */
  whiskers: { first: number; count: number; points: number };
  /** Points of the near mesh a hand goes over, from between the ears to the root of the tail. */
  back: number[];
  /** Material, first ink, second ink. */
  dress: [string, string, string][];
  /** `frames`: x to the outer corner on its left side, y up, z where the eye looks. `corner`: half the width of the slit. */
  eye: { around: number; radius: number; corner: number; frames: [number[], number[]] };
  joints: { names: string[]; parents: number[]; at: [number, number, number][] };
  channels: [Channel, number][];
  shapes: PoseName[];
  poses: Record<PoseName, number[]>;
  clips: Record<ClipName, ClipMeta>;
}

export interface MeshMeta {
  points: number;
  triangles: number;
  follows: number;
}

export type CatPack = Pack<CatMeta>;
