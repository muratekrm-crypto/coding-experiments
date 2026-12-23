/**
 * Bench page for the test tools: a little demonstration rig that needs every one of them.
 * The button wants a click, the lever a drag, the bell a key (space), the brass knob the mouse
 * wheel, and L asks for pointer lock. `?scene=stores` hangs up far too many spare wheels, so the
 * budget has something to complain about. `?fail=console|missing|throw|never` breaks the page.
 */
import {
  CatmullRomCurve3, Color, DataTexture, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight,
  LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, Path, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PMREMGenerator, PointLight,
  QuadraticBezierCurve3, Quaternion, Raycaster, RepeatWrapping, RGBAFormat, Scene, Shape, SphereGeometry,
  SplineCurve, SpotLight, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Loop } from '../app/loop.ts';
import { installTestApi, provide, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { cameraMarks, counters, screenHit } from '../test/three.ts';

const TAU = Math.PI * 2;
const LEVER_REACH = 0.9; // Radians to either side.
const TOP_SPEED = 1.4; // Turns of the flywheel per second.
const PULLEY = { wheel: 0.1, fan: 0.036, z: -0.15 };
const WHEEL_AT = new Vector3(-0.3, 0.43, 0);
const FAN_AT = new Vector3(0.235, 0.53, 0);
const LEVER_AT = new Vector3(0.11, 0.035, 0.27);

const CAMERAS: Record<string, FreeCam> = {
  front: { p: [0.18, 0.74, 1.95], t: [-0.03, 0.33, 0], fov: 34 },
  side: { p: [1.45, 0.62, 1.15], t: [0.08, 0.27, 0.02], fov: 34 },
};

/** Everything that decides what the picture shows. */
const state = {
  time: 0,
  lever: 0.35, // 0 stopped, 1 fastest
  speed: 0.49,
  turn: 0,
  lamp: false,
  clicks: 0,
  rings: 0,
  sinceRing: 1e3,
  trim: 0,
  look: { yaw: 0, pitch: 0 },
  lock: 'none' as 'none' | 'held' | 'refused' | 'lost',
};

function live(dt: number): void {
  state.time += dt;
  state.sinceRing += dt;
  // A heavy wheel: it needs about a second to follow the lever.
  state.speed += (state.lever * TOP_SPEED - state.speed) * (1 - Math.exp(-dt / 0.9));
  state.turn += state.speed * dt;
}

// ---- Surfaces ----------------------------------------------------------------------------------

/** Value noise that repeats after `period` cells across and `periodY` down. */
function noise(x: number, y: number, period: number, periodY = period): number {
  const value = (i: number, j: number) => {
    const a = ((i % period) + period) % period;
    const b = ((j % periodY) + periodY) % periodY;
    let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b + period, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
    return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const [u, v] = [smooth(x - i), smooth(y - j)];
  const top = value(i, j) * (1 - u) + value(i + 1, j) * u;
  const bottom = value(i, j + 1) * (1 - u) + value(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** A grey picture from a function of 0..1 coordinates, with every mip level. */
function greyTexture(size: number, repeat: [number, number], shade: (u: number, v: number) => number): DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const level = Math.round(Math.min(1, Math.max(0, shade(x / size, y / size))) * 255);
      data.set([level, level, level, 255], (y * size + x) * 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const woodGrain = greyTexture(512, [1.6, 1.6], (u, v) => {
  const bend = noise(u * 4, v * 4, 4) * 0.08;
  const rings = noise((v + bend) * 24, u * 2, 24, 2) * 0.6 + noise((v + bend) * 96, u * 6, 96, 6) * 0.4;
  return 0.62 + rings * 0.38;
});
const mottled = greyTexture(256, [3, 3], (u, v) =>
  0.5 + 0.25 * noise(u * 6, v * 6, 6) + 0.15 * noise(u * 23, v * 23, 23) + 0.1 * noise(u * 90, v * 90, 90));
const trowelled = greyTexture(512, [10, 3.75], (u, v) =>
  0.62 + 0.2 * noise(u * 6, v * 6, 6) + 0.12 * noise(u * 28, v * 28, 28) + 0.06 * noise(u * 128, v * 128, 128));

const metal = (color: number, roughness: number) =>
  new MeshStandardMaterial({ color, metalness: 1, roughness, roughnessMap: mottled });
const paint = (color: number, bumpScale = 0.6) =>
  new MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, bumpMap: mottled, bumpScale });

const steel = metal(0x9ba1a5, 0.45);
const iron = metal(0x55585a, 0.8);
const brass = metal(0xb9903f, 0.42);
const green = paint(0x2f5b49);
const mustard = paint(0xd8a02a);
const tomato = paint(0xc4412e, 0.1);
const chalk = paint(0xdad5c8, 0.2);
const rubber = new MeshStandardMaterial({ color: 0x2a2928, roughness: 0.85 });
const wood = new MeshStandardMaterial({ color: 0xb98a58, map: woodGrain, roughness: 0.75, bumpMap: woodGrain, bumpScale: 1.5 });
const plaster = new MeshStandardMaterial({ color: 0x9db9ba, map: trowelled, roughness: 0.95, bumpMap: trowelled, bumpScale: 5 });
const lampGlass = new MeshPhysicalMaterial({ color: 0xc8472f, roughness: 0.15, clearcoat: 1, emissive: 0xff5a2a, emissiveIntensity: 0 });

// ---- Shapes ------------------------------------------------------------------------------------

/** A turned part around Z, from points of [radius, distance along the axis], given from +Z to −Z. */
function turned(section: readonly (readonly [number, number])[], segments = 40): BufferGeometry {
  return new LatheGeometry(section.map(([r, z]) => new Vector2(r, -z)), segments).rotateX(-Math.PI / 2);
}

function plate(shape: Shape, depth: number, bevel = 0.004): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 24,
  });
  return geometry.translate(0, 0, -depth / 2);
}

