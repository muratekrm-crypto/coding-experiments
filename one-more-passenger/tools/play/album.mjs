// The stamp album in the game itself, by mouse and keys: it comes after the title, never takes anything from the hand, stops the street while it is open, keeps the
// stamps when somebody starts over, and has its corner in every act and in every window. SIZES=1280x720 looks at one window only.
import { citySave } from './core.mjs';
import { expect, ready, shove } from './lib.mjs';
import { ROOT, withGame } from '../shot.mjs';

const SIZES = (process.env.SIZES ?? '1280x720,1920x1080,1024x768,2560x1080').split(',').map((s) => s.split('x').map(Number));
const OUT = `${ROOT}/shots/t58/album`;

/** Another build than dist/index.html, for whoever works beside others. */
const file = process.env.GAME;

export default async (_, { browser }) => {
  // The first minute.
  await withGame({ browser, file, size: [1280, 720], outDir: OUT }, async (h) => {
    const album = async () => (await h.state()).album;
    await h.step(1500);
    expect(!(await album()).tabbed, 'while the title stands there is no booklet');
    await h.key.press('KeyB');
    await h.step(300);
    expect(!(await album()).open, 'and B opens nothing');
    // One shove by hand: the first stamp. Before it has landed the next one is in the hand already.
    await shove(h);
    let s = await ready(h);
    expect('hello' in s.album.won, 'the first shove wins the first stamp');
    await h.mouse.move(s.scene.door.x, s.scene.door.y, { ms: 50 });
    await h.mouse.down();
    await h.until('(s) => s.album.hit', { max: 30000 });
    s = await h.state();
    expect(s.game.hand?.held > 0, `the slip comes while somebody is in the hand: ${JSON.stringify(s.game.hand)}`);
    await h.shot('first');
    await h.key.press('KeyB');
    await h.step(100);
    s = await h.state();
    expect(!s.album.open && s.game.hand?.held > 0, 'B does not take them out of the hand');
    const { shoves } = s.game;
    await h.until('(s) => s.game.breath > 0.66 && s.game.breath < 0.75', { max: 8000, every: 8 });
    await h.mouse.up();
    await h.step(300);
    expect((await h.state()).game.shoves === shoves + 1, 'and they go in');

    // Open by the mouse: the street stands still. Every key and click is the album's.
    await h.step(6000);
    s = await album();
    await h.mouse.click(s.tab.x, s.tab.y);
    await h.step(900);
    const before = (await h.state()).game;
    expect((await album()).open, 'a click on the booklet opens it');
    await h.shot('open');
    await h.step(2000);
    for (const k of ['Space', 'Enter', 'KeyM', 'KeyP', 'ArrowRight']) await h.key.press(k);
    let now = (await h.state()).game;
    expect(now.time === before.time && now.shoves === before.shoves && now.phase === before.phase && !(await h.state()).menu?.open, 'the street stands still, and nothing gets through');
    await h.key.press('Escape');
    await h.step(700);
    now = await h.state();
    expect(!now.album.open && !now.menu?.open && now.game.time > before.time, 'Esc shuts it, and only it; the street goes on');
    // B, B.
    await h.key.press('KeyB');
    await h.step(700);
    expect((await album()).open, 'B opens it');
    await h.key.press('KeyB');
    await h.step(700);
    expect(!(await album()).open, 'and shuts it');
    // The visor and the book do not fight.
    await h.key.press('KeyP');
    await h.step(900);
    await h.key.press('KeyB');
    await h.step(200);
    s = await h.state();
    expect(s.menu.open && !s.album.open, 'before the visor there is no book');
    await h.key.press('KeyP');
    await h.step(700);
    expect(!(await h.state()).menu.open, 'P shuts the visor as well');
  });

  // Start over by the menu: the stamps stay.
  await withGame({ browser, file, size: [1280, 720], outDir: OUT }, async (h) => {
    await h.do('reach', 60);
    await h.do('stamp', 'cat');
    await h.step(200);
    const won = (await h.state()).album.won;
    await h.key.press('Escape');
    await h.step(1200);
    const { over } = (await h.state()).menu.places;
    await h.mouse.hold(over.x, over.y, 2300);
    await h.step(1500);
    const s = await h.state();
    expect(s.game.trips === 0 && s.game.best < 5, `a new game: ${s.game.trips} trips, ${s.game.best}`);
    expect(JSON.stringify(s.album.won) === JSON.stringify(won) && Object.keys(won).length > 1, `with ${Object.keys(won).length} stamps`);
  });

  // The corner, in all acts and windows: booklet, slip, book.
  for (const size of SIZES) {
    const n = size.join('x');
    for (const [act, go] of [
      ['1', (h) => h.do('reach', 60)], ['2', (h) => h.do('reach', 900)], ['3', (h) => h.do('reach', 9000)],
      ['3in', async (h) => { await h.do('reach', 9000); await h.step(4000); await h.key.press('Tab'); await h.until('(s) => s.below.depth === 1', { max: 9000 }); await h.step(1500); }],
      ['4', (h) => h.do('load', citySave({ at: 'stadium', aboard: 20000, change: (s) => void (s.stats.trips = 300) }))],
    ].filter(([act]) => !process.env.ACTS || process.env.ACTS.split(',').includes(act))) {
      await withGame({ browser, file, size, outDir: OUT }, async (h) => {
        await go(h);
        await h.mouse.move(700, 500);
        for (let i = 0; i < 80 && !(await h.state()).album.ready; i++) await h.step(100);
        await h.step(2500);
        await h.shot(`${act}-${n}`);
        await h.do('stamp', 'cat');
        await h.until('(s) => s.album.hit', { max: 30000 });
        await h.step(350);
        await h.shot(`${act}-${n}-slip`);
        await h.step(4000);
        await h.key.press('KeyB');
        await h.step(800);
        expect((await h.state()).album.open, `${act} at ${n}: B opens it`);
        if (act === '4') await h.shot(`${act}-${n}-book`);
      });
    }
  }
  console.log('the album: fine');
};
