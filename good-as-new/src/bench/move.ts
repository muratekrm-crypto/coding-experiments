/**
 * Bench page for walking, looking, leaning in and all gestures. A room with a pit, and a car with
 * its bonnet open at which there is something to do at every dock:
 *   front  sweep over the six bolts, turn the brass wheel
 *   right  pull the dipstick, click the button or hold it
 *   wheel  rub the hub cap clean
 *   pit    wrap tape round the pipe
 * While walking, the drawer of the workbench can be pulled and the lamp above it clicked.
 */
import {
  CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group,
  HemisphereLight, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, Path,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, QuadraticBezierCurve3, Raycaster,
  RepeatWrapping, Scene, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2,
  Vector3, WebGLRenderer,
} from 'three';
import type { BufferGeometry, Material, Object3D, Ray } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Loop } from '../app/loop.ts';
import { Bindings } from '../input/bindings.ts';
import type { GestureKind } from '../input/gestures/types.ts';
import { Input } from '../input/input.ts';
import { forScripts } from '../input/scripted.ts';
import { readSettings } from '../input/settings.ts';
import { installTestApi, provide, testing } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { cameraMarks, counters, onScreen } from '../test/three.ts';
import { Spring } from '../world/camera/motion.ts';
import { Player } from '../world/camera/player.ts';
import { BENCH, CAR, KERB, LID, MOVE_WORLD, PIT, POST, ROD, ROOM, STOOL, WHEELS } from './move-room.ts';

type Point = readonly [number, number, number];

const CAMERAS: Record<string, FreeCam> = {
  wide: { p: [-2.7, 2.3, -5.0], t: [0.5, 0.5, 0.2], fov: 58 },
  pit: { p: [0.9, 2.2, 5.2], t: [0, -0.6, 1.6], fov: 55 },
};

/** Where the hands find something. */
const BOLTS = Array.from({ length: 6 }, (_, i): Point => [-0.36 + i * 0.117 + [0, 0.006, -0.004, 0.003, -0.006, 0.002][i]!, 0.868, -1.33]);
const CRANK = { at: [-0.12, 0.7, -1.64], r: 0.12, axis: [0, 0.25, -1] } as const;
const STICK = { at: [0.44, 0.93, -1.08], axis: [0.3, 1, 0.12], long: 0.3 } as const;
const BUTTON = { at: [0.55, 0.872, -1.4], r: 0.03 } as const;
const HUB = { at: [0.868, 0.305, -1.22], r: 0.165 } as const;
const PIPE = { at: [0, 0.155, -0.98], r: 0.036 } as const;
const DRAWER = { at: [BENCH.at[0] - 0.33, 0.7, -2.75], long: 0.34 } as const;
const LAMP = { at: [1.95, 1.94, -2.95] } as const;

// ---- Surfaces ----------------------------------------------------------------------------------

/** Paints a tile with a seeded brush, so every visit shows the same room. */
function painted(size: number, repeat: readonly [number, number], paint: (g: CanvasRenderingContext2D, random: () => number) => void): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  let seed = 7;
  const random = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0;
    return (seed >>> 0) / 2 ** 32;
  };
  paint(canvas.getContext('2d')!, random);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Soft spots that go on over the edges of the tile. */
function mottle(g: CanvasRenderingContext2D, random: () => number, size: number, base: string, spots: readonly [string, number, number][]): void {
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (const [colour, count, radius] of spots) {
    for (let i = 0; i < count; i++) {
      const [x, y, r] = [random() * size, random() * size, radius * (0.4 + random())];
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (x + ox < -r || x + ox > size + r || y + oy < -r || y + oy > size + r) continue;
          const glow = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          glow.addColorStop(0, colour);
          glow.addColorStop(1, `${colour.slice(0, 7)}00`);
          g.fillStyle = glow;
          g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
      }
    }
  }
}

const concrete = painted(512, [0.45, 0.45], (g, random) => mottle(g, random, 512, '#8d877c',
  [['#a39c8e40', 60, 90], ['#5f5a5238', 50, 70], ['#3a363230', 9, 38], ['#b8b1a22a', 700, 5], ['#4a464026', 700, 5]]));
const plaster = painted(512, [0.5, 0.5], (g, random) => mottle(g, random, 512, '#cfcabb',
  [['#e6e1d440', 40, 110], ['#aea69440', 30, 80], ['#98907e24', 400, 7]]));
const tiles = painted(512, [2, 2], (g, random) => {
  g.fillStyle = '#c9c4b3';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) {
    const [x, y] = [(i % 4) * 128, Math.floor(i / 4) * 128];
    g.fillStyle = `hsl(${176 + random() * 9} ${27 + random() * 8}% ${50 + random() * 9}%)`;
    g.beginPath();
    g.roundRect(x + 4 + random(), y + 4 + random(), 120, 120, 7);
    g.fill();
  }
});
const planks = painted(512, [1, 1], (g, random) => {
  mottle(g, random, 512, '#a97c4e', [['#c0935f50', 30, 120], ['#6f4c2c30', 12, 60]]);
  for (let i = 0; i < 420; i++) {
    const y = random() * 512;
    g.strokeStyle = random() < 0.5 ? '#6b482a30' : '#d3a87530';
    g.lineWidth = 0.6 + random() * 1.8;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(170, y + random() * 14 - 7, 340, y + random() * 14 - 7, 512, y);
    g.stroke();
  }
});

const metal = (color: number, roughness: number) => new MeshStandardMaterial({ color, metalness: 1, roughness });
const matt = (color: number, roughness = 0.85) => new MeshStandardMaterial({ color, roughness });
const paint = (color: number) => new MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.7, clearcoatRoughness: 0.2 });
const steel = metal(0xa3a7a9, 0.42);
const iron = metal(0x5b5d5e, 0.7);
const brass = metal(0xbd9444, 0.38);
const body = paint(0xc9772f);
const inside = matt(0x8f5426, 0.7);
const cream = paint(0xe7dabc);
const green = paint(0x3c6350);
const rubber = matt(0x2a2826);
const soot = matt(0x4b443e, 0.9);
const glass = new MeshPhysicalMaterial({ color: 0x24302f, roughness: 0.08, clearcoat: 1 });
const wood = new MeshStandardMaterial({ map: planks, roughness: 0.75 });
const mustard = matt(0xd8a02a, 0.7);
const tomato = paint(0xc4412e);
const stone = new MeshStandardMaterial({ map: concrete, roughness: 0.95 });
const lens = new MeshPhysicalMaterial({ color: 0xf3e6c4, roughness: 0.2, clearcoat: 1, emissive: 0xffc070, emissiveIntensity: 0 });

