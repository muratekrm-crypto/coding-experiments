// Engraved portraits of the characters, rendered from the films' 3D busts (dev/portrait.html).
// Usage: node tools/portraits.js [ids...]   -> assets/img/people/<id>.jpg (720x900) and <id>_s.jpg (288x360)
//        node tools/portraits.js --sheet <out.png> [ids...]   -> a contact sheet for review
// Needs the local server on 127.0.0.1:8765 (python3 -m http.server 8765 --bind 127.0.0.1).
const { chromium } = require('playwright');
const fs = require('fs');

// per character: who (id or {id, hat, glasses, shades, acc}), face (+1 turned to frame-right), framing
const SPEC = {
  hitler: { who: { id: 'hitler', hat: 'none' }, face: 1 },
  churchill: { who: { id: 'churchill', hat: 'none' }, face: -1 },
  roosevelt: { who: { id: 'roosevelt', hat: 'none' }, face: 1 },
  stalin: { who: { id: 'stalin', hat: 'none' }, face: -1 },
  lenin: { who: { id: 'lenin', hat: 'none' }, face: 1 },
  mussolini: { who: { id: 'mussolini', hat: 'none' }, face: 1 },
  hirohito: { who: { id: 'hirohito', hat: 'none' }, face: -1, asian: true },
  tojo: { who: { id: 'tojo', hat: 'none' }, face: 1, asian: true },
  goering: { who: { id: 'goering', hat: 'peaked' }, face: -1 },
  goebbels: { who: { id: 'goebbels', hat: 'none' }, face: 1 },
  himmler: { who: { id: 'himmler', hat: 'none' }, face: 1 },
  truman: { who: { id: 'truman', hat: 'none' }, face: -1 },
  de_gaulle: { who: { id: 'de_gaulle', hat: 'kepi' }, face: 1 },
  chiang: { who: { id: 'chiang', hat: 'none' }, face: -1, asian: true, extra: { tgtY: 7.28, dist: 10.5 } },
  eisenhower: { who: { id: 'eisenhower', hat: 'none' }, face: 1 },
  zhukov: { who: { id: 'zhukov', hat: 'peaked' }, face: 1 },
  montgomery: { who: { id: 'montgomery', hat: 'beret' }, face: -1 },
  macarthur: { who: { id: 'macarthur', hat: 'peaked_us', glasses: 'aviator', shades: true, glassesCol: '#b8a070', acc: ['pipe'] }, face: 1 },
  rommel: { who: { id: 'rommel', hat: 'peaked' }, face: -1 },
  yamamoto: { who: { id: 'yamamoto', hat: 'naval' }, face: 1, asian: true },
  chamberlain: { who: { id: 'chamberlain', hat: 'none' }, face: -1 },
  petain: { who: { id: 'petain', hat: 'kepi' }, face: 1 },
  franco: { who: { id: 'franco', hat: 'none' }, face: -1 },
  inonu: { who: { id: 'inonu', hat: 'none' }, face: 1 },
  ataturk: { who: { id: 'ataturk', hat: 'none' }, face: -1 },
};
const opts = (id, size) => {
  const s = SPEC[id];
  // head and shoulders inside the oval with a margin; the Asian macro model is smaller (frame
  // it lower and closer), a cap or kepi needs a little more room above
  const hat = s.who.hat && s.who.hat !== 'none';
  const frame = s.asian ? { tgtY: 7.32 + (hat ? 0.1 : 0), dist: 11.3 + (hat ? 0.4 : 0) } : { tgtY: 7.65 + (hat ? 0.1 : 0), dist: 12.8 + (hat ? 0.4 : 0) };
  // under a peak the key light comes in lower, so the eyes are not lost in the shadow
  const key = hat ? { key: { dir: [-0.7 * s.face, 0.2, 0.68] } } : {};
  return Object.assign({ who: s.who, face: s.face, yaw: 0.3, style: 'engrave', size }, frame, key, s.extra || {});
};

(async () => {
  let args = process.argv.slice(2);
  let sheet = null;
  if (args[0] === '--sheet') {
    sheet = args[1];
    args = args.slice(2);
  }
  const ids = args.length ? args : Object.keys(SPEC);
  for (const id of ids) if (!SPEC[id]) throw new Error('no portrait spec for ' + id);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1900, height: 1000 } });
  page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
  await page.goto('http://127.0.0.1:8765/dev/portrait.html', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true || window.failed === true, null, { timeout: 90000 });
  if (sheet) {
    await page.evaluate((list) => window.sheet(list, 300), ids.map((id) => opts(id, 600)));
    await page.locator('#out').screenshot({ path: sheet });
    console.log(sheet);
  } else {
    fs.mkdirSync('assets/img/people', { recursive: true });
    for (const id of ids) {
      // the medium (_m, 432 px) and small (_s, 288 px) versions are scaled down from this plate
      // with a Lanczos filter (see docs/people-brief.md); engraving lines drawn at those sizes
      // break up into contour waves
      for (const [size, suffix] of [[720, '']]) {
        const url = await page.evaluate((o) => window.portrait(Object.assign(o, { q: 0.84 })), opts(id, size));
        fs.writeFileSync(`assets/img/people/${id}${suffix}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
      }
      console.log('assets/img/people/' + id + '.jpg');
    }
  }
  await browser.close();
})();
