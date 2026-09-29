// Pre-render still frames from the films (poster frames for the chapter pages, hero images).
// Usage: node tools/stills.js posters [ids...]            -> assets/img/posters/<id>.jpg (960x402)
//        node tools/stills.js hero <id>:<scene>:<frac> ... -> assets/img/hero/<n>.jpg (1600x670)
// Needs the local server on 127.0.0.1:8765 (python3 -m http.server 8765 --bind 127.0.0.1).
const { chromium } = require('playwright');
const fs = require('fs');
const SCORE = { atomic: 10, city: 9.5, battle: 9, naval: 9, air: 9, landing: 9, street: 8.5, flag: 8, train: 7.5, conference: 7, enigma: 6.5, speech: 6, warroom: 5.5, radio: 5, memorial: 4.5, signing: 3, portrait: 3, telegram: 2, map: 1 };
const COVER = { conference: 1, speech: 1, radio: 1, warroom: 1, train: 0 };
// hand-picked poster frames: film id -> [scene index, fraction of the scene]
const POSTER = {
  '1944-05': [1, 0.62], // the Polish flag over Monte Cassino
  '1945-02': [4, 0.62], // the flag on Suribachi
  '1945-05': [0, 0.6], // the red flag over the Reichstag
  '1945-07': [1, 0.62], // Trinity at dawn
  '1945-08': [1, 0.6], // the cloud over Hiroshima
  '1944-06': [4, 0.3], // Omaha from the surf
};
(async () => {
  const [mode, ...args] = process.argv.slice(2);
  const hero = mode === 'hero';
  const outDir = hero ? 'assets/img/hero' : 'assets/img/posters';
  fs.mkdirSync(outDir, { recursive: true });
  const W = hero ? 1600 : 960, H = hero ? 670 : 402;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 536 } });
  page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
  await page.goto('http://127.0.0.1:8765/dev/film-test.html?film=test-doc3d.json', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true, null, { timeout: 90000 });
  const jobs = [];
  // hero frames: id:scene:fraction[:slot] (slot = the file number, default the argument's place)
  if (hero) args.forEach((a, n) => {
    const [id, sc, fr, slot] = a.split(':');
    jobs.push({ id, sc: +sc, fr: +fr, out: `${outDir}/${slot || n + 1}.jpg` });
  });
  else {
    const ids = args.length ? args : fs.readdirSync('data/films').map((f) => f.replace('.json', '')).sort();
    for (const id of ids) jobs.push({ id, sc: null, fr: 0.45, out: `${outDir}/${id}.jpg` });
  }
  for (const j of jobs) {
    const t0 = Date.now();
    const starts = await page.evaluate((u) => window.loadFilm(u), `../data/films/${j.id}.json`);
    // posters: the strongest wide scene of the film (a hand-picked override where one is set);
    // coverage kits (conference, speech, radio, war room) are caught in their establishing wide
    let i = j.sc, fr = j.fr;
    if (i == null) {
      const o = POSTER[j.id];
      if (o) [i, fr] = o;
      else {
        let best = -1;
        starts.forEach((s, k) => {
          const sc = (SCORE[s.kit] || 0) - k * 0.01;
          if (sc > best) {
            best = sc;
            i = k;
          }
        });
        fr = COVER[starts[i].kit] ? 0.05 : 0.5;
      }
    }
    const T = starts[i].start + starts[i].dur * fr;
    const url = await page.evaluate(
      ([T, W, H]) => {
        window.renderAt(T, 'en');
        const src = document.getElementById('out');
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const g = c.getContext('2d');
        const sr = src.width / src.height, tr = W / H;
        let sw = src.width, sh = src.height, sx = 0, sy = 0;
        if (tr > sr) {
          sh = src.width / tr;
          sy = (src.height - sh) / 2;
        } else {
          sw = src.height * tr;
          sx = (src.width - sw) / 2;
        }
        g.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
        return c.toDataURL('image/jpeg', 0.8);
      },
      [T, W, H]
    );
    fs.writeFileSync(j.out, Buffer.from(url.split(',')[1], 'base64'));
    console.log(j.out, starts[i].kit, Date.now() - t0 + 'ms');
  }
  await browser.close();
})();