// ---- Shapes ------------------------------------------------------------------------------------

function add(parent: Object3D, geometry: BufferGeometry, material: Material, at: Point = [0, 0, 0]): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

const soft = (w: number, h: number, d: number, r = 0.015) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/** A turned part around Y, from points of [radius, height], given from the bottom up. */
const turned = (section: readonly (readonly [number, number])[], segments = 36) =>
  new LatheGeometry(section.map(([r, y]) => new Vector2(r, y)), segments);

/** A side view of (z, y) made `wide` thick across x, with its middle at x = 0. */
function sideways(shape: Shape, wide: number, bevel = 0.02): BufferGeometry {
  return new ExtrudeGeometry(shape, { depth: wide - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20 })
    .translate(0, 0, bevel - wide / 2).rotateY(-Math.PI / 2);
}

/** World coordinates in place of the ones along the shape, so textures don't stretch. */
function mapped(geometry: BufferGeometry, u: 'x' | 'z', v: 'y' | 'z'): BufferGeometry {
  const { position, uv } = geometry.attributes;
  const get = { x: (i: number) => position!.getX(i), y: (i: number) => position!.getY(i), z: (i: number) => position!.getZ(i) };
  for (let i = 0; i < position!.count; i++) uv!.setXY(i, get[u](i), get[v](i));
  return geometry;
}

function room(scene: Scene): void {
  const { left, right, front, back, height } = ROOM;
  const [wide, deep] = [right - left, back - front];
  const half = PIT.wide / 2;

  // The floor with the pit cut out. Shapes lie in x and −z.
  const ground = new Shape().moveTo(left, -front).lineTo(right, -front).lineTo(right, -back).lineTo(left, -back).closePath();
  ground.holes.push(new Path().moveTo(-half, -PIT.from).lineTo(half, -PIT.from).lineTo(half, -PIT.top).lineTo(-half, -PIT.top).closePath());
  add(scene, mapped(new ShapeGeometry(ground).rotateX(-Math.PI / 2), 'x', 'z'), stone).castShadow = false;
  const long = PIT.top - PIT.from;
  for (const side of [-1, 1]) {
    const wall = add(scene, mapped(new PlaneGeometry(long, PIT.deep).rotateY(-side * Math.PI / 2), 'z', 'y'), stone, [side * half, -PIT.deep / 2, PIT.from + long / 2]);
    wall.castShadow = false;
    add(scene, soft(0.05, 0.03, long + 0.1, 0.01), iron, [side * (half + 0.022), 0.004, PIT.from + long / 2]);
    // The yellow line people don't step over, worn where they do.
    for (const [z, l] of [[-1.05, 1.3], [0.65, 1.75], [2.35, 1.4], [3.95, 1.3]] as const) {
      const stripe = add(scene, new PlaneGeometry(0.075, l).rotateX(-Math.PI / 2), mustard, [side * (half + 0.115), 0.003, z]);
      stripe.castShadow = false;
    }
  }
  add(scene, mapped(new PlaneGeometry(PIT.wide, PIT.deep), 'x', 'y'), stone, [0, -PIT.deep / 2, PIT.from]).castShadow = false;
  add(scene, mapped(new PlaneGeometry(PIT.wide, PIT.to - PIT.from).rotateX(-Math.PI / 2), 'x', 'z'), stone, [0, -PIT.deep, (PIT.from + PIT.to) / 2]);
  add(scene, soft(PIT.wide + 0.1, 0.03, 0.05, 0.01), iron, [0, 0.004, PIT.from - 0.022]);
  for (let i = 0; i < PIT.steps; i++) {
    const [rise, tread] = [PIT.deep / PIT.steps, (PIT.top - PIT.to) / PIT.steps];
    const y = -PIT.deep + rise * i;
    add(scene, mapped(soft(PIT.wide, rise + 0.05, tread + 0.03, 0.012), 'x', 'z'), stone, [0, y + rise / 2 - 0.025, PIT.to + tread * (i + 0.5) + 0.015]);
    add(scene, soft(PIT.wide - 0.05 - (i % 3) * 0.02, 0.012, 0.03, 0.005), iron, [0, y + rise - 0.001, PIT.to + tread * i + 0.02]);
  }

  add(scene, mapped(soft(KERB.size[0], KERB.y + 0.04, KERB.size[1], 0.025), 'x', 'z'), stone, [KERB.at[0], KERB.y / 2 - 0.02, KERB.at[1]]);

  // Walls: tiles as high as a hand reaches, a ledge, plaster above.
  const tiled = 1.32;
  const wallpaper = new MeshStandardMaterial({ map: plaster, roughness: 0.95 });
  const glazed = new MeshStandardMaterial({ map: tiles, roughness: 0.35 });
  for (const [x, z, turn, width] of [[left, 0, Math.PI / 2, deep], [right, 0, -Math.PI / 2, deep], [0, front, 0, wide], [0, back, Math.PI, wide]] as const) {
    const wall = new Group();
    add(wall, mapped(new PlaneGeometry(width, tiled), 'x', 'y'), glazed, [0, tiled / 2, 0]);
    add(wall, mapped(new PlaneGeometry(width, height - tiled), 'x', 'y'), wallpaper, [0, (tiled + height) / 2, 0]);
    add(wall, soft(width, 0.045, 0.05, 0.02), green, [0, tiled, 0.02]);
    add(wall, soft(width, 0.09, 0.03, 0.01), soot, [0, 0.045, 0.012]);
    for (const part of wall.children) part.castShadow = false;
    wall.position.set(x, 0, z);
    wall.rotation.y = turn;
    scene.add(wall);
  }
  add(scene, new PlaneGeometry(wide, deep).rotateX(Math.PI / 2), matt(0x6d6253), [0, height, 0]).castShadow = false;
  for (const z of [-4.1, -1.5, 1.25, 3.95]) add(scene, soft(wide, 0.2, 0.14, 0.02), wood, [0, height - 0.09, z]);

  // Light comes in through a row of milky panes high up on both long walls.
  const milky = new MeshStandardMaterial({ color: 0xd8e6e4, emissive: 0xcfe2e6, emissiveIntensity: 1.5, roughness: 0.6 });
  for (const [x, turn] of [[left + 0.015, Math.PI / 2], [right - 0.015, -Math.PI / 2]] as const) {
    for (const z of [-3.4, -0.6, 2.3]) {
      const frame = new Group();
      add(frame, soft(1.75, 0.82, 0.05, 0.015), green);
      for (const [i, w] of [-0.555, 0, 0.555].entries()) add(frame, new PlaneGeometry(0.5, 0.68), milky, [w + (i - 1) * 0.004, 0, 0.027]).castShadow = false;
      frame.position.set(x, 2.35, z);
      frame.rotation.y = turn;
      scene.add(frame);
    }
  }
}

