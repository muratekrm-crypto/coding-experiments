import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, WebGLRenderer } from 'three';

declare const VERSION: string; // written in by tools/build.mjs

const errors: string[] = [];
window.addEventListener('error', (e) => errors.push(String(e.error?.stack ?? e.message)));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason?.stack ?? e.reason)));
for (const level of ['error', 'warn'] as const) {
  const print = console[level].bind(console);
  console[level] = (...args: unknown[]) => {
    errors.push(args.map(String).join(' '));
    print(...args);
  };
}
Object.assign(window, { game: { version: VERSION, errors: () => [...errors] } });

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setClearColor('#F3EAD3');
const scene = new Scene();
const camera = new OrthographicCamera(-1, 1, 1, -1, -1, 1);
scene.add(new Mesh(penStroke(), new MeshBasicMaterial({ color: '#2B2622', side: DoubleSide })));

/** One stroke that swells and thins like a nib does, 1 unit long (half the window), centred. */
function penStroke(steps = 96): BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = 0.05 * Math.sin(t * Math.PI * 2);
    const half = 0.007 * Math.sin(t * Math.PI) * (1 - 0.6 * Math.cos(t * Math.PI * 2));
    at.push(t - 0.5, y - half, 0, t - 0.5, y + half, 0);
    if (i > 0) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
}

function resize(): void {
  const { innerWidth: w, innerHeight: h } = window;
  if (!w || !h) return; // a hidden frame has no size yet; resize fires when it gets one
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.top = h / w;
  camera.bottom = -h / w;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();