/** A rectangle with round corners whose long sides bow a little. */
function slab(width: number, height: number, radius: number, bow = 0.004): Shape {
  const [x, y, r] = [width / 2, height / 2, radius];
  const shape = new Shape().moveTo(-x + r, -y);
  shape.quadraticCurveTo(0, -y - bow, x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  shape.quadraticCurveTo(0, y + bow, -x + r, y).quadraticCurveTo(-x, y, -x, y - r);
  return shape.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
}

function add(parent: Object3D, geometry: BufferGeometry, material: Material, at?: readonly [number, number, number]): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  if (at !== undefined) mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

function flywheel(): Group {
  const wheel = new Group();
  add(wheel, turned([[0.262, 0.024], [0.27, 0.032], [0.31, 0.034], [0.322, 0.026], [0.326, 0], [0.322, -0.026], [0.31, -0.034], [0.27, -0.032], [0.262, -0.024], [0.262, 0.024]], 72), green);
  add(wheel, turned([[0, 0.05], [0.05, 0.05], [0.06, 0.04], [0.066, 0], [0.06, -0.04], [0.05, -0.05], [0, -0.05]]), green);
  for (let i = 0; i < 5; i++) {
    const spoke = add(wheel, new TubeGeometry(new QuadraticBezierCurve3(
      new Vector3(0.05, 0, 0), new Vector3(0.15, 0.075, 0), new Vector3(0.272, 0, 0)), 16, 0.0165, 10), green);
    spoke.scale.z = 0.75;
    spoke.rotation.z = (i / 5) * TAU + (i % 2) * 0.015;
  }
  // The painted mark is what makes one turn visible.
  add(wheel, new TorusGeometry(0.292, 0.021, 10, 16, 0.24), chalk, [0, 0, 0.0185]).rotation.z = 0.5;
  add(wheel, turned([[0, 0.135], [0.012, 0.135], [0.017, 0.13], [0.017, -0.19], [0, -0.19]], 20), steel);
  // The belt pulley sits behind the rear stand, on the same shaft.
  const { wheel: r, z } = PULLEY;
  add(wheel, turned([[0, z + 0.018], [r + 0.012, z + 0.018], [r - 0.004, z + 0.003], [r - 0.004, z - 0.003], [r + 0.012, z - 0.018], [0, z - 0.018]]), iron);
  wheel.position.copy(WHEEL_AT);
  return wheel;
}

function stand(z: number): Group {
  const group = new Group();
  const legs = new Shape()
    .moveTo(-0.17, 0).lineTo(-0.028, 0.415).quadraticCurveTo(0, 0.475, 0.028, 0.415).lineTo(0.17, 0)
    .lineTo(0.115, 0).quadraticCurveTo(0, 0.07, -0.115, 0).lineTo(-0.17, 0);
  const opening = new Path().moveTo(-0.075, 0.1).quadraticCurveTo(0, 0.135, 0.075, 0.1).lineTo(0.012, 0.32)
    .quadraticCurveTo(0, 0.34, -0.012, 0.32).lineTo(-0.075, 0.1);
  legs.holes.push(opening);
  add(group, plate(legs, 0.018), iron, [WHEEL_AT.x, 0.004, z]);
  add(group, turned([[0.018, 0.022], [0.036, 0.022], [0.04, 0.016], [0.04, -0.016], [0.036, -0.022], [0.018, -0.022]]), brass, [WHEEL_AT.x, WHEEL_AT.y, z]);
  return group;
}

function belt(): Mesh {
  const [a, b] = [WHEEL_AT, FAN_AT];
  const { wheel: big, fan: small, z } = PULLEY;
  const line = Math.atan2(b.y - a.y, b.x - a.x);
  // Where the straight stretches leave the round ones.
  const open = Math.acos((big - small) / Math.hypot(b.x - a.x, b.y - a.y));
  const points: Vector3[] = [];
  const arc = (centre: Vector3, radius: number, from: number, to: number) => {
    for (let i = 0; i <= 14; i++) {
      const angle = from + ((to - from) * i) / 14;
      points.push(new Vector3(centre.x + Math.cos(angle) * radius, centre.y + Math.sin(angle) * radius, z));
    }
  };
  arc(a, big, line + open, line + TAU - open);
  arc(b, small, line - open, line + open);
  return new Mesh(new TubeGeometry(new CatmullRomCurve3(points, true, 'centripetal'), 220, 0.0075, 8, true), rubber);
}

function fan(): Group {
  const group = new Group();
  const { fan: r, z } = PULLEY;
  add(group, turned([[0, 0.075], [0.008, 0.075], [0.01, 0.07], [0.01, -0.18], [0, -0.18]], 16), steel);
  add(group, turned([[0, z + 0.015], [r + 0.009, z + 0.015], [r - 0.004, z], [r + 0.009, z - 0.015], [0, z - 0.015]], 28), iron);
  add(group, turned([[0, 0.068], [0.014, 0.064], [0.028, 0.045], [0.03, 0.02], [0, 0.018]], 24), brass);
  const blade = new Shape().moveTo(0.02, -0.012).bezierCurveTo(0.06, -0.06, 0.14, -0.055, 0.15, -0.005)
    .bezierCurveTo(0.15, 0.035, 0.07, 0.025, 0.02, 0.012).lineTo(0.02, -0.012);
  const geometry = plate(blade, 0.002, 0.0012);
  for (let i = 0; i < 4; i++) {
    const arm = new Group();
    arm.rotation.z = (i / 4) * TAU;
    arm.position.z = 0.035;
    add(arm, geometry, i === 0 ? tomato : brass).rotation.x = 0.5;
    group.add(arm);
  }
  group.position.copy(FAN_AT);
  return group;
}

/** Turned upright things: the post under the fan and the one under the bell. */
function post(section: readonly (readonly [number, number])[]): BufferGeometry {
  return new LatheGeometry(section.map(([r, y]) => new Vector2(r, y)), 32);
}

function build(scene: Scene) {
  const named = new Map<string, Object3D>();
  const name = <T extends Object3D>(id: string, object: T): T => {
    object.name = id;
    named.set(id, object);
    return object;
  };

  // The bench: two planks that don't quite meet, one of them a little lower.
  const grain = (geometry: BufferGeometry) => geometry.rotateX(-Math.PI / 2);
  add(scene, grain(plate(slab(2.5, 0.44, 0.02, 0.006), 0.05, 0.008)), wood, [0, -0.033, 0.215]);
  add(scene, grain(plate(slab(2.5, 0.36, 0.02, 0.005), 0.05, 0.008)), wood, [0.02, -0.035, -0.205]).rotation.y = 0.004;
  const wall = add(scene, new PlaneGeometry(16, 6), plaster, [0, 1, -0.46]);
  wall.castShadow = false;

  scene.add(stand(0.085), stand(-0.085));
  const wheel = name('wheel', flywheel());
  const blades = name('fan', fan());
  scene.add(wheel, blades);
  const strap = belt();
  strap.castShadow = true;
  scene.add(strap);
  add(scene, post([[0.07, 0], [0.072, 0.012], [0.05, 0.022], [0.02, 0.045], [0.016, 0.2], [0.02, 0.44], [0.026, 0.49], [0.028, 0.53], [0.02, 0.548], [0, 0.55]]), iron, [FAN_AT.x, 0, -0.06]);

  // The lever and its sector.
  const sector = new Shape().moveTo(-0.085, 0).absarc(0, 0.02, 0.1, Math.PI - 0.1, 0.1, true).lineTo(0.085, 0).lineTo(-0.085, 0);
  add(scene, plate(sector, 0.01, 0.003), mustard, [LEVER_AT.x, 0.002, LEVER_AT.z - 0.024]);
  add(scene, new TorusGeometry(0.086, 0.0025, 6, 32, 2 * LEVER_REACH), rubber, [LEVER_AT.x, LEVER_AT.y - 0.015, LEVER_AT.z - 0.0155])
    .rotation.z = Math.PI / 2 - LEVER_REACH;
  const lever = new Group();
  lever.position.copy(LEVER_AT);
  add(lever, turned([[0, 0.014], [0.012, 0.013], [0.018, 0.007], [0.018, -0.012], [0, -0.012]], 24), steel);
  add(lever, post([[0.008, 0], [0.0065, 0.08], [0.006, 0.17]]), steel);
  name('lever', add(lever, new SphereGeometry(0.025, 28, 20), tomato, [0, 0.185, 0])).scale.y = 1.1;
  scene.add(lever);

  // The box with the button, the lamp and the knob.
  const box = new Group();
  box.position.set(0.56, 0.146, 0.13);
  box.rotation.y = -0.16;
  add(box, plate(slab(0.25, 0.27, 0.03, 0.002), 0.1, 0.01), mustard);
  for (const [i, [x, y]] of ([[-0.102, 0.113], [0.101, 0.112], [-0.103, -0.112], [0.102, -0.113]] as const).entries()) {
    const screw = add(box, turned([[0, 0.006], [0.008, 0.005], [0.0105, 0]], 14), steel, [x, y, 0.06]);
    add(screw, plate(slab(0.014, 0.0022, 0.0008, 0), 0.0006, 0.0003), rubber, [0, 0, 0.0056]);
    screw.rotation.z = i * 1.9 + 0.4;
  }
  add(box, turned([[0.03, 0.014], [0.036, 0.013], [0.041, 0.006], [0.041, 0], [0.03, 0]]), steel, [-0.045, -0.03, 0.06]);
  const button = name('button', add(box, turned([[0, 0.034], [0.018, 0.032], [0.027, 0.026], [0.029, 0.018], [0.027, 0.012], [0.027, -0.01]]), tomato, [-0.045, -0.03, 0.06]));
  add(box, turned([[0.022, 0.01], [0.028, 0.009], [0.031, 0]]), brass, [-0.045, 0.07, 0.06]);
  const lamp = name('lamp', add(box, new SphereGeometry(0.0225, 24, 16), lampGlass, [-0.045, 0.07, 0.066]));
  const glow = new PointLight(0xff6a34, 0, 1.6);
  glow.position.set(-0.045, 0.07, 0.15);
  box.add(glow);
  const knob = name('knob', new Group());
  knob.position.set(0.062, 0.02, 0.06);
  const grip = new Shape();
  for (let i = 0; i <= 72; i++) {
    const angle = (i / 72) * TAU;
    const radius = 0.026 + 0.0014 * Math.cos(angle * 12);
    grip[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  add(knob, plate(grip, 0.016, 0.002), brass, [0, 0, 0.012]);
  add(knob, plate(slab(0.004, 0.018, 0.001, 0), 0.001, 0.0005), rubber, [0, 0.013, 0.0225]);
  box.add(knob);
  scene.add(box);

  // The bell. It hangs on its post by the crown, so it can swing.
  const bell = name('bell', new Group());
  bell.position.set(-0.78, 0.315, 0.1);
  add(scene, post([[0.075, 0], [0.078, 0.014], [0.055, 0.026], [0.02, 0.045], [0.013, 0.09], [0.012, 0.3], [0.016, 0.325], [0, 0.34]]), iron, [-0.78, 0, 0.1]);
  const outside = new SplineCurve([[0.012, 0.014], [0.045, 0.006], [0.074, -0.018], [0.086, -0.056], [0.097, -0.09], [0.118, -0.11]]
    .map(([r = 0, y = 0]) => new Vector2(r, y))).getPoints(28);
  const inside = outside.map(({ x, y }) => new Vector2(x - 0.004, y - 0.004));
  add(bell, new LatheGeometry([...inside, ...outside.toReversed()], 56), brass);
  add(scene, post([[0.008, 0], [0.007, 0.03], [0, 0.034]]), steel, [-0.78, 0.33, 0.1]);
  scene.add(bell);
  const hammer = new Group();
  hammer.position.set(-0.6, 0.02, 0.1);
  add(hammer, post([[0.007, 0], [0.005, 0.2]]), steel);
  add(hammer, new SphereGeometry(0.019, 20, 14), steel, [0, 0.205, 0]);
  add(scene, plate(slab(0.07, 0.05, 0.012, 0.001), 0.04, 0.004), iron, [-0.598, 0.025, 0.1]);
  scene.add(hammer);

  return { named, wheel, blades, lever, button, lamp, glow, knob, bell, hammer };
}

function stores(scene: Scene): void {
  for (let i = 0; i < 40; i++) {
    const spare = flywheel();
    const [column, row] = [i % 10, Math.floor(i / 10)];
    spare.position.set((column - 4.5) * 0.36 + (row % 2) * 0.17, 0.1 + row * 0.33, -0.25);
    spare.rotation.z = i * 2.4;
    spare.scale.setScalar(0.45 + (i % 3) * 0.04);
    scene.add(spare);
  }
}

// ---- Page --------------------------------------------------------------------------------------

function boot(canvas: HTMLCanvasElement, query: URLSearchParams): void {
  const loop = new Loop('real');
  installTestApi(loop);

  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(0x14110f);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();
  const parts = build(scene);
  if (query.get('scene') === 'stores') stores(scene);

  const camera = new PerspectiveCamera(34, 1, 0.05, 20);

  // ---- Light
  const sun = new DirectionalLight(0xffe0b0, 1);
  sun.position.set(-1.7, 2.1, 1.9);
  sun.target.position.set(0, 0.2, 0);
  Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1.2, bottom: -1.2, near: 0.5, far: 6 });
  const sky = new HemisphereLight(0xbcd6e4, 0x7a5a3c, 1);
  const bulb = new SpotLight(0xffc27a, 1, 5, 0.75, 0.7, 1.6);
  bulb.position.set(0.25, 1.75, 0.75);
  bulb.target.position.set(-0.1, 0.1, 0);
  for (const light of [sun, bulb]) {
    light.castShadow = true;
    light.shadow.radius = 4;
    light.shadow.normalBias = 0.012;
  }
  scene.add(sun, sun.target, sky, bulb, bulb.target);
  const lights: Record<string, () => void> = {
    noon: () => {
      [sun.intensity, sky.intensity, bulb.intensity, scene.environmentIntensity] = [3.6, 0.9, 0, 0.5];
    },
    lamp: () => {
      [sun.intensity, sky.intensity, bulb.intensity, scene.environmentIntensity] = [0, 0.1, 16, 0.12];
    },
  };
  const choose = <T>(from: Record<string, T>, kind: string, wanted: string): T => {
    const found = from[wanted];
    if (found === undefined) throw new Error(`There is no ${kind} "${wanted}", only ${Object.keys(from).join(', ')}`);
    return found;
  };
  const light = (wanted: string) => choose(lights, 'light', wanted)();

  // ---- Quality
  let sharpest = 2;
  const fit = () => {
    const { innerWidth: width, innerHeight: height } = window;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, sharpest));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  const levels = { low: [1024, 512, 1], high: [2048, 1024, 2] } as const;
  const quality = (wanted: string) => {
    const [sunMap, bulbMap, ratio] = choose<(typeof levels)[keyof typeof levels]>(levels, 'quality', wanted);
    for (const [from, size] of [[sun, sunMap], [bulb, bulbMap]] as const) {
      from.shadow.mapSize.setScalar(size);
      from.shadow.map?.dispose();
      from.shadow.map = null;
    }
    sharpest = ratio;
    fit();
  };
  window.addEventListener('resize', fit);

  // ---- Camera: a mark, turned by the player's look
  const place = cameraMarks(camera, CAMERAS);
  const straight = new Quaternion();
  const cam = (where: string | FreeCam) => {
    place(where);
    straight.copy(camera.quaternion);
  };
  const up = new Vector3(0, 1, 0);
  const right = new Vector3(1, 0, 0);
  const turnHead = () => {
    camera.quaternion.setFromAxisAngle(up, state.look.yaw).multiply(straight)
      .multiply(new Quaternion().setFromAxisAngle(right, state.look.pitch));
    camera.updateMatrixWorld();
  };

  light('noon');
  quality('high');
  cam('front');

  // ---- Input
  const ray = new Raycaster();
  const aim = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
  };
  const under = (): string => {
    for (let object: Object3D | null = ray.intersectObject(scene)[0]?.object ?? null; object; object = object.parent) {
      if (object.name !== '') return object.name;
    }
    return '';
  };
  let dragging: 'lever' | 'head' | null = null;
  const leverPlane = new Plane(new Vector3(0, 0, 1), -LEVER_AT.z);
  canvas.addEventListener('pointerdown', (event) => {
    if (state.lock === 'held') return;
    aim(event);
    const target = under();
    if (target === 'button') {
      state.clicks++;
      state.lamp = !state.lamp;
    }
    dragging = target === 'lever' ? 'lever' : target === '' ? 'head' : null;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => {
    dragging = null;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (state.lock === 'held' || dragging === 'head') {
      state.look.yaw -= event.movementX * 0.0015;
      state.look.pitch = Math.min(0.6, Math.max(-0.6, state.look.pitch - event.movementY * 0.0015));
    } else if (dragging === 'lever') {
      aim(event);
      const at = ray.ray.intersectPlane(leverPlane, new Vector3());
      if (at === null) return;
      const angle = Math.atan2(at.x - LEVER_AT.x, Math.max(0.02, at.y - LEVER_AT.y));
      state.lever = (Math.min(LEVER_REACH, Math.max(-LEVER_REACH, angle)) / LEVER_REACH + 1) / 2;
    }
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    state.trim += Math.sign(event.deltaY);
  }, { passive: false });
  document.addEventListener('pointerlockchange', () => {
    state.lock = document.pointerLockElement === canvas ? 'held' : 'lost';
  });
  document.addEventListener('pointerlockerror', () => {
    state.lock = 'refused';
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space') {
      state.rings++;
      state.sinceRing = 0;
    } else if (event.code === 'KeyL') {
      // Older browsers return nothing; newer ones also reject, which `pointerlockerror` already tells.
      void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    }
  });

  // ---- Frames
  loop.on('sim', live);
  loop.on('view', () => {
    turnHead();
    parts.wheel.rotation.z = -state.turn * TAU;
    parts.blades.rotation.z = -state.turn * TAU * (PULLEY.wheel / PULLEY.fan);
    parts.lever.rotation.z = -(state.lever * 2 - 1) * LEVER_REACH;
    parts.button.position.z = 0.06 - (state.lamp ? 0.008 : 0);
    parts.knob.rotation.z = -state.trim * 0.35;
    lampGlass.emissiveIntensity = state.lamp ? 2.2 : 0;
    parts.glow.intensity = state.lamp ? 0.09 : 0;
    const swing = Math.exp(-state.sinceRing * 1.6);
    parts.bell.rotation.z = 0.2 * swing * Math.sin(state.sinceRing * 17);
    // The hammer strikes at once and falls back within a quarter of a second.
    parts.hammer.rotation.z = 0.24 * Math.max(0, 1 - state.sinceRing * 4) - 0.12;
  });
  loop.on('render', () => renderer.render(scene, camera));

  provide({
    state: () => structuredClone(state),
    send: (command) => {
      const { lever } = command as { lever?: number };
      if (typeof lever !== 'number') throw new Error('The rig only knows the command { lever: 0..1 }');
      state.lever = Math.min(1, Math.max(0, lever));
      return [];
    },
    fast: (seconds) => {
      for (let left = Math.round(seconds * 60); left > 0; left--) live(1 / 60);
    },
    cam, light, quality,
    look: counters(renderer, loop),
    text: () => [
      state.speed < 0.02 ? 'The flywheel stands still.' : `The flywheel turns ${state.speed.toFixed(1)} times a second.`,
      state.lamp ? 'The lamp is lit.' : 'The lamp is dark.',
      state.sinceRing < 2 ? 'The bell is ringing.' : '',
    ].filter(Boolean).join(' '),
    hit: screenHit(camera, canvas, (wanted) => parts.named.get(wanted)),
  });

  // ---- Broken on purpose, to try the tools on
  const fail = query.get('fail');
  if (fail === 'console') console.error('This error is here on purpose');
  if (fail === 'missing') void fetch('../assets/not-there.wasm');
  if (fail === 'never') whenReady(new Promise(() => {}), 'a pack that never comes');
  if (fail === 'throw') {
    loop.on('sim', () => {
      throw new Error('This frame fails on purpose');
    });
  }

  loop.start();
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('harness.html has no canvas with the id "view"');
boot(canvas, new URLSearchParams(location.search));
