import { Container, Graphics, Text } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { INK, mix, SUNFLOWER, TOMATO } from '../render/palette.ts';
import { Press } from './press.ts';
import { Shove } from './shove.ts';
import { Stage, type Take } from './stage.ts';
import { Stuff } from './stuff.ts';
import { T } from './tune.ts';

// T05: ways to squeeze people into a bus. Keys 1, 2, 3 (and 4) change the take.
async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) {
    document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  }
  const ground = new Graphics();
  const paint = (): void => {
    const v = app.visible;
    const y = T.view.y;
    const street = mix(SUNFLOWER, TOMATO, 0.3);
    ground.clear().rect(v.x, y - 34, v.width, v.y + v.height - y + 34).fill(street).rect(v.x, y - 38, v.width, 6).fill(INK);
    ground.ellipse(T.view.x - 200, y + 4, 700, 22).fill({ color: mix(street, INK, 0.35) });
  };
  app.scene.addChild(ground);
  paint();
  app.events.on('resize', paint);

  const stage = new Stage(app);
  const takes: Take[] = [new Shove(stage), new Stuff(stage), new Press(stage), new Shove(stage, true)];
  const labels = new Container();
  app.scene.addChild(labels);
  const names = takes.map((t, i) => {
    const s = new Text({ text: `${i + 1} ${t.name}`, style: { fontFamily: 'Tabela Text', fontSize: 26, fill: INK }, position: { x: 40 + i * 150, y: 1034 } });
    labels.addChild(s);
    return s;
  });
  const choose = (i: number): void => {
    if (!takes[i]) return;
    for (const t of takes) t.reset();
    stage.use(takes[i]);
    names.forEach((n, k) => (n.alpha = k === i ? 1 : 0.45));
  };

  const { input } = app;
  const point = (p: { x: number; y: number }): void => {
    Object.assign(stage.pointer, stage.toRoom(p.x, p.y));
    stage.props.hot = stage.props.onCord(p.x, p.y);
  };
  input.events.on('move', point);
  input.events.on('down', (p) => {
    point(p);
    if (stage.props.hot) stage.leave();
    else stage.take.down(stage.pointer);
  });
  input.events.on('up', (p) => {
    point(p);
    stage.take.up();
  });
  input.events.on('keydown', ({ code }) => {
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (n) choose(Number(n[1]) - 1);
    else if (code === 'Enter' || code === 'NumpadEnter') stage.leave();
    else if (code === 'Space') stage.take.down(null);
  });
  input.events.on('keyup', ({ code }) => {
    if (code === 'Space') stage.take.up();
  });

  hook.register('proto', () => stage.state());
  hook.action('take', (n: number) => choose(n - 1));
  hook.action('aboard', (n: number) => stage.cheat(n));
  choose(Number(new URLSearchParams(location.search).get('take') ?? 1) - 1);
  markReady();
}

void main();
