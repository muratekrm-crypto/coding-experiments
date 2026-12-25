/** What one sees of sounds in the shop: it belongs to the car it comes from, and to nobody else. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { signals } from '../../src/sim/index.ts';
import type { CarRun } from '../../src/sim/index.ts';
import { seen } from '../../src/world/scenes/shop/seen.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { table } from '../car-view/lab.ts';
import { idling, mould, watch } from '../seen/lab.ts';

const { stage: { materials } } = table();
const models = { body: await mould('keklik_body'), bay: await mould('keklik_bay') };

/** A car as far as the paper wants to know it. */
function car(id: string, spot: string, run: CarRun, at: Vector3, bonnet = 1) {
  const matrixWorld = new Matrix4().makeTranslation(at.x, at.y, at.z);
  return { id, spot, run, signals: signals(run), view: { root: { position: at, matrixWorld }, isOpen: () => bonnet } };
}
type Fake = ReturnType<typeof car>;

function shop(...all: Fake[]) {
  const meshes: Mesh<BufferGeometry>[] = [];
  const here = [...all];
  const made = {
    sounds: { when: 'near', larger: false },
    stage: { materials, camera: { position: new Vector3(0, 1.5, -2.9) }, join: (one: Object3D) => void meshes.push(one as Mesh<BufferGeometry>) },
    cars: {
      models,
      get all() { return here; },
      get bay() { return here.find(({ spot }) => spot === 'bay') ?? null; },
      // Asked twice, the rules give two of the same car.
      run: (id: string) => ({ ...here.find((one) => one.id === id)!.run }),
    },
  };
  const part = seen(made as unknown as Shop);
  const papers = meshes.filter(({ name }) => name === 'paper sounds');
  /** Bits of paper in the air, in triangles: of whoever stands in the bay, and of whoever doesn't. */
  const inAir = () => papers.map(({ geometry }) => geometry.drawRange.count / 3);
  const live = (seconds: number) => {
    const most = [0, 0];
    const lead = here[0];
    if (lead === undefined) return part.step!(1 / 60), inAir();
    watch(lead.run, seconds, 1 / 60, (now, dt) => {
      for (const one of here) one.signals = one === lead ? now : signals(one.run);
      part.step!(dt);
      inAir().forEach((count, i) => { most[i] = Math.max(most[i]!, count); });
    });
    return most;
  };
  return { ...made, here, part, inAir, live, meshes };
}

test('a belt that squeals in the bay throws paper there, and nowhere else', () => {
  const { live } = shop(car('taxi', 'bay', idling('belt_slack'), new Vector3()));
  const [bay, outside] = live(1);
  assert.ok(bay! > 20, `${bay} triangles`);
  assert.equal(outside, 0);
});

test('whoever waits outside with a squeal shows it, too, until it is far away', () => {
  const s = shop(car('taxi', 'kerb', idling('belt_slack'), new Vector3(0, 0, 6), 0));
  s.sounds.when = 'always';
  assert.ok(s.live(1)[1]! > 0);
  s.stage.camera.position.set(0, 1.5, -20);
  s.live(0.1);
  assert.deepEqual(s.inAir(), [0, 0]);
});

test('when the car has gone, or another game has begun, nothing of it stays in the air', () => {
  const s = shop(car('taxi', 'bay', idling('belt_slack'), new Vector3()));
  s.live(1);
  assert.ok(s.inAir()[0]! > 0);
  // The same name, and another car.
  s.here[0] = car('taxi', 'bay', idling(null, true), new Vector3());
  s.part.step!(1 / 60);
  assert.ok(s.inAir()[0]! < 20, 'the paper of the other one still flies');
  s.here.length = 0;
  s.live(0);
  assert.deepEqual(s.inAir(), [0, 0]);
});

test('whoever wants none sees none, and nothing new is made for another car', () => {
  const s = shop(car('taxi', 'bay', idling('belt_slack'), new Vector3()));
  s.sounds.when = 'off';
  assert.equal(s.live(1)[0], 0);
  const made = s.meshes.length;
  s.here[0] = car('cream', 'bay', idling('tappet_loose', true), new Vector3());
  s.live(0.2);
  assert.equal(s.meshes.length, made);
});