function furniture(scene: Scene): { drawer: Group; shade: Group } {
  const [x, z] = BENCH.at;
  const [w, d] = BENCH.size;
  add(scene, soft(w, 0.07, d, 0.02), wood, [x, BENCH.y - 0.035, z]).rotation.y = 0.004;
  for (const [ox, oz] of [[-0.27, -1.02], [0.27, -1.03], [-0.28, 1.01], [0.27, 1.02]] as const) add(scene, soft(0.09, BENCH.y - 0.06, 0.09, 0.015), wood, [x + ox, (BENCH.y - 0.06) / 2, z + oz]);
  add(scene, soft(w - 0.12, 0.035, d - 0.15, 0.01), wood, [x, 0.2, z]);
  add(scene, soft(0.05, 0.22, 1.02, 0.01), wood, [x - 0.255, 0.7, z - 0.52]);
  add(scene, soft(0.5, 0.2, 0.03, 0.01), wood, [x - 0.02, 0.7, DRAWER.at[2] - 0.29]);
  add(scene, soft(0.5, 0.2, 0.03, 0.01), wood, [x - 0.02, 0.7, DRAWER.at[2] + 0.29]);

  const drawer = new Group();
  add(drawer, soft(0.035, 0.19, 0.54, 0.012), green);
  add(drawer, soft(0.42, 0.015, 0.5, 0.005), wood, [0.22, -0.08, 0]);
  for (const side of [-1, 1]) add(drawer, soft(0.42, 0.13, 0.015, 0.005), wood, [0.22, -0.025, side * 0.245]);
  add(drawer, turned([[0, 0], [0.012, 0.002], [0.011, 0.018], [0.024, 0.026], [0.026, 0.036], [0.016, 0.044], [0, 0.046]]).rotateZ(Math.PI / 2), brass, [-0.017, 0.005, 0]);
  add(drawer, turned([[0, 0], [0.05, 0], [0.052, 0.07], [0.047, 0.07], [0.045, 0.006], [0, 0.006]]), tomato, [0.16, -0.07, -0.11]);
  add(drawer, turned([[0, 0], [0.035, 0], [0.036, 0.05], [0.014, 0.065], [0.014, 0.08], [0, 0.08]]), cream, [0.2, -0.07, 0.12]);
  drawer.position.set(...DRAWER.at);
  scene.add(drawer);

  // On the bench: a vice, two tins, a jar and a rag. They were put down, not arranged.
  const vice = new Group();
  add(vice, turned([[0, 0], [0.09, 0], [0.085, 0.03], [0.05, 0.05], [0.045, 0.1], [0, 0.1]]), green);
  add(vice, soft(0.13, 0.09, 0.1, 0.018), green, [0.02, 0.13, 0]);
  add(vice, soft(0.055, 0.1, 0.12, 0.014), green, [-0.11, 0.13, 0]);
  add(vice, new CylinderGeometry(0.014, 0.014, 0.22, 16).rotateZ(Math.PI / 2), steel, [-0.13, 0.12, 0]);
  add(vice, new CylinderGeometry(0.007, 0.007, 0.2, 12), steel, [-0.235, 0.1, 0]).rotation.x = 0.35;
  vice.position.set(x - 0.16, BENCH.y, z + 0.84);
  vice.rotation.y = 0.14;
  scene.add(vice);
  const tin = (r: number, h: number) => turned([[0, 0], [r, 0], [r + 0.003, 0.005], [r, 0.01], [r, h - 0.01], [r + 0.003, h - 0.004], [r - 0.004, h], [r - 0.006, h - 0.01], [0, h - 0.01]]);
  add(scene, tin(0.055, 0.15), mustard, [x + 0.17, BENCH.y, z - 0.75]);
  add(scene, tin(0.07, 0.1), cream, [x + 0.12, BENCH.y, z - 0.55]);
  add(scene, tin(0.04, 0.11), tomato, [x + 0.2, BENCH.y, z + 0.12]);
  const rag = add(scene, new SphereGeometry(0.11, 24, 12), matt(0x9a6b5a, 1), [x - 0.12, BENCH.y + 0.005, z + 0.2]);
  rag.scale.set(1, 0.2, 0.7);
  rag.rotation.y = 0.5;

  // The lamp over the bench on its wire.
  const shade = new Group();
  add(shade, turned([[0.17, 0], [0.165, 0.012], [0.06, 0.1], [0.032, 0.13], [0.03, 0.17], [0, 0.175]]), green).castShadow = false;
  (shade.children[0] as Mesh<BufferGeometry, MeshPhysicalMaterial>).material = Object.assign(paint(0x3c6350), { side: 2 });
  add(shade, new SphereGeometry(0.042, 24, 16), lens, [0, 0.045, 0]).castShadow = false;
  add(shade, new CylinderGeometry(0.004, 0.004, 1.3, 8), rubber, [0, 0.82, 0]);
  shade.position.set(...LAMP.at);
  scene.add(shade);

  add(scene, turned([[0, 0], [POST.r + 0.03, 0], [POST.r + 0.03, 0.12], [POST.r, 0.16], [POST.r - 0.006, 1.6], [POST.r, ROOM.height]]), mustard, [POST.at[0], 0, POST.at[1]]);
  const seat = add(scene, turned([[0, 0.03], [0.12, 0.02], [STOOL.r - 0.01, 0], [STOOL.r, 0.02], [STOOL.r - 0.015, 0.045], [0, 0.035]]), wood, [STOOL.at[0], STOOL.y - 0.045, STOOL.at[1]]);
  seat.rotation.y = 1.1;
  for (let i = 0; i < 3; i++) {
    const [cos, sin] = [Math.cos(i * 2.1 + 0.4), Math.sin(i * 2.1 + 0.4)];
    const leg = add(scene, new CylinderGeometry(0.016, 0.021, 0.45, 12), wood, [STOOL.at[0] + cos * 0.13, 0.22, STOOL.at[1] + sin * 0.13]);
    leg.rotation.set(-sin * 0.14, 0, cos * 0.14);
  }
  return { drawer, shade };
}

