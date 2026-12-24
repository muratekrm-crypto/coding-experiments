/**
 * Puts a person into a moment of one clip, the way art/people/strip.py does it for the pictures of the workshop:
 * the clip, the posture of the person, feet that stand, hands that stay with the own body or go to a place in the room.
 * For review pages and proofs. People in the shop are posed by actor.ts.
 */
import type { Matrix4, Vector3 } from 'three';
import type { Cast, Clip, Figure } from './cast';
import { Puppet } from './puppet';

export interface Poser {
  /** Joints, helpers and eyes included: so many rows of matrices has a person. */
  readonly joints: number;
  /**
   * Writes twelve numbers per joint into `target`, from `at` on: what the shader wants (7.8). `shift` says how far the
   * place that a hand reaches for lies from the one the clip was made for.
   */
  pose(figure: Figure, clip: Clip, seconds: number, target: Float32Array, at: number, shift?: Vector3): void;
  /** Where a socket of the person posed last is now, in the space of the person, with the axes of its joint. */
  socket(name: string, target: Matrix4): Matrix4;
}

export function createPoser(cast: Cast): Poser {
  const puppet = new Puppet(cast);
  return {
    joints: puppet.rows,
    pose(figure, clip, seconds, target, at, shift) {
      puppet.begin(figure);
      puppet.play(clip, puppet.frameAt(clip, seconds), 1, null, false, shift);
      puppet.settle();
      puppet.keepFeet();
      puppet.keepTouch();
      puppet.keepGoals();
      // Lids that a clip closes cover the eye, however wide it is.
      puppet.moveFace(0, 0, 0, 0, 0, 0);
      puppet.finish(target, at);
    },
    socket: (name, target) => puppet.socket(name, target),
  };
}
