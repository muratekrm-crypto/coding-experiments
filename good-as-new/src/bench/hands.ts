/**
 * Working with the hands, on one car. `?done=50` starts with a practised hand, and from `?done=2` on
 * a pull goes on over the neighbours. Keys 1 and 2, or `?way=turn`, choose between pulling and going round.
 */
import { Raycaster, Vector3 } from 'three';
import { Loop } from '../app/loop.ts';
import { Foley } from '../audio/foley.ts';
import { AudioGraph } from '../audio/graph.ts';
import { DOCK, Hands } from '../hands/hands.ts';
import { CarMachine } from '../hands/machine.ts';
import { loadModel } from '../hands/model.ts';
import { WAYS } from '../hands/ways.ts';
import type { WayName } from '../hands/ways.ts';
import { Bindings } from '../input/bindings.ts';
import { Input } from '../input/input.ts';
import { forScripts } from '../input/scripted.ts';
import { readSettings } from '../input/settings.ts';
import { hidden } from './cover.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import { cameraMarks, counters, onScreen } from '../test/three.ts';
import { Player } from '../world/camera/player.ts';
import { DAYLIGHT } from '../world/render/daylight.ts';
import { Place, evenVolume } from '../world/render/place.ts';
import { Stage } from '../world/render/stage.ts';

const PACKS = ['keklik_bay', 'keklik_body', 'hands', 'hand_first'] as const;
/** Seconds of sound that are kept to be held against the picture. */
const KEEP = 4000;

function light(stage: Stage): void {
  stage.room = new Place('shop', { low: [-3, -0.2, -4], high: [3, 3.4, 4], mirrorAt: [0, 1.25, -1.7] }, evenVolume({
    door: { level: 0.55, from: [0.1, 0.55, -0.8] }, bounce: { level: 0.3, from: [0.2, -0.3, -0.6] },
    tubes: { level: 0.4, from: [0, 0.9, -0.2] }, fire: { level: 0.05, from: [0, 0.2, 0.3] },
  }));
  // The hours of the game are made for baked rooms. This is a box with nothing in it, so it has a light of its own.
  stage.light = {
    ...DAYLIGHT.noon, exposure: { inside: 0.9, outside: 0.9 },
    inside: {
      door: { colour: '#a9bfd8', strength: 1 }, bounce: { colour: '#ffe0b4', strength: 0.4 },
      tubes: { colour: '#fff0d2', strength: 0.42 }, fire: { colour: '#ff8240', strength: 0.7 },
    },
  };
  // An inspection lamp hooked under the bonnet.
  Object.assign(stage.lamp, { on: true, colour: '#ffdca8', strength: 2.4, angle: 0.95, reach: 4 });
  stage.lamp.at.set(0.32, 1.42, -1.28);
  stage.lamp.to.set(-0.38, -0.8, -0.28).normalize();
}

async function boot(canvas: HTMLCanvasElement, cursor: SVGElement, loop: Loop, query: URLSearchParams): Promise<void> {
  const stage = new Stage(canvas, { quality: 'high', autoScale: !testing });
  const fit = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  addEventListener('resize', fit);
  fit();
  const base = import.meta.env.DEV ? '/' : new URL('..', import.meta.url).href;
  const [bay, body, own, things] = await Promise.all(PACKS.map((name) => loadModel(`${base}assets/packs/${name}.wasm`)));
  await stage.load();
  light(stage);

  const graph = new AudioGraph();
  const sounds: { t: number; event: string; args: readonly unknown[] }[] = [];
  let time = 0;
  const foley = new Foley(graph, testing ? { heard: (event, args) => { if (sounds.push({ t: time, event, args }) > KEEP) sounds.shift(); } } : {});
  for (const event of ['pointerdown', 'keydown'] as const) addEventListener(event, () => void graph.unlock());

  const input = new Input({ canvas, window, document }, new Bindings());
  const caster = new Raycaster();
  const given = Object.fromEntries([...query].map(([name, value]) => [name, value === 'true' ? true : value === 'false' ? false : Number(value)]));
  const player: Player = new Player({
    input, settings: readSettings(given), camera: stage.camera,
    world: {
      floor: { solids: [{ kind: 'box', at: [0, 0.2], size: [1.6, 4.1], from: 0.25, to: 1 }], ground: [] },
      docks: [DOCK], start: { x: 0.1, z: -2.75, yaw: Math.PI, pitch: -0.5 },
    },
    aim: (ray) => {
      caster.ray.copy(ray);
      const [first] = caster.intersectObjects(stage.scene.children, true);
      return first === undefined ? null : { point: first.point, lean: 'bay_front' };
    },
  });
  const machine = new CarMachine();
  const hands = new Hands({ stage, packs: { bay: bay!, body: body!, hands: own!, things: things! }, player, foley, machine });
  const { work, ways } = hands;
  const wanted = query.get('way');
  if (WAYS.some((name) => name === wanted)) ways.way = wanted as WayName;
  hands.practice = Number(query.get('done') ?? 0);
  player.goTo(DOCK.id);

  let free = false;
  loop.on('input', (dt) => {
    time += dt;
    player.frame(dt);
    WAYS.forEach((name, i) => { if (input.pressed(`tool.${(i + 1) as 1 | 2}`)) ways.way = name; });
    hands.frame(dt);
  });
  loop.on('sim', (dt) => hands.step(dt));
  const ahead = new Vector3();
  loop.on('view', () => {
    const { pointer, rig, gestures } = player;
    graph.listen(rig.eye.toArray(), stage.camera.getWorldDirection(ahead).toArray());
    cursor.style.transform = `translate(${pointer.at.x}px, ${pointer.at.y}px)`;
    cursor.style.opacity = free ? '0' : gestures.busy ? '0.25' : '0.9';
  });
  loop.on('render', (dt) => stage.draw(dt));

  const look = cameraMarks(stage.camera, { dock: { p: DOCK.at, t: DOCK.to, fov: DOCK.fov ?? 46 } });
  provide({
    state: () => ({
      way: ways.way, done: hands.practice, time, task: work.task, size: work.size, busy: work.busy,
      bolts: Object.fromEntries(work.bolts.map((bolt) => [bolt.spot.id, { where: bolt.where, arc: work.gripOn(bolt).arc, turn: bolt.thread.turn, load: bolt.thread.load, stripped: bolt.thread.stripped, rules: machine.bolt(bolt.spot.id).turn }])),
      give: machine.give(), alternator: machine.part('alternator'), belt: machine.part('belt'),
      ...work.measure(), arms: hidden(hands, stage.camera), notes: work.notes, sounds,
    }),
    look: counters(stage.renderer, loop),
    cam: (where) => {
      free = true;
      look(where);
      stage.blink();
    },
    hit: forScripts(input, player.pointer, (name) => {
      const point = hands.point(name);
      return point === null ? null : onScreen(point, stage.camera, canvas);
    }),
    send: (command) => {
      const { way, done } = command as { way?: WayName; done?: number };
      if (way !== undefined) ways.way = way;
      if (done !== undefined) hands.practice = done;
      return [];
    },
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
const cursor = document.querySelector<SVGElement>('#cursor');
if (canvas === null || cursor === null) throw new Error('hands.html has lost its canvas or its cursor');
const loop = new Loop('real');
installTestApi(loop);
whenReady(boot(canvas, cursor, loop, new URLSearchParams(location.search)), 'the hands');
loop.start();
