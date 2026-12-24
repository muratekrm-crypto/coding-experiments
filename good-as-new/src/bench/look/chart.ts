/** The chart of crafts: something made of each of the 32, or a ball of it, on four steps where the car stands otherwise. */
import { Mesh, Vector3 } from 'three';
import type { BufferGeometry, PerspectiveCamera } from 'three';
import type { FreeCam } from '../../test/api.ts';
import type { DaylightName } from '../../world/render/daylight.ts';
import type { Grime, SceneMaterial } from '../../world/render/materials.ts';
import type { Stage } from '../../world/render/stage.ts';
import { samples } from '../room/samples.ts';
import { all, block } from '../../world/corner/shape.ts';
import type { Shape } from '../../world/corner/shape.ts';

/** Where the chart stands and which way it looks: the door is to its left, as for somebody at the bench. */
const AT = new Vector3(-0.35, 0, 0.4);
const COLUMNS = 8;
const [WIDE, DEEP, UP] = [0.215, 0.2, 0.19];
const LOWEST = 0.92;

/** The place of a sample, in the room. The steps look along +X. */
const spot = (i: number, high = 0): Vector3 => {
  const [column, row] = [i % COLUMNS, Math.floor(i / COLUMNS)];
  return new Vector3(AT.x - row * DEEP, LOWEST + row * UP + high, AT.z - (column - (COLUMNS - 1) / 2) * WIDE);
};
const point = ({ x, y, z }: Vector3) => [x, y, z] as const;

/** Four samples to a picture at arm's length, eight to a row, and everything. */
export const CHART_CAMERAS: Readonly<Record<string, FreeCam>> = {
  chart: { p: [1.15, 1.75, AT.z], t: [AT.x - 0.32, 1.22, AT.z], fov: 48 },
  ...Object.fromEntries([0, 1, 2, 3].flatMap((row) => [0, 1].map((half): [string, FreeCam] => {
    const middle = spot(row * COLUMNS + half * 4).add(spot(row * COLUMNS + half * 4 + 3)).multiplyScalar(0.5).add(new Vector3(0, 0.05, 0));
    return [`hand${row * 2 + half + 1}`, { p: point(middle.clone().add(new Vector3(0.62, 0.24, 0))), t: point(middle), fov: 45 }];
  }))),
};

export class Chart {
  readonly #things: Mesh<BufferGeometry, SceneMaterial>;
  readonly #balls: Mesh<BufferGeometry, SceneMaterial>;
  readonly #steps: Mesh;
  readonly #labels: HTMLElement[];
  #visible = false;
  #round = false;
  names = false;

  constructor(stage: Stage) {
    const shown = samples();
    const placed = (i: number, shape: Shape, turn: number) => shape.at(...point(spot(i)), 0, 90 + turn);
    this.#things = new Mesh(all(...shown.map(({ thing }, i) => placed(i, thing, 14))).geometry(), stage.materials.set());
    this.#balls = new Mesh(all(...shown.map(({ ball }, i) => placed(i, ball, 0))).geometry(), this.#things.material);
    const long = COLUMNS * WIDE + 0.12;
    const steps = all(
      ...[0, 1, 2, 3].map((row) => {
        const deep = DEEP * (4 - row);
        return block(deep, 0.05 + row * UP, long).at(AT.x + 0.1 - row * DEEP - deep / 2, LOWEST - 0.025 + (row * UP) / 2, AT.z);
      }),
      block(0.7, LOWEST - 0.05, long - 0.1).at(AT.x - 0.32, (LOWEST - 0.05) / 2, AT.z),
    );
    this.#steps = new Mesh(steps.of('plaster', 'grey_warm').geometry(), stage.materials.set());
    for (const mesh of [this.#things, this.#balls, this.#steps]) stage.join(mesh);
    this.#labels = shown.map(({ name }) => {
      const label = document.createElement('span');
      label.textContent = name;
      label.style.cssText = 'position:fixed;font:12px sans-serif;color:#fff;text-shadow:0 0 3px #000;transform:translateX(-50%);display:none';
      return document.body.appendChild(label);
    });
    this.visible = false;
  }

  get visible(): boolean {
    return this.#visible;
  }

  set visible(on: boolean) {
    this.#visible = this.#steps.visible = on;
    this.#things.visible = on && !this.#round;
    this.#balls.visible = on && this.#round;
  }

  /** Balls instead of things: they give nothing away but the craft. */
  set round(on: boolean) {
    this.#round = on;
    this.visible = this.#visible;
  }

  set grime(grime: Grime) {
    this.#things.material.grime = grime;
  }

  /** At the chart the hand lamp is where a hand would hold it, and not under a bonnet. */
  holdLamp({ lamp }: Stage, hour: DaylightName): void {
    lamp.on = hour === 'lamp';
    lamp.at.set(0.75, 1.75, AT.z + 0.45);
    lamp.to.set(AT.x - 0.3, 1.2, AT.z).sub(lamp.at).normalize();
  }

  update(camera: PerspectiveCamera): void {
    this.#labels.forEach((label, i) => {
      const on = this.names && this.visible;
      label.style.display = on ? '' : 'none';
      if (!on) return;
      const at = spot(i, -0.012).add(new Vector3(0.08, 0, 0)).project(camera);
      label.style.left = `${(at.x * 0.5 + 0.5) * 100}%`;
      label.style.top = `${(0.5 - at.y * 0.5) * 100}%`;
    });
  }
}
