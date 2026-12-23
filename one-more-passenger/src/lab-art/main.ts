import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { INK, mix, PAPER, rgb, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { peopleAtlas } from '../render/people.ts';
import type { Page } from './pages.ts';
import { pages } from './pages.ts';

// Contact sheets for T04. `?view=` one of the names in pages.ts, or `atlas`.
async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: PAPER });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) {
    document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  }
  const q = new URLSearchParams(location.search);
  const view = q.get('view') ?? 'key';
  let page: Page | null = null;
  if (view === 'atlas') atlasSheet(app.scene);
  else {
    const make = pages[view];
    if (!make) throw new Error(`No page '${view}'. There are: atlas, ${Object.keys(pages).join(', ')}`);
    page = make(app, q);
  }
  app.clock.onFrame((dt) => page?.update(dt));
  hook.register('lab', () => ({ view, ...(page?.state?.() ?? {}) }));
  hook.action('set', (name: string, value: number) => page?.set?.(name, value));
  markReady();
}

function atlasSheet(scene: Container): void {
  const { atlas, source } = peopleAtlas();
  const [n, h] = [source.width, source.height];
  const c = document.createElement('canvas');
  c.width = n;
  c.height = h;
  const g = c.getContext('2d')!;
  const im = g.createImageData(n, h);
  const px = source.resource as Uint8Array;
  const back = rgb(mix(TURQUOISE, PAPER, 0.5));
  const [a, b, ink] = [rgb(SUNFLOWER), rgb(PAPER), rgb(INK)];
  const tone = rgb(TOMATO);
  for (let i = 0; i < px.length; i += 4) {
    const [r, ga, gb, t] = [px[i]! / 255, px[i + 1]! / 255, px[i + 2]! / 255, px[i + 3]! / 255];
    for (let k = 0; k < 3; k++) {
      let v = back[k]! * (1 - ga) + a[k]! * ga;
      v = v * (1 - gb) + b[k]! * gb;
      v = v * (1 - t * 0.5) + tone[k]! * t * 0.5;
      im.data[i + k] = 255 * (v * (1 - r) + ink[k]! * r);
    }
    im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const s = new Sprite(Texture.from(c));
  const f = new URLSearchParams(location.search).get('zoom');
  if (f) {
    const [x, y, k] = f.split(',').map(Number) as [number, number, number];
    s.scale.set(k);
    s.position.set(-x * k, -y * k);
  } else s.scale.set(1080 / h);
  scene.addChild(s, new Text({ text: `atlas ${n} x ${h}, ${atlas.cells.size} drawings`, style: { fontFamily: 'Tabela Text', fontSize: 24, fill: INK }, x: 1100, y: 20 }));
}

void Graphics;
void main();
