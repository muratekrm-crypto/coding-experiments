import { Container, Graphics } from 'pixi.js';
import { GameApp } from './engine/app.ts';
import { installHook } from './engine/hook.ts';
import { Rng } from './engine/rng.ts';
import { Spring, Spring2 } from './engine/spring.ts';
import { ease, Tweens } from './engine/tween.ts';
import { INK, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE, mix } from './render/palette.ts';

// A demo that only proves the pipeline (T01): a bean on springs. T17 replaces all of this with the game.
async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  const { clock, input } = app;
  const rng = new Rng(Number(new URLSearchParams(location.search).get('seed') ?? 1));
  const tweens = new Tweens();

  const ground = new Graphics();
  const paintGround = (): void => {
    const v = app.visible;
    ground.clear().rect(v.x, 800, v.width, v.y + v.height - 800).fill(TURQUOISE);
    ground.rect(v.x, 800, v.width, 10).fill(INK);
    for (let x = Math.ceil(v.x / 60) * 60; x < v.x + v.width; x += 60) ground.circle(x, 850, 9).fill(mix(TURQUOISE, INK, 0.35));
  };
  paintGround();
  app.events.on('resize', paintGround);

  const bean = new Container();
  const body = new Graphics().ellipse(0, -130, 95, 130).fill(TOMATO).stroke({ width: 12, color: INK });
  body.circle(-34, -170, 24).fill(PAPER).stroke({ width: 7, color: INK }).circle(34, -170, 24).fill(PAPER).stroke({ width: 7, color: INK });
  body.ellipse(0, -128, 26, 20).fill(PINK).stroke({ width: 7, color: INK });
  const pupils = new Graphics().circle(-34, -170, 10).circle(34, -170, 10).fill(INK);
  bean.addChild(body, pupils);
  const rings = new Container();
  app.scene.addChild(ground, rings, bean);

  const place = new Spring2(960, 800, { freq: 1.6, damping: 0.45 });
  const squash = new Spring(1, { freq: 3.2, damping: 0.16 });
  let nudge = 0;
  const held = (): boolean => input.pointer.down || input.isDown('Space');
  const pop = (): void => {
    squash.kick(6 + rng.range(-1, 1));
    const ring = new Graphics().ellipse(0, 0, 100, 30).stroke({ width: 10, color: INK });
    ring.position.set(place.x, 806);
    rings.addChild(ring);
    tweens.to(ring.scale, { x: 3, y: 3 }, 0.5, { ease: ease.outCubic });
    tweens.to(ring, { alpha: 0 }, 0.5, { ease: ease.linear, onDone: () => ring.destroy() });
  };

  input.events.on('move', (p) => {
    nudge = 0;
    place.to(p.x, 800);
  });
  input.events.on('up', pop);
  input.events.on('keydown', ({ code }) => {
    if (code === 'ArrowLeft') nudge -= 220;
    if (code === 'ArrowRight') nudge += 220;
    if (code.startsWith('Arrow')) place.to(input.pointer.x + nudge, 800);
  });
  input.events.on('keyup', ({ code }) => {
    if (code === 'Space') pop();
  });

  clock.onStep((dt) => {
    place.step(dt);
    squash.target = held() ? 0.55 : 1;
    squash.step(dt);
  });
  clock.onFrame((dt) => {
    tweens.update(dt);
    const breath = 1 + 0.025 * Math.sin(clock.time * 3);
    const sy = Math.max(0.2, squash.value * breath);
    bean.position.set(place.x, 800);
    bean.scale.set(1 / Math.sqrt(sy), sy);
    bean.skew.x = Math.max(-0.5, Math.min(0.5, place.vx / 6000));
    pupils.x = Math.max(-10, Math.min(10, (input.pointer.x - place.x) / 20));
  });

  hook.register('demo', () => ({ x: place.x, squash: squash.value, held: held() }));
  hook.action('pop', pop);
  markReady();
}

void main();