/** Panels, wheels, glass and the open bonnet. Rough, but with the size and the gaps of a real one. */
function car(): Group {
  const group = new Group();
  const { belly, wing, nose, screen, tail, roof } = CAR;
  const side = CAR.wide / 2;
  const arch = (shape: Shape, z: number) => shape.lineTo(z - 0.37, belly).absarc(z, 0.3, 0.37, Math.PI + 0.135, -0.135, true);

  for (const x of [-1, 1]) {
    const panel = new Shape().moveTo(nose + 0.05, belly + 0.05);
    arch(panel, WHEELS[0][1]);
    panel.lineTo(screen, belly).lineTo(screen, wing).quadraticCurveTo(-1.3, wing + 0.012, nose + 0.12, wing - 0.05)
      .quadraticCurveTo(nose, wing - 0.06, nose + 0.01, wing - 0.2).lineTo(nose + 0.05, belly + 0.05);
    add(group, sideways(panel, 0.12, 0.018), body, [x * (side - 0.06), 0, 0]);
  }
  const lower = new Shape().moveTo(screen + 0.006, belly);
  arch(lower, WHEELS[2][1]);
  lower.lineTo(tail - 0.04, belly + 0.03).quadraticCurveTo(tail, 0.6, tail - 0.03, wing - 0.06).quadraticCurveTo(1.7, wing, 1.35, wing)
    .lineTo(screen + 0.006, wing).lineTo(screen + 0.006, belly);
  add(group, sideways(lower, CAR.wide, 0.025), body);
  const cabin = new Shape().moveTo(screen + 0.12, wing - 0.02).lineTo(-0.2, roof - 0.05).quadraticCurveTo(-0.15, roof, 0, roof)
    .lineTo(0.95, roof - 0.01).quadraticCurveTo(1.08, roof - 0.015, 1.12, roof - 0.06).lineTo(1.42, wing - 0.02).closePath();
  add(group, sideways(cabin, 1.4, 0.05), body);
  const pane = new Shape().moveTo(-0.4, 0.97).lineTo(-0.12, 1.36).lineTo(0.31, 1.37).lineTo(0.31, 0.97).closePath();
  const rear = new Shape().moveTo(0.4, 0.97).lineTo(0.4, 1.37).lineTo(0.9, 1.355).lineTo(1.13, 0.97).closePath();
  for (const shape of [pane, rear]) add(group, sideways(shape, 1.415, 0.01), glass);
  const shield = add(group, soft(1.18, 0.5, 0.02, 0.008), glass, [0, 1.185, -0.418]);
  shield.rotation.x = 0.72;
  for (const x of [-1, 1]) {
    add(group, soft(0.012, 0.035, 0.13, 0.005), steel, [x * (side + 0.012), 0.82, 0.18]);
    add(group, soft(0.014, 0.05, tail + 0.1, 0.006), steel, [x * (side + 0.002), 0.46, 0.0 + tail / 2 - 0.75]).scale.z = 0.62;
    add(group, soft(0.006, 0.6, 0.008, 0.002), rubber, [x * (side + 0.0005), 0.64, 0.36]);
  }

  // The face: a pressed panel with two lamps, a grille and a bumper.
  add(group, soft(CAR.wide - 0.2, 0.34, 0.07, 0.03), body, [0, 0.66, nose + 0.05]);
  add(group, soft(0.78, 0.17, 0.03, 0.02), soot, [0, 0.66, nose + 0.013]);
  for (let i = 0; i < 5; i++) add(group, soft(0.76, 0.009, 0.02, 0.004), steel, [0, 0.6 + i * 0.031, nose + 0.004]);
  for (const x of [-1, 1]) {
    const lamp = add(group, turned([[0, 0.05], [0.05, 0.045], [0.088, 0.02], [0.1, 0.02], [0.105, 0], [0, 0]]).rotateX(-Math.PI / 2), steel, [x * 0.55, 0.66, nose + 0.016]);
    add(lamp, new SphereGeometry(0.086, 28, 14, 0, Math.PI * 2, 0, 1).rotateX(-Math.PI / 2), cream, [0, 0, 0.03]);
  }
  add(group, new TubeGeometry(new QuadraticBezierCurve3(new Vector3(-side + 0.02, 0.4, nose + 0.05), new Vector3(0, 0.36, nose - 0.13), new Vector3(side - 0.02, 0.4, nose + 0.05)), 32, 0.045, 12), steel);

  // The back: lamps, a plate, a window and the other bumper.
  for (const x of [-1, 1]) {
    add(group, soft(0.2, 0.15, 0.04, 0.02), tomato, [x * 0.66, 0.7, tail - 0.012]);
    add(group, soft(0.07, 0.1, 0.045, 0.015), mustard, [x * 0.705, 0.7, tail - 0.007]);
  }
  add(group, soft(0.46, 0.11, 0.02, 0.006), cream, [0.01, 0.6, tail + 0.008]);
  add(group, soft(1.3, 0.008, 0.012, 0.003), rubber, [0, 0.83, tail - 0.021]);
  add(group, turned([[0, 0], [0.022, 0.004], [0.024, 0.02], [0, 0.026]], 20).rotateX(Math.PI / 2), steel, [0, 0.77, tail - 0.012]);
  const back = add(group, soft(1.12, 0.42, 0.02, 0.01), glass, [0, 1.17, 1.292]);
  back.rotation.x = -0.6;
  add(group, new TubeGeometry(new QuadraticBezierCurve3(new Vector3(-side + 0.02, 0.41, tail - 0.04), new Vector3(0, 0.39, tail + 0.12), new Vector3(side - 0.02, 0.41, tail - 0.04)), 32, 0.042, 12), steel);

  // The bay: bulkhead, inner wings, crossmember.
  add(group, soft(1.44, 0.62, 0.03, 0.01), inside, [0, 0.62, screen - 0.02]);
  for (const x of [-1, 1]) add(group, soft(0.03, 0.44, 1.12, 0.012), inside, [x * 0.68, 0.7, -1.33]);
  add(group, soft(1.36, 0.09, 0.09, 0.02), soot, [0, 0.31, -1.8]);

  const lid = new Group();
  add(lid, soft(LID.wide, 0.018, LID.long, 0.008), body, [0, 0.016, -LID.long / 2]);
  for (const x of [-0.6, 0.6]) add(lid, soft(0.09, 0.028, LID.long - 0.06, 0.01), inside, [x, -0.004, -LID.long / 2]);
  for (const z of [0.05, 0.56, 1.08]) add(lid, soft(1.18, 0.026, 0.08, 0.01), inside, [0, -0.004, -z]);
  lid.position.set(0, LID.y, LID.z);
  lid.rotation.x = LID.open;
  group.add(lid);
  const [foot, head] = [new Vector3(...ROD.foot), new Vector3(...ROD.head)];
  add(group, new TubeGeometry(new QuadraticBezierCurve3(foot, foot.clone().lerp(head, 0.5).add(new Vector3(0, 0, -0.012)), head), 12, 0.006, 8), steel);

  for (const [i, [x, z]] of WHEELS.entries()) {
    const wheel = new Group();
    const out = Math.sign(x);
    add(wheel, turned([[0.17, -0.09], [0.27, -0.095], [0.295, -0.075], [0.305, -0.03], [0.305, 0.03], [0.295, 0.075], [0.27, 0.095], [0.17, 0.09], [0.17, -0.09]], 56), rubber);
    add(wheel, turned([[0, -0.075], [0.15, -0.08], [0.18, -0.09], [0.18, 0.09], [0.17, 0.085], [0.13, 0.03], [0, 0.02]], 48), cream);
    add(wheel, turned([[0.152, 0.05], [0.158, 0.075], [0.13, 0.093], [0.06, 0.105], [0.05, 0.118], [0, 0.122]], 48), steel);
    wheel.rotation.set(0, i * 1.7, -out * Math.PI / 2, 'ZYX');
    wheel.position.set(x + out * 0.01, 0.305, z);
    group.add(wheel);
  }
  return group;
}

