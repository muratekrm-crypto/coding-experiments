import {
  ACESFilmicToneMapping, BufferGeometry, Color, DirectionalLight, ExtrudeGeometry, Group,
  HemisphereLight, LatheGeometry, Mesh, MeshStandardMaterial, Path, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, PointLight, Scene, Shape, Vector2, WebGLRenderer,
} from 'three';
import { Loop } from './app/loop.ts';
import { installTestApi, provide } from './test/api.ts';
import { counters } from './test/three.ts';

const TEETH = 18;
const ROOT_RADIUS = 0.86;
const TIP_RADIUS = 1.04;
const BACKGROUND = 0x14110f;

// From the outside in, because that decides which side of the surface faces out.
const HUB = [[0.33, 0.08], [0.31, 0.15], [0.295, 0.165], [0.215, 0.165], [0.2, 0.15], [0.2, 0.08]] as const;
const SHAFT = [[0.132, -0.6], [0.132, 0.2], [0.115, 0.22], [0.04, 0.22], [0, 0.2]] as const;

/** A timing gear: teeth with sloping flanks, five lightening holes and a bore with a keyway. */
function gearGeometry(): BufferGeometry {
  const shape = new Shape();
  const pitch = (Math.PI * 2) / TEETH;
  // One tooth as [share of the pitch, radius].
  const profile = [[0, ROOT_RADIUS], [0.24, ROOT_RADIUS], [0.4, TIP_RADIUS], [0.62, TIP_RADIUS], [0.78, ROOT_RADIUS]] as const;
  const outline: Vector2[] = [];
  for (let tooth = 0; tooth < TEETH; tooth++) {
    for (const [share, radius] of profile) {
      const angle = (tooth + share) * pitch;
      outline.push(new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius));
    }
  }
  shape.setFromPoints(outline);

  for (let hole = 0; hole < 5; hole++) {
    const angle = ((hole + 0.5) / 5) * Math.PI * 2;
    shape.holes.push(new Path().absarc(Math.cos(angle) * 0.54, Math.sin(angle) * 0.54, 0.145, 0, Math.PI * 2, true));
  }
  const bore = new Path();
  bore.absarc(0, 0, 0.14, Math.PI / 2 - 0.3, Math.PI / 2 + 0.3, true);
  bore.lineTo(-0.0414, 0.185);
  bore.lineTo(0.0414, 0.185);
  bore.closePath();
  shape.holes.push(bore);

  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.16, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.018, bevelSegments: 3, curveSegments: 40,
  });
  return geometry.translate(0, 0, -0.08);
}

/** A round part on the axis of the gear, from points of [radius, distance from the middle]. */
function turned(section: readonly (readonly [number, number])[]): BufferGeometry {
  return new LatheGeometry(section.map(([r, y]) => new Vector2(r, y)), 64).rotateX(Math.PI / 2);
}

function build(): { scene: Scene; gear: Group } {
  const scene = new Scene();
  scene.background = new Color(BACKGROUND);

  const brass = new MeshStandardMaterial({ color: 0xc08a3e, metalness: 0.35, roughness: 0.42 });
  const steel = new MeshStandardMaterial({ color: 0x5c6266, metalness: 0.4, roughness: 0.35 });
  const gear = new Group();
  gear.add(new Mesh(gearGeometry(), brass), new Mesh(turned(HUB), brass), new Mesh(turned(SHAFT), steel));
  gear.traverse((part) => {
    part.castShadow = true;
    part.receiveShadow = true;
  });

  const wall = new Mesh(new PlaneGeometry(30, 20), new MeshStandardMaterial({ color: 0x2f4a55, roughness: 0.95 }));
  wall.position.z = -0.55;
  wall.receiveShadow = true;

  const sun = new DirectionalLight(0xffe2b8, 3.4);
  sun.position.set(-2.6, 3.2, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 10 });
  const bounce = new PointLight(0xe0663a, 5);
  bounce.position.set(2.2, -1.8, 1.4);

  scene.add(gear, wall, sun, bounce, new HemisphereLight(0x9fc0d6, 0x4a382c, 1.7));
  return { scene, gear };
}

function boot(canvas: HTMLCanvasElement): void {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const { scene, gear } = build();
  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(1.1, 0.5, 4.8);
  camera.lookAt(0, 0, 0);

  const fit = () => {
    const { innerWidth: width, innerHeight: height } = window;
    // Above 2 the picture gets slower but not visibly sharper.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', fit);
  fit();

  const loop = new Loop('real');
  installTestApi(loop);
  provide({ look: counters(renderer, loop) });
  loop.on('view', (_dt, time) => {
    gear.rotation.z = -time * 0.35;
  });
  loop.on('render', () => renderer.render(scene, camera));
  loop.start();
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas === null) throw new Error('index.html has no canvas with the id "view"');
boot(canvas);
