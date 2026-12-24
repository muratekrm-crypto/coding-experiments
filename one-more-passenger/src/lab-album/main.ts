import { Container, Sprite, Texture } from 'pixi.js';
import displayFont from '../../assets/font/TabelaDisplay.woff2';
import textFont from '../../assets/font/TabelaText.woff2';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { sheet } from '../render/ink.ts';
import { INK, TURQUOISE } from '../render/palette.ts';
import { glanceAtAlbum } from '../core/album.ts';
import { STAMPS, type StampId } from '../core/data/stamps.ts';
import { paintStamps } from '../ui/album/sheet.ts';
import { BusView, FLOOR_HEIGHT, type BusPose } from '../render/bus.ts';
import { HandView, type HandPose } from '../render/hand.ts';
import { LANE, SceneView } from '../render/scene.ts';
import { belly } from '../lab-art/poses.ts';
import { Album } from '../ui/album.ts';
import { ScrapBox } from '../ui/album/scraps.ts';

/**
 * Lab for T60. The album over a street that stands still: `?act=1..5&n=20` = how far the game is and how many stamps there are; `&open=1&page=2`.
 * Keys as in the game, and G wins the next one. `?view=stamps&from=0&cols=7[&shape=1]` and `?view=scraps&match=^part:` show what it is made of.
 * For scripts: do('win', id), do('open', page), do('close'); state().album.
 */
