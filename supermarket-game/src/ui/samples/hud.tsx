/** What lies over the shop, at noon and at night: HUD, prompt, a remark, numbers through the glasses. */
import { render } from 'preact';
import { Paper } from '../paper/paper';
import type { Ui } from '../ui';
import type { Pin } from '../world/pins';
import { paintShop, project } from './photograph';

let canvas: HTMLCanvasElement | null = null;
let pins: Pin[] = [];

function pin(ui: Ui, words: preact.ComponentChildren, at: [x: number, y: number, z: number]): void {
  const element = document.createElement('div');
  render(words, element);
  pins.push(ui.pins.add(element, { x: at[0], y: at[1], z: at[2] }, { sizeAt: 3, inside: 12 }));
}

export function hideHud({ hud, pins: layer, pointer, prompt }: Ui): void {
  canvas?.remove();
  canvas = null;
  for (const { remove } of pins) remove();
  pins = [];
  layer.project = null;
  hud.money.value = hud.note.value = hud.carried.value = null;
  pointer.aim('none');
  prompt(null);
}

export function showHud(ui: Ui, root: HTMLElement, night: boolean): void {
  const { hud, pointer } = ui;
  canvas = document.createElement('canvas');
  canvas.className = 'photograph';
  root.prepend(canvas);
  const [width, height] = [root.clientWidth, root.clientHeight];
  paintShop(canvas, width, height, night);

  ui.pins.project = (point, out) => project(point, out, width, height);
  pointer.aim('locked');
  hud.money.value = 12_860;
  hud.note.value = night ? { by: 'dot', text: 'Tea low, biscuits next to it. Watch.' } : { by: 'goal', text: 'Put twelve tins where they are seen', done: 7, of: 12 };
  hud.carried.value = { name: 'Garden Peas', detail: '7 of 12', icon: 'carton' };
  if (night) ui.prompt({ title: 'Milk', detail: '4 of 18', offers: [{ key: 'MouseLeft', verb: 'Put in', unless: 'Peas do not belong in the fridge' }, { key: 'KeyQ', verb: 'Put the carton down' }] });
  else ui.prompt({ title: 'Garden Peas', detail: '18 of 40 · ƒ0.80', offers: [{ key: 'MouseLeft', verb: 'Pour', hold: true }, { key: 'KeyR', verb: 'Change the price' }] });
  ui.held(night ? 0 : 0.6);

  pin(ui, <Paper shape="slip" class="remark">Is there any more jam?</Paper>, [-0.55, 1.95, 2.6]);
  pin(ui, <Paper shape="tag" stock="lamp" class="seen-number"><span class="t-title t-price">19</span> looks</Paper>, [1, 1.72, 3]);
}