/** What there is to do. Everything is named, and everything that moves is returned. */
function works(scene: Scene) {
  const engine = new Group();
  add(engine, soft(0.86, 0.34, 0.42, 0.03), iron, [-0.08, 0.48, -1.27]);
  add(engine, soft(0.8, 0.12, 0.36, 0.02), iron, [-0.08, 0.71, -1.27]);
  add(engine, soft(0.76, 0.085, 0.27, 0.035), green, [-0.07, 0.81, -1.3]);
  add(engine, soft(0.82, 0.018, 0.33, 0.008), rubber, [-0.07, 0.775, -1.3]);
  add(engine, turned([[0, 0], [0.036, 0], [0.036, 0.03], [0.028, 0.036], [0, 0.036]]), rubber, [0.2, 0.85, -1.22]);
  add(engine, soft(0.6, 0.13, 0.3, 0.05), iron, [-0.05, 0.265, -1.28]);
  for (let i = 0; i < 4; i++) {
    const x = -0.33 + i * 0.17;
    add(engine, new TubeGeometry(new QuadraticBezierCurve3(new Vector3(x, 0.71, -1.07), new Vector3(x + 0.01, 0.69, -0.92), new Vector3(x + 0.03, 0.5, -0.95)), 16, 0.026, 12), soot);
  }
  add(engine, new TubeGeometry(new QuadraticBezierCurve3(new Vector3(-0.42, 0.72, -1.4), new Vector3(-0.62, 0.86, -1.62), new Vector3(-0.38, 0.7, -1.82)), 24, 0.027, 14), rubber);
  add(engine, soft(0.9, 0.36, 0.05, 0.015), soot, [0, 0.64, -1.86]);
  add(engine, soft(0.94, 0.05, 0.07, 0.018), brass, [0, 0.83, -1.86]);
  add(engine, soft(0.2, 0.17, 0.26, 0.02), rubber, [0.52, 0.6, -1.02]);
  for (const x of [0.46, 0.58]) add(engine, turned([[0, 0], [0.014, 0], [0.012, 0.022], [0, 0.022]], 16), steel, [x, 0.685, -1.06]);
  scene.add(engine);

  const hex = new CylinderGeometry(0.021, 0.021, 0.019, 6);
  const washer = turned([[0, 0], [0.027, 0], [0.027, 0.004], [0, 0.004]], 24);
  const bolts = BOLTS.map(([x, y, z], i) => {
    add(scene, washer, steel, [x, y - 0.017, z]);
    const bolt = new Group();
    add(bolt, hex, i === 4 ? brass : steel);
    add(bolt, new CylinderGeometry(0.009, 0.009, 0.05, 12), steel, [0, -0.03, 0]);
    bolt.position.set(x, y, z);
    scene.add(bolt);
    return bolt;
  });

  // The wheel to turn, on a stub that leans back a little.
  const crank = new Group();
  const wheel = new Group();
  add(wheel, new TorusGeometry(CRANK.r, 0.013, 12, 56), brass);
  add(wheel, turned([[0, 0.02], [0.018, 0.018], [0.024, 0.008], [0.024, -0.02], [0, -0.02]], 24).rotateX(Math.PI / 2), brass);
  for (let i = 0; i < 3; i++) {
    const spoke = add(wheel, new CylinderGeometry(0.008, 0.01, CRANK.r - 0.02, 10), brass);
    spoke.position.set(Math.cos(i * 2.094 + 0.5) * CRANK.r * 0.54, Math.sin(i * 2.094 + 0.5) * CRANK.r * 0.54, 0);
    spoke.rotation.z = i * 2.094 + 0.5 - Math.PI / 2;
  }
  add(wheel, new TorusGeometry(CRANK.r, 0.0142, 12, 12, 0.32), tomato).rotation.z = 0.34;
  add(crank, new CylinderGeometry(0.014, 0.014, 0.16, 16).rotateX(Math.PI / 2), steel, [0, 0, -0.08]);
  crank.add(wheel);
  crank.position.set(...CRANK.at);
  crank.lookAt(new Vector3(...CRANK.at).add(new Vector3(...CRANK.axis)));
  scene.add(crank);

  const stick = new Group();
  add(stick, new TorusGeometry(0.02, 0.0055, 10, 28), tomato, [0, 0.022, 0]);
  add(stick, new CylinderGeometry(0.003, 0.003, STICK.long, 8), steel, [0, -STICK.long / 2, 0]);
  add(stick, soft(0.016, 0.012, 0.016, 0.004), tomato);
  const along = new Vector3(...STICK.axis).normalize();
  stick.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), along);
  stick.position.set(...STICK.at);
  scene.add(stick);
  const sleeve = add(scene, new CylinderGeometry(0.0085, 0.0085, STICK.long, 14), iron);
  sleeve.quaternion.copy(stick.quaternion);
  sleeve.position.set(...STICK.at).addScaledVector(along, -STICK.long / 2 - 0.008);

  const box = add(scene, soft(0.12, 0.07, 0.13, 0.014), cream, [BUTTON.at[0], BUTTON.at[1] - 0.045, BUTTON.at[2]]);
  add(box, turned([[0, 0], [0.04, 0], [0.041, 0.006], [0.036, 0.011], [0.032, 0.011], [0.031, 0], [0, 0]]), steel, [0, 0.035, 0]);
  add(box, soft(0.05, 0.03, 0.1, 0.01), inside, [0.075, -0.02, 0]);
  const button = add(scene, turned([[0, -0.03], [BUTTON.r - 0.002, -0.03], [BUTTON.r - 0.001, 0.008], [BUTTON.r - 0.008, 0.014], [0, 0.017]]), tomato, BUTTON.at);

  // Dirt on the hub cap: a picture that gets holes where it's rubbed.
  const dirt = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const grime = dirt.getContext('2d')!;
  const dirtMap = new CanvasTexture(dirt);
  dirtMap.colorSpace = SRGBColorSpace;
  const layer = add(scene, new CircleGeometry(HUB.r, 48).rotateY(Math.PI / 2),
    new MeshStandardMaterial({ map: dirtMap, transparent: true, roughness: 1, depthWrite: false }), HUB.at);
  layer.castShadow = false;
  layer.renderOrder = 1;

  const pipe = new Group();
  add(pipe, new CylinderGeometry(PIPE.r, PIPE.r, 0.66, 28).rotateZ(Math.PI / 2), soot);
  for (const x of [-0.33, 0.33]) add(pipe, new CylinderGeometry(PIPE.r + 0.011, PIPE.r + 0.011, 0.03, 28).rotateZ(Math.PI / 2), iron, [x, 0, 0]);
  for (const x of [-0.35, 0.35]) add(pipe, new TubeGeometry(new QuadraticBezierCurve3(new Vector3(x * 0.95, 0, 0), new Vector3(x * 1.3, 0, 0), new Vector3(x * 1.35, 0.1, x < 0 ? -0.12 : 0.22)), 16, PIPE.r, 20), soot);
  add(pipe, new SphereGeometry(0.014, 16, 10), rubber, [0.004, -0.024, 0.02]).scale.z = 0.7;
  pipe.position.set(...PIPE.at);
  scene.add(pipe);
  const tape = Array.from({ length: 14 }, (_, i) => {
    const ring = add(pipe, new CylinderGeometry(PIPE.r + 0.004 + (i % 2) * 0.0012, PIPE.r + 0.004 + ((i + 1) % 2) * 0.0012, 0.03, 32, 1, true).rotateZ(Math.PI / 2), steel, [-0.09 + i * 0.0135, 0, 0]);
    ring.rotation.z = 0.07;
    ring.visible = false;
    return ring;
  });

  const underlay = add(scene, soft(1.24, 0.03, 2.62, 0.012), soot, [0, CAR.belly - 0.004, 0.63]);
  underlay.castShadow = false;
  return { bolts, wheel, stick, along, button, grime, dirtMap, tape };
}

