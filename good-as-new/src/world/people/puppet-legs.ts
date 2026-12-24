/** Hips, knees and feet: they do what `Moves` has planned, whoever they belong to. */
import { Quaternion, Vector3 } from 'three';
import { between } from './puppet-moves.ts';
import type { Measures, Moves } from './puppet-moves.ts';
import { SIDES, turned, way } from './puppet-rig.ts';
import type { Joint, Rig, Side } from './puppet-rig.ts';

/** From the ankle back to the end of the heel, metres. */
const HEEL = 0.055;

export class Legs {
  readonly #rig: Rig;
  readonly #size: Record<Side, { pole: Vector3; ball: Vector3; heel: Vector3 }>;

  constructor(rig: Rig) {
    this.#rig = rig;
    this.#size = { r: this.#measured('r'), l: this.#measured('l') };
  }

  #measured(side: Side): { pole: Vector3; ball: Vector3; heel: Vector3 } {
    const joint = (name: string) => this.#rig.joint(`${name}_${side}`);
    const [hip, knee, ankle, ball] = [joint('thigh'), joint('shin'), joint('foot'), joint('toe')].map(({ rest }) => rest.at) as [Vector3, Vector3, Vector3, Vector3];
    const { size } = joint('foot');
    const pole = knee.clone().sub(hip.clone().add(ankle).multiplyScalar(0.5));
    return {
      pole: pole.setZ(Math.min(pole.z, -0.01)),
      ball: ball.clone().sub(ankle).multiplyScalar(size),
      heel: new Vector3(0, -ankle.y, HEEL).multiplyScalar(size),
    };
  }

  /** What the movement has to know about this body. `flesh` is what one sits on. */
  measures(flesh: number): Measures {
    const joint = (name: string) => this.#rig.joint(name);
    this.#rig.followAll();
    const [hip, knee, ankle, toe] = [joint('thigh_r'), joint('shin_r'), joint('foot_r'), joint('toe_r')];
    const [thigh, shin] = [knee.offset.length(), ankle.offset.length()];
    const high = ankle.rest.at.y * ankle.size;
    return {
      hip: hip.at.y - ankle.at.y + high, leg: thigh + shin, thigh, ankle: high, half: Math.abs(ankle.at.x),
      ball: Math.abs(toe.offset.z) * ankle.size, ballHigh: toe.rest.at.y * ankle.size, heel: HEEL * ankle.size, flesh,
    };
  }

  /** Puts the hips where they are planned. `toLocal` turns from the room into the space of the puppet. */
  carry(moves: Moves, toLocal: Quaternion): void {
    const rig = this.#rig;
    const hips = rig.joint('hips');
    turned(...moves.hipsTurn, hips.turn);
    // The bone of the hips lies above the middle of the hip joints; it is them that `moves` talks about.
    const middle = v1.copy(moves.hips).sub(moves.root).applyQuaternion(toLocal);
    const [r, l] = [rig.joint('thigh_r'), rig.joint('thigh_l')];
    v2.copy(r.offset).add(l.offset).multiplyScalar(0.5).applyQuaternion(hips.turn);
    rig.shift.copy(middle).sub(v2).sub(hips.offset);
    rig.follow(hips);
    this.#giveWay(moves, toLocal, hips, r, l);
  }

  /** Nobody can stand higher than both legs reach: the hips give way, softly. */
  #giveWay(moves: Moves, toLocal: Quaternion, hips: Joint, r: Joint, l: Joint): void {
    const rig = this.#rig;
    let give = 0;
    for (const [side, thigh] of [['r', r], ['l', l]] as const) {
      rig.follow(thigh);
      const goal = this.#ankle(moves, toLocal, side, v3);
      const leg = (rig.joint(`shin_${side}`).offset.length() + rig.joint(`foot_${side}`).offset.length()) * 0.9975;
      const wide = Math.hypot(goal.x - thigh.at.x, goal.z - thigh.at.z);
      const most = goal.y + Math.sqrt(Math.max(0.02, leg * leg - wide * wide));
      give = Math.max(give, thigh.at.y - most);
    }
    if (give <= 0) return;
    rig.shift.y -= give;
    rig.follow(hips);
  }

  /** Where the ankle has to be so that the foot stands as `moves` says. */
  #ankle(moves: Moves, toLocal: Quaternion, side: Side, to: Vector3): Vector3 {
    const foot = moves.feet[side];
    const { ball, heel } = this.#size[side];
    const pivot = foot.pitch >= 0 ? ball : heel;
    const turn = turned(-foot.pitch, foot.yaw - moves.yaw, 0, q1);
    const level = turned(0, foot.yaw - moves.yaw, 0, q2);
    // What it turns about stays where it was.
    to.copy(foot.at).sub(moves.root).applyQuaternion(toLocal);
    const joint = this.#rig.joint(`foot_${side}`);
    to.y += foot.high + joint.rest.at.y * joint.size;
    return to.add(v4.copy(pivot).applyQuaternion(level)).sub(v4.copy(pivot).applyQuaternion(turn));
  }

  /** Bends both legs so that the feet are where they belong. */
  stand(moves: Moves, toLocal: Quaternion): void {
    const rig = this.#rig;
    for (const side of SIDES) {
      const [thigh, shin, foot, toe] = [rig.joint(`thigh_${side}`), rig.joint(`shin_${side}`), rig.joint(`foot_${side}`), rig.joint(`toe_${side}`)];
      const state = moves.feet[side];
      const goal = this.#ankle(moves, toLocal, side, v3);
      // A knee points between the foot and the hips, and never inwards.
      const yaw = between(moves.yaw, state.yaw) * 0.75 + moves.hipsTurn[1] * 0.25 - way(side) * (1 + 5 * moves.seated);
      const pole = v1.set(0, 0.12, -1).applyQuaternion(turned(0, yaw, 0, q3));
      rig.bend(thigh, shin, foot, goal, pole, this.#size[side].pole);
      rig.aim(foot, turned(-state.pitch, state.yaw - moves.yaw, 0, q1));
      if (state.pitch > 0) turned(state.pitch * state.flat, 0, 0, toe.turn);
      else turned(-state.pitch * 0.25 * state.flat, 0, 0, toe.turn);
    }
  }
}

const [q1, q2, q3] = [new Quaternion(), new Quaternion(), new Quaternion()] as const;
const [v1, v2, v3, v4] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;