async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: TURQUOISE });
  const { hook, markReady } = installHook(app);
  for (const [name, uri] of [['Tabela Display', displayFont], ['Tabela Text', textFont]] as const) document.fonts.add(await new FontFace(name, `url(${uri})`).load());
  const q = new URLSearchParams(location.search);
  const view = q.get('view');
  if (view === 'scraps') {
    const box = new ScrapBox();
    const { canvas, p } = sheet(1920, 1080, 1);
    const match = new RegExp(q.get('match') ?? '.');
    const not = new RegExp(q.get('not') ?? '^$');
    const cols = Number(q.get('cols') ?? 14);
    const rows = Math.round((cols * 9) / 16);
    const [w, h] = [1920 / cols, 1080 / rows];
    box.names.filter((n) => match.test(n) && !not.test(n)).slice(Number(q.get('from') ?? 0)).slice(0, cols * rows).forEach((name, i) => {
      const [x0, y0, x1, y1] = box.box(name);
      const k = Math.min((w - 10) / (x1 - x0), (h - 26) / (y1 - y0), 2);
      const [x, y] = [(i % cols) * w + w / 2, Math.floor(i / cols) * h + (h - 18) / 2];
      box.stick(p, name, x - ((x0 + x1) / 2) * k, y - ((y0 + y1) / 2) * k, { k });
      p.text(name, x, y + h / 2 - 1, 15, INK, { font: 'Tabela Text' });
    });
    const g = canvas.getContext('2d')!;
    g.globalCompositeOperation = 'destination-over';
    g.fillStyle = '#FFF3DC';
    g.fillRect(0, 0, 1920, 1080);
    app.hud.addChild(new Sprite(Texture.from(canvas)));
  }
  if (view === 'stamps') {
    const t = performance.now();
    const all = paintStamps();
    const canvas = all.source.resource as HTMLCanvasElement;
    const { canvas: out } = sheet(1920, 1080, 1);
    const g = out.getContext('2d')!;
    const from = Number(q.get('from') ?? 0);
    const cols = Number(q.get('cols') ?? 7);
    STAMPS.slice(from, from + cols * Math.floor(cols * 0.6)).forEach(({ id }, i) => {
      const [u0, v0, u1, v1] = (q.get('shape') ? all.shape : all.stamp)[id].uv;
      const w = 1920 / cols;
      const h = (w * 232) / 212;
      g.drawImage(canvas, u0 * canvas.width, v0 * canvas.height, (u1 - u0) * canvas.width, (v1 - v0) * canvas.height, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    });
    hook.register('ms', () => performance.now() - t);
    console.log(canvas.height, performance.now() - t);
    const s = new Sprite(Texture.from(out));
    app.hud.addChild(s);
  }
  if (!view) {
    const street = new SceneView(app);
    const bus = new BusView();
    const box = new Container({ children: [bus.back, bus.front] });
    box.scale.set(1.2);
    box.position.set(1330, LANE - 8);
    street.actors.addChild(box);
    app.scene.addChild(street.view);
    const { outline, corners } = belly(0, -FLOOR_HEIGHT + 16, 640, 400, 0.4);
    const pose: BusPose = { outline, corners, ground: 0, strain: 0.4, state: 'idle', patches: 0, plate: '34', distance: 0, rack: { at: 0.5, size: 1 } };

    const act = Number(q.get('act') ?? 4);
    const layers = Object.fromEntries(['stop', 'dough', 'inside', 'city'].slice(0, act).map((id) => [id, id === 'city' ? { stage: act > 4 ? 'over' : 'work' } : {}]));
    const won: Record<string, number> = {};
    const may = STAMPS.filter((s) => (s.page === 'last' ? act > 4 : s.page in layers));
    // Every so many are missing, so that each page shows both kinds.
    const n = Number(q.get('n') ?? 20);
    for (let i = 0, k = 0; k < Math.min(n, may.length); i += 7) {
      const s = may[i % may.length]!;
      if (s.id in won) { i -= 6; continue; }
      won[s.id] = k * 340;
      k++;
    }
    const sounds: string[] = [];
    const leaks: string[] = [];
    const album = new Album(app, { sound: (w) => void sounds.push(w) }, { patient: q.get('patient') === '1' });
    const hand = new HandView();
    const palm: HandPose = { x: 960, y: 700, gesture: 'point', press: 0, strain: 0, angle: 0.1, scale: 0.8 };
    app.hud.addChild(album.view, hand.view);
    const win = (id?: string): void => {
      const next = id ?? may.find((s) => !(s.id in won))?.id;
      if (!next) return;
      won[next] = app.clock.time + 1;
      album.won(next as StampId);
    };
    const on = app.input.events;
    on.on('move', (p) => { album.move(p.x, p.y); Object.assign(palm, { x: p.x, y: p.y }); });
    on.on('down', (p) => void (album.down(p.x, p.y) || leaks.push('down')));
    on.on('up', () => void (album.up() || leaks.push('up')));
    on.on('wheel', (w) => void (album.wheel(w.delta) || leaks.push('wheel')));
    on.on('leave', () => album.leave());
    on.on('keydown', ({ code }) => { if (!album.key(code)) { leaks.push(code); if (code === 'KeyG') win(); } });
    let ms = 0;
    let frames = 0;
    let drawn = false;
    const glance = (): ReturnType<typeof glanceAtAlbum> => glanceAtAlbum({ layers, album: { won } });
    app.clock.onFrame((dt) => {
      if (!drawn) {
        street.update(dt, { place: 0, drive: 0, breath: 0, strain: 0.4, shadows: [{ x: 1190, y: LANE + 6, rx: 640, ry: 26 }] });
        bus.update(pose, dt);
        drawn = true;
      }
      const t = performance.now();
      album.update(dt, glance);
      ms += performance.now() - t;
      frames++;
      hand.update(palm, dt);
    });
    hook.register('album', () => ({ ...album.state(), sounds, leaks, won: Object.keys(won).length, msPerUpdate: ms / Math.max(1, frames) }));
    hook.action('win', (id) => win(id as string | undefined));
    hook.action('open', (page) => album.open(page as number | undefined));
    hook.action('close', () => album.close());
    if (q.get('open') === '1') { album.update(0, glance); album.open(q.has('page') ? Number(q.get('page')) : undefined); }
  }
  markReady();
}
void main();
