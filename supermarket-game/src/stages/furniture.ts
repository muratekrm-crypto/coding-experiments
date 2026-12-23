/**
 * The renderer for review: `?stage=furniture`. Keys: 1 three hundred solids with moving parts, 2 packages with labels on a
 * shelf, 3 every material, 4 the shop, 5 every way to draw a thing, 6 everybody from the pack of people, 7 every clip;
 * L the next look; arrows change the hour. The mouse turns, the wheel comes closer. `&show=labels` begins with that part.
 * Scripts: `await __sc.furniture.show('crowd')`, `await __sc.furniture.show('people', { x: 4, z: -2, heading: 0 })`.
 */
import type { Ctx, Stage } from '../app';
import { HOUR } from '../shared/calendar';
import { looks } from '../render/look/list';
import { loadPack } from '../render/pack';
import { createCrowd } from '../render/review/crowd';
import type { Exhibit } from '../render/review/exhibit';
import { createLabelled } from '../render/review/labelled';
import { lines } from '../render/review/lines';
import { showClips, showPeople, type Spot } from '../render/review/people';
import { createSwatches } from '../render/review/swatches';
import { createVariants } from '../render/review/variants';
import type { SolidsMeta } from '../render/solids/shapes';
import { picture, view } from '../render/view';

const VIEWS = ['crowd', 'labels', 'materials', 'shop', 'variants', 'people', 'clips'] as const;
type View = (typeof VIEWS)[number];

declare module '../test/api' {
  interface TestApi {
    /** Shows one part of the review page, people also elsewhere than on the pavement. */
    furniture: { show(what: View, spot?: Spot): Promise<void> };
  }
}

let shown: Exhibit | null = null;
let time = 0;
/** What the mouse has done to the camera: turned to the side and up, and share of the distance. */
const turned = { side: 0, up: 0, near: 1 };
let names: HTMLElement;

const makers: Record<View, (ctx: Ctx, spot?: Spot) => Exhibit | Promise<Exhibit>> = {
  crowd: ({ view: { solids, feet } }) => createCrowd(solids, feet),
  labels: (ctx) => createLabelled(ctx.view),
  materials: ({ view: { materials, world, casters } }) => createSwatches(materials, world, casters),
  variants: (ctx) => createVariants(ctx.view),
  people: (ctx, spot) => showPeople(ctx.view, spot),
  clips: (ctx) => showClips(ctx.view),
  shop: () => ({ camera: { pos: [6.5, 1.62, -0.6], look: [2.5, 1.2, -5.5] }, dispose() {} }),
};

async function show(ctx: Ctx, what: View, spot?: Spot): Promise<void> {
  shown?.dispose();
  shown = null;
  const next = await makers[what](ctx, spot);
  shown = next;
  time = 0;
  Object.assign(turned, { side: 0, up: 0, near: 1 });
  const style = 'position:absolute;font:calc(100vw / 128)/1 sans-serif;color:#25211D;white-space:nowrap';
  names.replaceChildren(...(next.names ?? []).map(({ text }) => Object.assign(document.createElement('span'), { textContent: text, style })));
  ctx.view.touch();
  place(ctx, next);
}

/** The camera of the exhibit, turned around what it looks at. */
function place(ctx: Ctx, { camera }: Exhibit): void {
  const { pos, look, fov } = camera;
  const [x, y, z] = [pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]];
  const far = Math.hypot(x, y, z) * turned.near;
  const side = Math.atan2(x, z) + turned.side;
  const up = Math.min(1.5, Math.max(-0.2, Math.asin(y / Math.hypot(x, y, z)) + turned.up));
  const flat = Math.cos(up) * far;
  ctx.view.camera.tripod = { pos: [look[0] + Math.sin(side) * flat, look[1] + Math.sin(up) * far, look[2] + Math.cos(side) * flat], look, fov };
}

/** Names hang where their things are in the picture. */
function hang({ view: { eye } }: Ctx, { names: texts = [] }: Exhibit): void {
  texts.forEach(({ at }, i) => {
    const point = eye.position.clone().set(...at).project(eye);
    const span = names.children[i] as HTMLElement | undefined;
    if (span) Object.assign(span.style, { left: `${50 + point.x * 50}%`, top: `${50 - point.y * 50}%`, display: point.z < 1 ? '' : 'none' });
  });
}

function listen(ctx: Ctx): void {
  addEventListener('keydown', ({ key }) => {
    const what = VIEWS[Number(key) - 1];
    const hours = { ArrowRight: 0.5, ArrowLeft: -0.5 }[key];
    if (what) void show(ctx, what);
    if (hours) ctx.do({ type: 'clock.set', time: ctx.sim.state.clock.time + hours * HOUR });
    if (key.toLowerCase() === 'l') ctx.view.useLook((looks[(looks.indexOf(ctx.view.look) + 1) % looks.length] ?? lines).id);
  });
  addEventListener('pointermove', ({ buttons, movementX, movementY }) => {
    if (buttons === 0) return;
    turned.side -= movementX * 0.005;
    turned.up += movementY * 0.005;
    if (shown) place(ctx, shown);
  });
  addEventListener('wheel', ({ deltaY }) => {
    turned.near = Math.min(3, Math.max(0.15, turned.near * Math.exp(deltaY * 0.001)));
    if (shown) place(ctx, shown);
  }, { passive: true });
}

// Before anything starts, so that ?look=review_lines finds it.
looks.push(lines);

export const stage: Stage = {
  preset: 'slice',
  modules: [
    view,
    {
      id: 'furniture_stage',
      async init(ctx) {
        names = Object.assign(document.createElement('div'), { style: 'position:absolute;inset:0;pointer-events:none;overflow:hidden' });
        ctx.root.append(names);
        // Cartons are solids too; in the game they come with the goods.
        ctx.view.solids.shapes.add(await loadPack<SolidsMeta>('packs/goods.wasm'));
        if (ctx.test) ctx.test.furniture = { show: (what, spot) => show(ctx, what, spot) };
        listen(ctx);
        const wanted = new URLSearchParams(location.search).get('show');
        await show(ctx, VIEWS.find((what) => what === wanted) ?? 'crowd');
      },
      frame(ctx, dt) {
        if (!shown) return;
        time += dt;
        shown.frame?.(time);
        hang(ctx, shown);
      },
    },
    picture,
  ],
};