// ---- Page --------------------------------------------------------------------------------------

/** What has been done to the things. */
const things = {
  bolts: [false, false, false, false, false, false],
  wheel: 0, // Radians.
  stick: 0, // Metres.
  drawer: 0,
  lamp: false,
  pressed: 0, // How often the button was held to the end.
  clean: 0, // Share of the hub cap.
  tape: 0, // Rounds.
};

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
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  room(scene);
  const { drawer, shade } = furniture(scene);
  const vehicle = car();
  scene.add(vehicle);
  const parts = works(vehicle as unknown as Scene);

  const sun = new DirectionalLight(0xffe3b8, 2.6);
  sun.position.set(-3.6, 5.2, -4.4);
  sun.target.position.set(0.2, 0, -0.2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 14 });
  const lampLight = new PointLight(0xffc27a, 0, 5, 1.6);
  lampLight.position.set(LAMP.at[0], LAMP.at[1] - 0.05, LAMP.at[2]);
  const pitLight = new PointLight(0xffd9a0, 1.5, 4, 1.4);
  pitLight.position.set(0.3, -0.75, -0.2);
  scene.add(sun, sun.target, new HemisphereLight(0xc8dde2, 0x6a5a48, 1.05), lampLight, pitLight);

  // ---- The player
  const camera = new PerspectiveCamera(50, 1, 0.04, 30);
  const input = new Input({ canvas, window, document }, new Bindings());
  const given = Object.fromEntries([...query].map(([name, value]) => [name, value === 'true' ? true : value === 'false' ? false : Number(value)]));
  const settings = readSettings(given);
  const caster = new Raycaster();
  caster.far = 3.2;
  const player = new Player({
    input, settings, camera, world: MOVE_WORLD,
    aim: (ray) => {
      caster.ray.copy(ray);
      const [first] = caster.intersectObjects(scene.children, true);
      if (first === undefined) return null;
      let on: Object3D | null = first.object;
      while (on !== null && on !== vehicle) on = on.parent;
      return { point: first.point, lean: on !== null };
    },
  });
  const { rig, pointer, gestures } = player;

  // ---- What the gestures do
  const done: Partial<Record<GestureKind | 'cancel', number>> = {};
  let now: Record<string, unknown> | null = null;
  const at = (point: Point) => new Vector3(...point);
  const near = (ray: Ray, point: Point, by: number) => ray.distanceToPoint(at(point)) < by;
  const docked = (id: string) => rig.dock?.id === id;
  const finish = (kind: GestureKind) => {
    done[kind] = (done[kind] ?? 0) + 1;
  };
  const cancelled = () => {
    done.cancel = (done.cancel ?? 0) + 1;
    now = null;
  };

  const under = (ray: Ray): number | null => {
    const found = BOLTS.findIndex((bolt) => near(ray, bolt, 0.03));
    return found < 0 ? null : found;
  };
  gestures.on<'sweep', number>('sweep', {
    grab: ({ ray }) => (docked('bay_front') && BOLTS.some((bolt) => near(ray, bolt, 0.05)) ? { pick: under } : null),
    move: ({ over, entered, speed }) => {
      for (const i of entered) things.bolts[i] = !things.bolts[i];
      now = { sweep: over.length, speed: Math.round(speed) };
    },
    end: () => finish('sweep'),
    cancel: cancelled,
  });

  let wheelFrom = 0;
  gestures.on('turn', {
    grab: ({ ray }) => (docked('bay_front') && near(ray, CRANK.at, CRANK.r + 0.035) ? { centre: at(CRANK.at), axis: at(CRANK.axis) } : null),
    begin: () => wheelFrom = things.wheel,
    move: ({ angle, rate, radius }) => {
      things.wheel = wheelFrom + angle;
      now = { turn: `${((angle * 180) / Math.PI).toFixed(0)}°`, rate: rate.toFixed(1), radius: radius.toFixed(3) };
    },
    end: () => finish('turn'),
    cancel: cancelled,
  });

  let stickFrom = 0;
  let stickHeld = false;
  const tip = () => at(STICK.at).addScaledVector(parts.along, things.stick);
  gestures.on('pull', {
    grab: ({ ray }) => (docked('bay_right') && ray.distanceToPoint(tip()) < 0.045 ? { at: tip(), axis: parts.along } : null),
    begin: () => [stickFrom, stickHeld] = [things.stick, true],
    move: ({ along, distance, speed }) => {
      things.stick = Math.min(STICK.long - 0.02, Math.max(0, stickFrom + along));
      now = { pull: `${(along * 100).toFixed(1)} cm`, distance: Math.round(distance), speed: Math.round(speed) };
    },
    end: () => {
      stickHeld = false;
      finish('pull');
    },
    cancel: () => {
      stickHeld = false;
      cancelled();
    },
  });

  const push = new Spring(0, 0.12);
  let pushing = 0;
  const onButton = ({ ray }: { ray: Ray }) => docked('bay_right') && near(ray, BUTTON.at, BUTTON.r + 0.008);
  gestures.on('click', {
    grab: (press) => (onButton(press) ? {} : null),
    end: () => {
      things.lamp = !things.lamp;
      push.velocity = -0.9;
      now = { click: 'button' };
      finish('click');
    },
  });
  gestures.on('hold', {
    grab: (press) => (onButton(press) ? { seconds: 0.7 } : null),
    move: ({ progress }) => {
      pushing = progress;
      now = { hold: `${Math.round(progress * 100)} %` };
    },
    end: () => {
      pushing = 0;
      things.pressed++;
      finish('hold');
    },
    cancel: () => {
      pushing = 0;
      cancelled();
    },
  });

  const rubbed = new Set<number>();
  const cells: number[] = [];
  for (let i = 0; i < 400; i++) if (Math.hypot((i % 20) - 9.5, Math.floor(i / 20) - 9.5) < 9.6) cells.push(i);
  {
    const g = parts.grime;
    g.save();
    g.beginPath();
    g.arc(128, 128, 126, 0, Math.PI * 2);
    g.clip();
    let seed = 3;
    mottle(g, () => (seed = (seed * 16807) % 2147483647) / 2147483647, 256, '#4a3a2aee', [['#2a2018a0', 40, 34], ['#7b6240a0', 40, 26], ['#1d1b1a80', 120, 6]]);
    g.restore();
  }
  gestures.on('rub', {
    grab: ({ ray }) => (docked('wheel_right') && near(ray, HUB.at, HUB.r + 0.02) ? { radius: 24 } : null),
    move: ({ path, strokes, area }) => {
      const g = parts.grime;
      g.globalCompositeOperation = 'destination-out';
      for (const { ray } of path) {
        // Onto the flat picture: seen from outside, +z is to the left.
        const far = (HUB.at[0] - ray.origin.x) / ray.direction.x;
        const u = 0.5 - (ray.origin.z + ray.direction.z * far - HUB.at[2]) / HUB.r / 2;
        const v = 0.5 - (ray.origin.y + ray.direction.y * far - HUB.at[1]) / HUB.r / 2;
        const wipe = g.createRadialGradient(u * 256, v * 256, 6, u * 256, v * 256, 34);
        wipe.addColorStop(0, '#000000a0');
        wipe.addColorStop(1, '#00000000');
        g.fillStyle = wipe;
        g.fillRect(u * 256 - 34, v * 256 - 34, 68, 68);
        for (const cell of cells) if (Math.hypot(((cell % 20) + 0.5) / 20 - u, (Math.floor(cell / 20) + 0.5) / 20 - v) < 0.1) rubbed.add(cell);
      }
      g.globalCompositeOperation = 'source-over';
      if (path.length > 1) parts.dirtMap.needsUpdate = true;
      things.clean = rubbed.size / cells.length;
      now = { rub: strokes, area: Math.round(area), clean: `${Math.round(things.clean * 100)} %` };
    },
    end: () => finish('rub'),
    cancel: cancelled,
  });

  let tapeFrom = 0;
  gestures.on('wrap', {
    grab: ({ ray }) => (docked('pit_front') && near(ray, PIPE.at, 0.2) ? {} : null),
    begin: () => tapeFrom = things.tape,
    move: ({ rounds, rate, radius }) => {
      things.tape = Math.min(parts.tape.length, tapeFrom + Math.abs(rounds));
      now = { wrap: rounds.toFixed(2), rate: rate.toFixed(1), radius: Math.round(radius) };
    },
    end: () => finish('wrap'),
    cancel: cancelled,
  });

  // The same gestures work while walking, when the thing is close enough.
  let drawerFrom = 0;
  const knob = (): Point => [DRAWER.at[0] - 0.04 - things.drawer, DRAWER.at[1], DRAWER.at[2]];
  const inReach = (point: Point) => at(point).distanceTo(rig.eye) < 1.9;
  gestures.on('pull', {
    grab: ({ ray, mode }) => (mode === 'look' && inReach(knob()) && near(ray, knob(), 0.06) ? { at: at(knob()), axis: new Vector3(-1, 0, 0) } : null),
    begin: () => drawerFrom = things.drawer,
    move: ({ along }) => {
      things.drawer = Math.min(DRAWER.long, Math.max(0, drawerFrom + along));
      now = { pull: `${(along * 100).toFixed(1)} cm` };
    },
    end: () => finish('pull'),
    cancel: cancelled,
  });
  gestures.on('click', {
    grab: ({ ray, mode }) => (mode === 'look' && inReach(LAMP.at) && near(ray, LAMP.at, 0.15) ? {} : null),
    end: () => {
      things.lamp = !things.lamp;
      finish('click');
    },
  });

  // ---- Picture
  let free: string | FreeCam | null = null;
  const marks = cameraMarks(camera, CAMERAS);
  const fit = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  };
  window.addEventListener('resize', fit);
  fit();

  const element = <T extends Element>(id: string) => document.querySelector<T>(`#${id}`)!;
  const [cursor, side, readout] = [element<SVGElement>('cursor'), element<SVGElement>('side'), element<HTMLPreElement>('readout')];
  readout.hidden = !testing;

  const lifted = things.bolts.map(() => new Spring(0, 0.35));
  const stickBack = new Spring(0, 0.3);
  loop.on('input', (dt) => player.frame(dt));
  loop.on('sim', (dt) => {
    // Not far enough out, the stick slides back into its sleeve.
    if (stickHeld || things.stick > 0.2) stickBack.set(things.stick);
    else things.stick = Math.max(0, stickBack.step(dt, 0));
    lifted.forEach((spring, i) => spring.step(dt, things.bolts[i] ? 1 : 0));
    push.step(dt, pushing > 0 ? -0.016 - pushing * 0.006 : 0);
  });
  loop.on('view', () => {
    parts.bolts.forEach((bolt, i) => {
      const { value } = lifted[i]!;
      bolt.position.y = BOLTS[i]![1] + value * 0.034;
      bolt.rotation.y = i * 0.7 + value * 9;
    });
    parts.wheel.rotation.z = things.wheel;
    parts.stick.position.copy(tip());
    parts.button.position.y = BUTTON.at[1] + Math.max(-0.022, push.value);
    parts.tape.forEach((ring, i) => {
      ring.visible = things.tape > i;
      ring.scale.x = Math.min(1, Math.max(0.05, things.tape - i));
    });
    drawer.position.x = DRAWER.at[0] - things.drawer;
    lens.emissiveIntensity = things.lamp ? 3 : 0;
    lampLight.intensity = things.lamp ? 3.2 : 0;
    shade.rotation.z = 0.02;
    if (free !== null) {
      camera.aspect = rig.aspect;
      marks(free);
    }

    const { x, y } = pointer.at;
    cursor.style.transform = `translate(${x}px, ${y}px)`;
    cursor.style.display = free === null ? '' : 'none';
    cursor.style.opacity = pointer.mode === 'look' && pointer.locked && !gestures.busy ? '0.45' : '1';
    const { side: to, amount } = player.push;
    side.style.opacity = String(amount);
    const edge = to < 0 ? 0 : pointer.size.x;
    const bow = 10 + amount * 22;
    side.firstElementChild!.setAttribute('d', `M${edge - to * 4} ${y - 70}Q${edge - to * bow} ${y} ${edge - to * 4} ${y + 70}`);

    if (gestures.active === null && now !== null && !gestures.busy) now = null;
    if (testing) readout.textContent = describe();
  });
  loop.on('render', () => renderer.render(scene, camera));

  const describe = () => {
    const { x, z } = rig.walker.body;
    const place = rig.dock === null ? 'walking' : `at ${rig.dock.id}`;
    const way = rig.way === null ? '' : `, ${Math.round(rig.way * 100)} % of the way`;
    const counts = Object.entries(done).map(([kind, count]) => `${kind} ${count}`).join('  ') || '-';
    const report = now === null ? '-' : Object.entries(now).map(([name, value]) => `${name} ${value}`).join('  ');
    return [
      `${place}${way}   x ${x.toFixed(2)}  z ${z.toFixed(2)}  floor ${rig.walker.feet.toFixed(2)}`,
      `pointer ${pointer.mode}, lock ${input.lock.state}`,
      `now   ${report}`,
      `done  ${counts}`,
    ].join('\n');
  };

  const named: Record<string, () => Vector3> = {
    button: () => at(BUTTON.at), wheel: () => at(CRANK.at), stick: () => tip().addScaledVector(parts.along, 0.022), hub: () => at(HUB.at),
    pipe: () => at(PIPE.at), drawer: () => at(knob()), lamp: () => at(LAMP.at),
    ...Object.fromEntries(BOLTS.map((bolt, i) => [`bolt${i}`, () => at(bolt)])),
    ...Object.fromEntries(MOVE_WORLD.docks.map(({ id, to }) => [`dock:${id}`, () => at(to)])),
  };
  provide({
    state: () => ({
      ...structuredClone(things), done: { ...done }, now: now && { ...now },
      dock: rig.dock?.id ?? null, way: rig.way, mode: pointer.mode, lock: input.lock.state, gesture: gestures.active,
      feet: rig.walker.feet, at: [rig.walker.body.x, rig.walker.body.z], eye: rig.eye.toArray(), yaw: rig.yaw, pitch: rig.pitch, fov: rig.fov,
      pointer: pointer.at.toArray(), clear: rig.space.clearance(rig.eye), walking: input.held('walk.forward'),
    }),
    look: counters(renderer, loop),
    send: (command) => {
      const { stand } = command as { stand?: { x: number; z: number; yaw: number; pitch: number } };
      if (stand === undefined) throw new Error('This room only knows the command { stand: { x, z, yaw, pitch } }');
      rig.walker.put(stand.x, stand.z);
      Object.assign(rig.look, { yaw: stand.yaw, pitch: stand.pitch });
      return [];
    },
    cam: (where) => {
      free = where;
      marks(where);
    },
    text: describe,
    hit: forScripts(input, pointer, (name) => {
      const point = named[name]?.();
      return point === undefined ? null : onScreen(point, camera, canvas);
    }),
  });
  loop.start();
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('move.html has no canvas with the id "view"');
boot(canvas, new URLSearchParams(location.search));
