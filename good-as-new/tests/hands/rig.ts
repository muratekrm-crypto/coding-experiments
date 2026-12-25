/**
 * The whole bench without a browser: real packs, real rules, a made-up mouse. What it can't tell is
 * how it looks; when things happen and where they are it knows to the frame.
 */
import { existsSync, readFileSync } from 'node:fs';
import { MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { Object3D } from 'three';
import { Foley } from '../../src/audio/foley.ts';
import { AudioGraph } from '../../src/audio/graph.ts';
import { DOCK, Hands } from '../../src/hands/hands.ts';
import { CarMachine } from '../../src/hands/machine.ts';
import { Model } from '../../src/hands/model.ts';
import type { WayName } from '../../src/hands/ways.ts';
import { Book } from '../../src/world/render/book.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Stage } from '../../src/world/render/stage.ts';
import { makePlayer } from '../input/host.ts';

const PACKS = ['keklik_bay', 'keklik_body', 'hands', 'hand_first'] as const;
const path = (name: string) => new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url);

/** The packs are built elsewhere. Without them there is nothing to work on. */
export const missing = PACKS.filter((name) => !existsSync(path(name)));

export interface Sound {
  readonly t: number;
  readonly event: string;
  readonly args: readonly unknown[];
}

const FRAME = 1 / 60;

/** Read once for all the benches of a test: nobody changes them. */
const packs = missing.length > 0 ? null : Promise.all(PACKS.map((name) => parsePack(new Uint8Array(readFileSync(path(name))))));
const book = new Book();

export async function rig(way: WayName = 'pull', done = 0, machine = new CarMachine()) {
  const [bay, body, own, things] = (await packs!).map((pack) => new Model(pack));
  const scene = new Scene();
  const material = new MeshBasicMaterial();
  const stage = {
    scene, book, materials: { set: () => material, glass: () => material, decal: () => material },
    join: (object: Object3D) => scene.add(object),
  } as unknown as Stage;
  const { browser, player } = makePlayer({ world: { floor: { solids: [], ground: [] }, docks: [DOCK], start: { x: 0, z: -2.6, yaw: Math.PI } }, settings: { cuts: true } });
  const sounds: Sound[] = [];
  let time = 0;
  const foley = new Foley(new AudioGraph(), { heard: (event, args) => sounds.push({ t: time, event, args }) });
  const hands = new Hands({ stage, packs: { bay: bay!, body: body!, hands: own!, things: things! }, player, foley, machine });
  hands.ways.way = way;
  hands.work.done = done;

  /** What the player sees. */
  const camera = new PerspectiveCamera();
  /** Mouse travel in pixels. */
  let travel = 0;
  const each: (() => void)[] = [];
  const frame = () => {
    time += FRAME;
    player.frame(FRAME);
    hands.frame(FRAME);
    hands.step(FRAME);
    player.rig.apply(camera);
    for (const act of each) act();
  };
  const step = (seconds: number) => { for (let i = 0; i < Math.round(seconds / FRAME); i++) frame(); };
  player.goTo('bay_front');
  step(0.5);

  const move = (x: number, y: number) => {
    travel += Math.hypot(x - browser.x, y - browser.y);
    browser.moveTo(x, y);
  };
  /** In a hand's way: slow, fast, slow. */
  const moveTo = (x: number, y: number, seconds: number) => {
    const [fromX, fromY] = [browser.x, browser.y];
    const n = Math.max(1, Math.round(seconds / FRAME));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const s = t * t * t * (10 - 15 * t + 6 * t * t);
      move(fromX + (x - fromX) * s, fromY + (y - fromY) * s);
      frame();
    }
  };
  const seen = (point: Vector3) => player.pointer.screen(point)!;
  const bolt = (id: string) => hands.work.bolts.find(({ spot }) => spot.id === id)!;
  return {
    hands, machine, player, browser, scene, camera, sounds, each, step, frame, move, moveTo, seen, bolt,
    get time() { return time; }, get travel() { return travel; },
  };
}
